# MasterBeat — TODO

- [x] Long notes (LN) support in parser + renderer (v0.2.0)
- [x] Hi-speed setting + key rebinding UI (v0.3.0)
- [x] Course/dan mode (v0.4.0), local leaderboards (v0.5.0), WAV keysounds (v0.6.0)
- [x] Timing cross-checks vs BMS spec / beatoraja conventions (v0.7.0, hand-computed tests)
- [x] MIDI keyboard input (v0.8.0)
- [ ] Run beatoraja itself for a binary timing diff (needs Java toolchain; heavier future check)
- [ ] Robert-confirm: saber/knob mode sequencing (P4, via engines/supersaber + ksm-v2)
- [ ] Init heavy engines locally only when working in them (`git submodule update --init engines/<name>`)
- [ ] Live-verify MIDI learn-mode + base-note shift (file-level wired: `game/index.html` has lane/base/learn/cancel, `game/game.js` calls `beginLearn`/`cancelLearn`, persists `masterbeat.midi`; `midiStat` now shows the live note window on boot/base-change/cancel plus lane 0-7 guard; live device play unknown)
- [ ] Live-verify chart paste box + folder loading (file-level wired: `pasteInput`/`folderInput` load + report counts; folder now reports total found + loaded name; live picker unknown)
- [ ] Live-verify responsive layout and theme hooks (file-level wired: `game/styles.css` has variables, wrap, 760px + 420px breakpoints, focus rings; `themeBtn` toggles `data-theme` persisted as `masterbeat.theme`; live resize/theme observation unknown)
- [ ] Live-verify affordance hints with first-time-human check (file-level wired: every control has `title`, status lines report honestly; theme has dedicated `themeStat` so paste status is never clobbered; comprehension unknown)
