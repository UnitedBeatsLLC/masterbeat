# MasterBeat — TODO

- [x] Long notes (LN) support in parser + renderer (v0.2.0)
- [x] Hi-speed setting + key rebinding UI (v0.3.0)
- [x] Course/dan mode (v0.4.0), local leaderboards (v0.5.0), WAV keysounds (v0.6.0)
- [x] Timing cross-checks vs BMS spec / beatoraja conventions (v0.7.0, hand-computed tests)
- [x] MIDI keyboard input (v0.8.0)
- [ ] Run beatoraja itself for a binary timing diff (needs Java toolchain; heavier future check)
- [ ] Robert-confirm: saber/knob mode sequencing (P4, via engines/supersaber + ksm-v2)
- [ ] Init heavy engines locally only when working in them (`git submodule update --init engines/<name>`)
- [ ] Live-verify MIDI learn-mode + base-note shift with a physical device (CDP-verified live 2026-12-22 on the real tab: arm `MIDI: learn armed for lane 1`, cancel with window text, base 200 refused / 60 accepted with reset text; device play unknown)
- [x] Live-verify chart paste box + single-file loading (CDP-verified live 2026-12-22 on the real tab: `[QA-AUDIT-TEST]` paste loads with counts, empty paste guarded, unknown channel `#00199` now surfaces `— ignored: #00199` in `songInfo` + tooltip instead of dropping silently)
- [ ] Live-verify folder picker via the OS dialog (CDP-verified live 2026-12-22: `folderInput` accepts `.bms/.bme/.bml` + `webkitdirectory`, `fileInput` filter + keysound hint path intact; OS dialog itself cannot be driven headless)
- [x] Live-verify responsive layout and theme hooks (CDP-verified live 2026-12-22: 390px mobile emulation + desktop widths, zero horizontal overflow either way; theme double-toggle flips `data-theme` and persists `masterbeat.theme`)
- [ ] First-time-human comprehension check (structurally verified: every control carries `title`, status lines report empty/invalid/missing states honestly, desktop screenshot inspected; needs a fresh human, not the builder)
- [x] Honest START/COURSE status when audio cannot resume — `ensureAudio()` races `resume()` against a 1s timeout and reports `PLAYING (audio blocked — click START again for sound)` instead of stalling silently at READY; live-probe found the game tab background-throttled (in-tab 1s timer unfired at 20s), so the honest text is verified by code path + handler-source read, foreground proof still open; real gestured clicks unaffected
