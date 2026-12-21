# MasterBeat — Plan

**Brief (Robert, 2026-11-24):** a subproject called MasterBeat — an IIDX-inspired piano BMS game, its own repo, with beatoraja, KSM, a Beat Saber clone, etc. as submodules.

## Phases

1. **P0 (done, v0.1.0):** repo + design doc; BMS-subset parser and judgement/scoring engine with tests; playable web game (7 keys + scratch, demo chart, results); engines registered as submodules (init on demand).
2. **P1:** chart loading UX (file/folder), hi-speed + key config, long notes.
3. **P2:** timing/audio cross-checks against `engines/beatoraja`; WAV keysound playback for real BMS charts.
4. **P3:** course mode, local score persistence/leaderboards, dan grading.
5. **P4 (partly done, v0.8.0: MIDI shipped; remainder Robert-confirm):** MIDI keyboard input (done); saber/knob modes reusing `engines/supersaber` / `engines/ksm-v2` (open, Robert-confirm).

Stack: zero-dependency Node/browser JS for the game core (shared engine module, Node-tested). Engine repos keep their own stacks (Java/C++/etc.) — MasterBeat does not fork them.
