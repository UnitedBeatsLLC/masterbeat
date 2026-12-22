# MasterBeat — Changelog

Canonical version/date: [VERSION.md](VERSION.md).

- Unreleased (on main post-0.8.0): unknown BMS data channels (e.g. `#00199`) are reported in `chart.unsupported` and surfaced in `songInfo` text + tooltip instead of being silently dropped (found by Edge CDP E2E, covered by 2 new tests, live-verified on the real tab; `verify` 34/34); folder load reports total charts found + loaded name; `TOGGLE THEME` switches `data-theme` light/dark persisted as `masterbeat.theme` with dedicated `themeStat` (defaults to OS `prefers-color-scheme`); theme now covers panels/fields/buttons via variables (dark values unchanged; canvas stays a dark playfield); second small-screen breakpoint at 420px; `midiStat` shows the live note window on boot/base-change/cancel with a lane 0-7 guard; `reset()` surfaces `chart.unsupported` in `songInfo` text + `title` instead of dropping silently; `tools/verify.mjs` also accepts Node 24 `ℹ tests/pass/fail` summaries (TAP still tried first); inline SVG favicon removes the lone `favicon.ico` 404; `reset()` now exits course mode, clears held/holding plus the judgement overlay back to READY, and file loads report in the shared status line; canvas carries an accessible label; START/START COURSE go through `ensureAudio()` (resume raced against a 1s timeout) and report `PLAYING (audio blocked — click again for sound)` instead of stalling silently when the browser withholds audio.

- 0.8.0 (2026-11-30): MIDI keyboard input with learn-mode rebinding and base-note shift.
- 0.7.0: measure-length timing conformance with hand-computed tests.
- 0.6.0: WAV keysound indexing and browser playback plan.
- 0.5.0: local leaderboards and score persistence.
- 0.4.0: course/dan mode with shared harsh gauge.
- 0.3.0: hi-speed setting and key rebinding UI.
- 0.2.0: long-note support in parser and renderer.
- 0.1.0: parser + judgement core, playable web game, demo chart, results.
