import { invoke } from "@tauri-apps/api/core";
import { getSetting, isTauri, setSetting } from "./db";

/** A microphone or speaker the learner can pick; `id` null is the system default. */
export type AudioDevice = { id: string; name: string };

// ---- Microphone ----

const VOICE: MediaTrackConstraints = { channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true };
let micId: string | null | undefined; // the picked microphone, read once

export const micDevice = async () => (micId === undefined ? (micId = await getSetting("audio.input").catch(() => null)) : micId);
export async function setMicDevice(id: string | null) {
  await setSetting("audio.input", id);
  micId = id;
}

/** Opens the picked microphone, or the default one when it is gone (unplugged, Bluetooth off). */
export async function getMic(): Promise<MediaStream> {
  const id = await micDevice();
  if (id) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: { ...VOICE, deviceId: { exact: id } } }); }
    catch (e) { if (!(e instanceof DOMException) || !/Overconstrained|NotFound|NotReadable/.test(e.name)) throw e; }
  }
  return navigator.mediaDevices.getUserMedia({ audio: VOICE });
}

/** The microphones. Their names are only shown once the mic was allowed, so it is opened briefly when they are blank. */
export async function microphones(): Promise<AudioDevice[]> {
  const list = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default");
  let found = await list();
  if (found.some((d) => !d.label)) {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    found = await list();
  }
  return found.map((d, i) => ({ id: d.deviceId, name: d.label || `Microphone ${i + 1}` }));
}

// ---- Speaker ----

// Linux: the app moves its own audio streams (src-tauri audio_route.rs). Elsewhere: AudioContext.setSinkId, where the
// webview has it (Chromium: Windows); otherwise no speaker choice.
type Sinkable = AudioContext & { setSinkId?: (id: string) => Promise<void> };
const webSinks = typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;
let native: boolean | undefined;
let sinkId: string | null = null;
const contexts = new Set<Sinkable>();

/** The speakers, or null where the speaker cannot be picked. */
export async function speakers(): Promise<AudioDevice[] | null> {
  if (isTauri && native !== false) {
    try { const l = await invoke<AudioDevice[]>("audio_outputs"); native = true; return l; }
    catch { native = false; }
  }
  if (!webSinks) return null;
  return (await navigator.mediaDevices.enumerateDevices())
    .filter((d) => d.kind === "audiooutput" && d.deviceId && d.deviceId !== "default")
    .map((d, i) => ({ id: d.deviceId, name: d.label || `Speaker ${i + 1}` }));
}

export const speakerDevice = () => getSetting("audio.output").catch(() => null);

async function route(id: string | null) {
  sinkId = id;
  if (isTauri && native !== false) {
    try { await invoke("audio_output_set", { id }); native = true; return; }
    catch (e) { if (native) throw e; native = false; }
  }
  if (webSinks) await Promise.all([...contexts].map((c) => c.setSinkId?.(id ?? "").catch(() => {})));
}

export async function setSpeakerDevice(id: string | null) {
  await route(id);
  await setSetting("audio.output", id);
}

/** At startup: plays to the picked speaker again (it falls back to the default while that one is gone). */
export async function restoreSpeaker() {
  const id = await speakerDevice();
  if (id) await route(id).catch(() => {});
}

/** Every AudioContext that plays something passes through here, so a picked speaker applies to it (setSinkId only). */
export function routed<T extends AudioContext>(ctx: T): T {
  if (webSinks) {
    contexts.add(ctx);
    if (sinkId) void (ctx as Sinkable).setSinkId?.(sinkId).catch(() => {});
  }
  return ctx;
}
