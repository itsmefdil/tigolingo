# Tigolingo — Development and release

Releases are built by GitHub Actions and signed for the in-app updater. The repo is public, so the macOS and Windows minutes are free.

## Flow

1. **Branch and PR:** every change is made on a branch from `master` and merged with a PR. `check` runs on every PR that touches more than docs: typecheck, unit and e2e tests, and `cargo check` on Linux (whisper.cpp included). It no longer runs on pushes to `master` (the PR already checked that code). For `cargo check` on macOS and Windows too, start it by hand: Actions → check → Run workflow.
2. **Smoke test (optional):** build every platform without publishing anything:
   ```bash
   gh workflow run release.yml --ref master
   ```
   Packaging errors show up here, before a tag. The Linux AppImages are kept as run artifacts.
3. **Bump the version** in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, then run `cargo update -p tigolingo --offline` in `src-tauri`. Merge it like any change.
4. **Tag:** when `check` was green on the merged PRs:
   ```bash
   git tag v1.17.0 && git push origin v1.17.0
   ```
   `release` creates a **draft** release, builds macOS (Apple silicon), Windows (x64) and Linux (x64) in parallel, and uploads the installers, their signatures and a merged `latest.json`.
5. **Publish:** when every build is green, check that `latest.json` lists all platforms, edit the notes, and publish the draft. The in-app updater only sees published releases, so this is the last gate. The notes are what the app shows once, in "What's new", after the update: trim GitHub's generated PR list to what a learner cares about. If a build is red, don't publish; the fix ships as a new version.
6. **Beta (optional):** a tag with a numeric pre-release part (`v1.18.0-1`, the same version in the three files) makes a pre-release. Publishing it runs `channel`, which copies its `latest.json` to the `updater-beta` release that apps with **Settings → Beta updates** check. Stable releases are copied there too. Pre-releases never become `releases/latest`.

## Signing key

The updater only installs builds signed with the key whose public half is `plugins.updater.pubkey` in `tauri.conf.json`.

- The private key and its password are the repo secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The maintainer's copy is in `~/.tauri/tigolingo.key` (password in `tigolingo.key.password`).
- Keep a backup of both outside this computer. **Without the key, installed apps can never be updated again**: a new key means everyone reinstalls by hand.
- To set the secrets again:
  ```bash
  gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/tigolingo.key
  gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD < ~/.tauri/tigolingo.key.password
  ```

**Model guidance:** when the recommended local model or the measurements in Settings change, run `bun run bench` → `bun run eval` → `bun run guide` and commit `src/modelGuideData.ts` (provenance rules in [CONTRIBUTING.md](../CONTRIBUTING.md)).

## Why no local or Docker builds

- **macOS:** Docker cannot build for macOS (there are no macOS containers). A local Mac could, but CI is free and takes 6–8 min.
- **Windows:** Windows containers need a Windows host; cross-compiling from macOS (cargo-xwin) is experimental in Tauri and fragile with whisper.cpp's MSVC/CMake build. The longest build (~14 min), but free.
- **Linux:** possible in Docker, but it gains nothing on its own.
- Producing builds in two places would mean merging `latest.json` by hand; one source is safer.

If the repo goes private (macOS minutes cost 10×, Windows 2×), moving the macOS builds to a local Mac is worth reconsidering.
