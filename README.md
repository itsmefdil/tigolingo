<p align="center"><img src="src-tauri/icons/icon.svg" width="112" alt="Tigolingo icon"></p>

<h1 align="center">Tigolingo</h1>

<p align="center"><b>A personal fork of <a href="https://github.com/ozerozdas/sprigo">Sprigo</a>, the free, open-source language-learning app by Mehmet Özer Özdaş.</b><br>Lessons, stories and live conversation practice with an AI tutor, on your own computer.</p>

<p align="center"><img src="docs/screenshots/tigolingo/banner.jpg" width="880" alt="Tigolingo: learn a language with an AI tutor on your own computer. Live lessons that listen and skip background noise, voices from OpenRouter, 9router or your server, pick your microphone and speaker, now in Bahasa Indonesia. Beside it, the Learn page."></p>

> [!NOTE]
> This is a fork maintained by Fadilah Riczky for personal use. It is not affiliated with or supported by the Sprigo project, and changes here are not sent upstream. For the original app, its releases, wiki and community, go to **[ozerozdas/sprigo](https://github.com/ozerozdas/sprigo)**.

## What's different from Sprigo

- **Self-hosted and cloud speech.** Text to speech can use any OpenAI-compatible speech server, such as 9router or OpenRouter, with a custom address and API key, a separate voice for male characters, and PCM-only models. Speech recognition can use an OpenAI-compatible transcription server too, so the local Whisper model is optional.
- **Faster live lessons.** Reasoning is turned off for OpenRouter models, the next sentence's audio is fetched while the current one plays, and fewer "hmm" fillers play. A reply the learner has already talked over is dropped and rewritten, so answers no longer arrive a turn late.
- **Better listening in live lessons.** A mic level bar shows when the app is hearing you and when it is writing down what you said. Background noise such as doors, fans and typing is ignored (checked by the Silero speech detector). A mic's DC offset no longer stops it from noticing pauses.
- **Audio devices.** Settings → AI & voice → Audio devices picks the microphone and the speaker. On Linux, the speaker is switched through PulseAudio / PipeWire.
- **Top-down learning path.** The Learn page reads from top to bottom, unit 1 first, and the current unit's header stays pinned under the search box.
- **Bahasa Indonesia.** The interface is translated into Indonesian, and Indonesian can be the learner's native language for explanations and title translations.
- **Smooth scrolling on Linux.** WebKitGTK's DMA-BUF renderer is turned off at startup (it made the window flicker on AMD GPUs), and paint-heavy CSS was removed from the Learn page.
- **No auto-updates.** The upstream updater and release workflows are off, so an upstream release never replaces this build.

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/tigolingo/tts-server.jpg" alt="Speech server settings filled in for OpenRouter: address, model, a female and a male voice, API key"> | <img src="docs/screenshots/tigolingo/audio-devices.jpg" alt="Audio devices sheet with a mic level bar, microphones and speakers, a Bluetooth speaker picked"> |
| Text to speech from your own or a cloud speech server | Pick the microphone and the speaker |
| <img src="docs/screenshots/tigolingo/settings-voice.jpg" alt="Settings, AI and voice tab: AI provider, token usage, text to speech, speech recognition and audio devices"> | <img src="docs/screenshots/tigolingo/learn-id.jpg" alt="The Learn page in Indonesian"> |
| Settings → AI & voice | The interface in Bahasa Indonesia |

Taken from the dev build in a browser, with a mocked local AI and sample device names.

## Your data

Data stays where Sprigo kept it, but under the new app id: `com.itsmefdil.tigolingo` instead of `com.ozerozdas.sprigo` (for example `~/.config/com.itsmefdil.tigolingo` on Linux). To bring Sprigo data over, close both apps and copy the old folders to the new names. API keys are stored in the system keychain under the new id, so enter them again or copy them too.

## Known issues

- In live lessons, the tutor's voice comes out broken on a Bluetooth (A2DP) speaker. WebKitGTK opens a new audio stream for each sentence, and the speaker drops the start of each one. The built-in speaker works.

## Build and run

There are no prebuilt releases. Build from source. You need Node.js with pnpm, Rust, and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
pnpm install --frozen-lockfile
pnpm fetch-model    # Whisper and the speech detector, into src-tauri/resources
pnpm tauri dev      # run
pnpm tauri build    # installers in src-tauri/target/release/bundle
pnpm test           # unit tests
```

With [Bun](https://bun.sh) instead of pnpm, keep installing with pnpm (`bunx pnpm@10 install --frozen-lockfile`): `bun install` rewrites `package.json` and drops the pnpm patches. Then run:

```bash
bun run tauri dev --config '{"build":{"beforeDevCommand":"bun run dev"}}'
```

## AI model

Pick a provider in **Settings → AI & voice → AI provider**:
- local: [Ollama](https://ollama.com/download) or [LM Studio](https://lmstudio.ai);
- cloud: OpenAI, Anthropic, Gemini, OpenRouter, or any OpenAI-compatible server, with your own key.

The upstream wiki's [AI Model Setup](https://github.com/ozerozdas/sprigo/wiki/AI-Model-Setup) page still applies.

## Documentation

The developer docs come from Sprigo and still describe this codebase: [features](docs/FEATURES.md), [architecture](docs/ARCHITECTURE.md), [design decisions](docs/DECISIONS.md), [phone companion](docs/MOBILE.md). User guides are in the [Sprigo wiki](https://github.com/ozerozdas/sprigo/wiki).

## Credits and license

Tigolingo is built on [Sprigo](https://github.com/ozerozdas/sprigo) by [Mehmet Özer Özdaş](https://mehmetozer.dev). All the original work (courses, lessons, the tutor, the app itself) is his. If you like the app, [support the original project](https://buymeacoffee.com/ozerozdas).

[MIT](LICENSE), the same license as Sprigo. The original copyright notice is kept.
