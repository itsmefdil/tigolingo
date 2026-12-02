# Third-party notices

Tigolingo is MIT-licensed (see [LICENSE](LICENSE)) and built on [Sprigo](https://github.com/ozerozdas/sprigo) by Mehmet Özer Özdaş, under the same license. The installers also contain the components below. Their license texts are in [`licenses/`](licenses).

## Shipped inside the app

| Component | Used for | License | Notice |
|---|---|---|---|
| [kuromoji](https://github.com/takuyaa/kuromoji.js) 0.1.2 | Japanese words and readings (furigana) | Apache License 2.0 | [Apache-2.0.txt](licenses/Apache-2.0.txt), [kuromoji-NOTICE.md](licenses/kuromoji-NOTICE.md) |
| mecab-ipadic 2.7.0-20070801 (inside kuromoji) | Japanese dictionary | NAIST / ICOT license | [kuromoji-NOTICE.md](licenses/kuromoji-NOTICE.md) |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (via whisper-rs) | Speech recognition | MIT | |
| [Whisper base model](https://huggingface.co/ggerganov/whisper.cpp) (`ggml-base-q5_1.bin`) | Speech recognition | MIT (OpenAI) | |
| [Silero VAD](https://github.com/snakers4/silero-vad) (`ggml-silero-v5.1.2.bin`) | Speech detector | MIT | |
| [piper-tts-web](https://github.com/Mintplex-Labs/piper-tts-web), [piper-wasm](https://github.com/diffusionstudio/piper-wasm) | Local Piper voices | MIT | |
| [espeak-ng](https://github.com/espeak-ng/espeak-ng) data (inside piper-wasm's `piper_phonemize`) | Pronunciation for Piper voices | GPL-3.0-or-later | Source: https://github.com/espeak-ng/espeak-ng |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | Runs Piper and Kokoro | MIT | |
| [kokoro-js](https://github.com/hexgrad/kokoro), [Transformers.js](https://github.com/huggingface/transformers.js) | Local Kokoro voice | Apache License 2.0 | [Apache-2.0.txt](licenses/Apache-2.0.txt) |
| [sql.js](https://github.com/sql-js/sql.js) | Browser preview database | MIT | |
| [Nunito](https://github.com/googlefonts/nunito) | Interface font | SIL Open Font License 1.1 | [Nunito-OFL.txt](licenses/Nunito-OFL.txt) |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) | Readable-font option | SIL Open Font License 1.1 | [AtkinsonHyperlegibleNext-OFL.txt](licenses/AtkinsonHyperlegibleNext-OFL.txt) |

## Downloaded when you use them

Piper voices, the Kokoro model and other Whisper models are downloaded on first use, from their own sources and under their own licenses; they are not part of the installers.

## Other dependencies

The app is also built from many npm packages (`package.json`) and Rust crates (`src-tauri/Cargo.toml`), almost all under MIT or Apache 2.0. Each one's license is in its package.
