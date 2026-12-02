//! Speaker choice on Linux. WebKitGTK plays Web Audio through PulseAudio / PipeWire with no way to pick the device
//! from the page (no AudioContext.setSinkId), so the app moves its own playback streams with `pactl`: the ones that
//! exist when a speaker is picked, and each new one as it appears (`pactl subscribe`). Other platforms return
//! "unsupported" and the page uses setSinkId where the webview has it.

use serde::Serialize;

#[derive(Serialize)]
pub struct Device {
    id: String,
    name: String,
}

#[cfg(target_os = "linux")]
mod imp {
    use super::Device;
    use std::io::{BufRead, BufReader};
    use std::process::{Child, Command, Stdio};
    use std::sync::Mutex;

    /// The picked speaker (a sink name); None follows the system default.
    static TARGET: Mutex<Option<String>> = Mutex::new(None);
    static WATCHER: Mutex<Option<Child>> = Mutex::new(None);

    fn pactl(args: &[&str]) -> Result<String, String> {
        let o = Command::new("pactl").env("LC_ALL", "C").args(args).output().map_err(|e| format!("pactl: {e}"))?;
        if !o.status.success() {
            return Err(String::from_utf8_lossy(&o.stderr).trim().to_string());
        }
        Ok(String::from_utf8_lossy(&o.stdout).into_owned())
    }

    fn json(args: &[&str]) -> Result<Vec<serde_json::Value>, String> {
        serde_json::from_str(&pactl(args)?).map_err(|e| e.to_string())
    }

    /// Whether `pid` is this app or one of its child processes (the WebKit web process plays the audio).
    fn ours(mut pid: u32) -> bool {
        let me = std::process::id();
        for _ in 0..16 {
            if pid == me {
                return true;
            }
            if pid <= 1 {
                return false;
            }
            let Ok(stat) = std::fs::read_to_string(format!("/proc/{pid}/stat")) else { return false };
            // "pid (comm) state ppid …"; comm may hold spaces or parentheses, so read after the last ')'.
            let Some(ppid) = stat.rsplit_once(')').and_then(|(_, rest)| rest.split_whitespace().nth(1)?.parse().ok()) else { return false };
            pid = ppid;
        }
        false
    }

    /// Moves this app's playback streams to `sink`.
    fn move_ours(sink: &str) -> Result<(), String> {
        for s in json(&["-f", "json", "list", "sink-inputs"])? {
            let pid = s["properties"]["application.process.id"].as_str().and_then(|p| p.parse().ok());
            if let (Some(pid), Some(idx)) = (pid, s["index"].as_u64()) {
                if ours(pid) {
                    let _ = pactl(&["move-sink-input", &idx.to_string(), sink]);
                }
            }
        }
        Ok(())
    }

    pub fn outputs() -> Result<Vec<Device>, String> {
        Ok(json(&["-f", "json", "list", "sinks"])?
            .iter()
            .filter_map(|s| {
                let id = s["name"].as_str()?.to_string();
                let name = s["description"].as_str().unwrap_or(&id).to_string();
                Some(Device { id, name })
            })
            .collect())
    }

    pub fn set(id: Option<String>) -> Result<(), String> {
        *TARGET.lock().unwrap() = id.clone();
        move_ours(id.as_deref().unwrap_or("@DEFAULT_SINK@"))?;
        if id.is_some() {
            watch();
        }
        Ok(())
    }

    /// Follows new streams while a speaker is picked; started once, ended in `stop`.
    fn watch() {
        let mut w = WATCHER.lock().unwrap();
        if w.is_some() {
            return;
        }
        let Ok(mut child) = Command::new("pactl").env("LC_ALL", "C").arg("subscribe").stdout(Stdio::piped()).stderr(Stdio::null()).spawn() else { return };
        let Some(out) = child.stdout.take() else { return };
        *w = Some(child);
        std::thread::spawn(move || {
            for line in BufReader::new(out).lines() {
                let Ok(line) = line else { break };
                if line.contains("'new' on sink-input") {
                    if let Some(sink) = TARGET.lock().unwrap().clone() {
                        let _ = move_ours(&sink);
                    }
                }
            }
        });
    }

    pub fn stop() {
        if let Some(mut c) = WATCHER.lock().ok().and_then(|mut w| w.take()) {
            let _ = c.kill();
            let _ = c.wait();
        }
    }
}

#[cfg(target_os = "linux")]
pub use imp::stop;
#[cfg(not(target_os = "linux"))]
pub fn stop() {}

/// The speakers the app can play to; Err("unsupported") where the page picks them itself.
#[tauri::command]
pub fn audio_outputs() -> Result<Vec<Device>, String> {
    #[cfg(target_os = "linux")]
    return imp::outputs();
    #[cfg(not(target_os = "linux"))]
    Err("unsupported".into())
}

/// Plays the app's audio on `id` (None: the system default).
#[tauri::command]
pub fn audio_output_set(id: Option<String>) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    return imp::set(id);
    #[cfg(not(target_os = "linux"))]
    {
        let _ = id;
        Err("unsupported".into())
    }
}

