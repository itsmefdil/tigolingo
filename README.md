<p align="center"><img src="src-tauri/icons/icon.svg" width="112" alt="Tigolingo icon"></p>

<h1 align="center">Tigolingo</h1>

<p align="center"><b>Learn a language with an AI tutor, on your own computer.</b><br>Structured courses, AI-written lessons, stories, roleplay and live conversation practice. A desktop app for Linux, Windows and macOS.</p>

<p align="center"><img src="docs/screenshots/tigolingo/banner.jpg" width="880" alt="Tigolingo: learn a language with an AI tutor on your own computer. Live lessons that listen and skip background noise, voices from many AI providers, pick your microphone and speaker, now in Bahasa Indonesia. Beside it, the Learn page."></p>

> [!NOTE]
> Tigolingo is a fork of [Sprigo](https://github.com/ozerozdas/sprigo) by Mehmet Özer Özdaş, maintained by Fadilah Riczky for personal use.

## A free, open-source alternative to Duolingo

Tigolingo works like the language apps you know: a path of short lessons, unit by unit, with XP, daily quests, a streak and a league. It is different in a few ways:

- **Free and open source.** No subscription, no ads, no account. The code is MIT-licensed.
- **It runs on your computer.** Your progress stays in a local database. With a local model (Ollama or LM Studio), the AI runs on your computer too.
- **You talk, not only tap.** A tutor holds live spoken conversations with you, and characters roleplay real-life scenes and correct you as you go.
- **Lessons are written for you.** The AI writes each lesson from the course's words and grammar, and brings back your recent mistakes.
- **You choose the AI and the voice.** Use a local model or any cloud provider, the built-in voices or your own speech server.
- **Courses are plain files.** Each course is a YAML file you can read, edit or add to.

## Why "Tigolingo"?

**Tigo** + **lingo**. Tigo is the tiger cub in the app icon, who sits in the tutor's speech bubble; *lingo* is an everyday word for language. A tiger cub is curious and not afraid to try, and that is the right attitude for speaking a new language: say it out loud, make mistakes, keep going. The orange and gold colours come from Tigo too.

## What you can do

### Courses

| Course | Levels |
|---|---|
| English, Spanish, French, German, Turkish, Hungarian | A1 → C2 |
| Dutch | A1 → C1 |
| Japanese | JLPT N5 |
| Italian, Portuguese, Romanian | A1 |

- Each level has 10 units of 4 lessons, a basket of coins after each unit and a checkpoint at the end.
- Each unit has a guidebook of its words and grammar, explained in your language.
- A unit test or level test lets you skip ahead.
- Courses are plain YAML files in [`courses/`](courses). Japanese is shown on its own scale (N5–N1) instead of A1–C1.

### Lessons

- **AI-written exercises.** Translate, fill in the blank, match pairs, word bank, listen and pick, listen and type, pick the picture, fix the mistake, dialogues and speaking. The AI writes them from each lesson's words and grammar, and checks them before you see them.
- **They adapt to you.** Lessons bring back your recent mistakes. A harder **Legendary** run turns a finished lesson gold.
- **Tap any word** to see its meaning, dictionary form and an example.

### Speaking and conversation

- **Live lesson.** A video-call lesson with one of six animated tutors, with live captions. You can cut in while the tutor talks. Open the practice panel to do exercises together while the tutor follows along.
- **Speaking coach.** Live lessons measure your response time, pauses, answer length and switches to your own language. The tutor adapts during the call, and your profile shows how you improve. No audio is recorded.
- **Stories and roleplay.** Read a story for each unit, then chat or call characters in real-life scenes and get corrections as you go.
- **Rehearse a real conversation.** Say who you need to talk to and about what. The character plays the part with no corrections, then you get a short debrief.
- **The tutor remembers you.** After a conversation it keeps a few facts about you (interests, goals, what you find hard) for later lessons. You can see, edit or forget them, or turn memory off.

### Practice

- Fix your mistakes, listening and speaking drills, flashcards from your word list, verb conjugation drills (in the languages that have them), Match Madness and a timed challenge.
- Writing practice for each unit, with corrections.
- Notes for each unit, and a grammar overview of everything you have learned.
- Search across units, lessons, words, grammar and your guidebooks.

### Progress and motivation

- XP, coins, hearts, daily quests, a shop, a streak, friends and a local league.
- **Your garden.** A tree grows with your lessons, stays green while you keep your streak and grows a fruit for each level you pass. Each level has its own landscape, from meadow to summit.
- Charts of your XP, accuracy and speaking over time, plus achievements and reminders.

### AI, voices and audio

- **AI model.** Local: [Ollama](https://ollama.com/download) or [LM Studio](https://lmstudio.ai). Cloud: OpenAI, Anthropic, Gemini, OpenRouter or any OpenAI-compatible server, with your own key. Settings shows the tokens used per month.
- **Speech recognition.** It runs inside the app (whisper.cpp), with a speech detector that ignores doors, fans and typing. Deepgram or any OpenAI-compatible transcription server can be used instead.
- **Voices.** The system voice, Piper (fast, local), Kokoro (most natural, English only), or a cloud voice from many providers (any OpenAI-compatible speech server, including your own). You can give male characters a separate voice.
- **Audio devices.** Pick the microphone and the speaker in Settings. A level bar shows when the app hears you.

### Your data and the app

- Progress stays in a local SQLite database with daily backups. API keys are kept in the system keychain.
- You can move the data folder (for example to a synced folder), export and import it.
- Several profiles can share one computer, optionally with a PIN.
- **Use it on your phone.** Turn on **Settings → Use on your phone** and open the app in your phone's browser over [Tailscale](https://tailscale.com). Your data, speech recognition and local AI stay on the computer. See [MOBILE.md](docs/MOBILE.md).
- Light and dark themes. The interface is in English, Bahasa Indonesia, Turkish, German, French, Spanish, Hungarian, Italian, Portuguese or Russian.

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/live.jpg" alt="A live lesson with an animated tutor and captions"> | <img src="docs/screenshots/practice.jpg" alt="The practice panel open beside the tutor"> |
| Live lesson | Practice with the tutor |
| <img src="docs/screenshots/lesson.jpg" alt="A lesson exercise"> | <img src="docs/screenshots/roleplay.jpg" alt="A roleplay chat with corrections"> |
| Lessons | Roleplay chat |
| <img src="docs/screenshots/tigolingo/learn-id.jpg" alt="The Learn page in Indonesian"> | <img src="docs/screenshots/tigolingo/audio-devices.jpg" alt="Audio devices sheet with a mic level bar, microphones and speakers"> |
| The Learn page, in Bahasa Indonesia | Microphone and speaker |
| <img src="docs/screenshots/tigolingo/settings-voice.jpg" alt="Settings, AI and voice tab"> | <img src="docs/screenshots/tigolingo/tts-server.jpg" alt="Cloud speech server settings: address, model, voices and API key"> |
| Settings → AI & voice | Cloud or self-hosted voices |

## Download

Get the installer for your system from the [latest release](https://github.com/itsmefdil/tigolingo/releases/latest):

| System | File |
|---|---|
| Linux | `.deb` (Debian, Ubuntu), `.rpm` (Fedora), or `.AppImage` (any distribution) |
| Windows | `.exe` or `.msi` (x64 and ARM) |
| macOS | `.dmg` (Apple silicon `aarch64`, Intel `x64`) |

The macOS app is not notarized by Apple. After moving it to Applications, run this once, or macOS says the app is damaged:

```bash
xattr -dr com.apple.quarantine /Applications/Tigolingo.app
```

Tigolingo updates itself: when a new version is out, it offers to install it (Settings → Profile → Check for updates).

## Build from source

You need:
- [Bun](https://bun.sh);
- Node.js 22 or newer (the unit tests run on `node --test`);
- Rust;
- the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
bun install --frozen-lockfile
bun run fetch-model    # Whisper and the speech detector, into src-tauri/resources
bun run tauri dev      # run
bun run tauri build    # installers in src-tauri/target/release/bundle
bun run test           # unit tests (`bun test` is Bun's own runner, not these)
bun run test:e2e       # UI flows in Chromium; first time: bunx playwright install chromium
```

Then pick an AI provider in **Settings → AI & voice → AI provider**.

## Known issues

- In live lessons, the tutor's voice breaks up on a Bluetooth (A2DP) speaker. WebKitGTK opens a new audio stream for each sentence, and the speaker drops the start of each one. The built-in speaker works.
- On Linux, WebKitGTK's DMA-BUF renderer is turned off at startup because it made the window flicker on AMD GPUs.

## Your data folder

Data lives under the app id `com.itsmefdil.tigolingo`, for example `~/.config/com.itsmefdil.tigolingo` on Linux. To bring over Sprigo data, close both apps and copy the `com.ozerozdas.sprigo` folders to the new names. API keys are stored in the keychain under the new id, so enter them again.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Design decisions](docs/DECISIONS.md)
- [Phone companion](docs/MOBILE.md)

## Credits and license

Built on [Sprigo](https://github.com/ozerozdas/sprigo) by [Mehmet Özer Özdaş](https://mehmetozer.dev).

[MIT](LICENSE). The original copyright notice is kept. Bundled third-party components and their licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
