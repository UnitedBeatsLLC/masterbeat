# MasterBeat — Design v0.8.0

Authoritative design for MasterBeat (United Beats LLC), an IIDX-inspired piano BMS game. Status: v0.8.0 (2026-11-30) — playable web core plus long notes, hi-speed + rebinding, course mode, leaderboards, WAV keysounds, measure-length timing, MIDI input. Items marked **Robert-confirm** are open.

## Identity

- **Fantasy:** arcade piano-keyboard rhythm play in the beatmania IIDX shape — 7 white/black-style keys plus a scratch lane — reading standard **BMS** charts so the existing BMS ecosystem (and `engines/beatoraja` as the reference player) is the content base.
- **Not a clone of assets:** IIDX-*inspired* layout and judgement feel; no Konami assets, names, or chart data ship in this repo.

## Playfield (v1)

- 8 lanes: scratch + 7 keys (IIDX 7-key arrangement). Keyboard: `Shift` scratch, `S D F Space J K L` keys 1–7. MIDI keyboard input shipped (v0.8.0). Gamepad: roadmap.
- Notes fall top→down at constant scroll speed (hi-speed 0.5×–3× adjustable, shipped v0.3.0).
- Audio: WebAudio synthesized key sounds in the web build (no samples ship); BMS `#WAV` assets are user-supplied with real charts.

## Judgement & scoring (implemented in `game/engine.js`)

| Judgement | Window | EX | Gauge |
|---|---|---|---|
| PGREAT | ≤ 25 ms | 2 | +1.0 |
| GREAT | ≤ 60 ms | 1 | +0.6 |
| GOOD | ≤ 120 ms | 0 | +0.2 |
| BAD | ≤ 200 ms | 0 | −2.0 |
| POOR (miss) | > 200 ms | 0 | −4.0 |

Combo increments on PGREAT/GREAT/GOOD. Clear = gauge ≥ 80 at chart end (groove gauge, 0–100, start 22 — IIDX-style). Results screen: EX score / max score, judgement counts, max combo, clear/fail.

## Chart format

BMS subset parser (`game/engine.js`): `#TITLE`, `#ARTIST`, `#BPM`, `#PLAYER`, measure channels `11–19` (keys) and `16` (scratch), `#xxx03` BPM changes. Long notes (v0.2.0) and `#WAV` keysound indexing (v0.6.0) shipped; mines and BGA remain roadmap items. Unsupported commands are reported, never silently dropped. A built-in demo chart ships so the game is playable with zero external files; users can paste/load their own `.bms` text.

## Roadmap

1. **v0.1 (done):** parser + judgement core with tests, playable web game, demo chart, results.
2. **v0.2 (done):** chart file loading + folder scan UX, hi-speed, key config, long notes.
3. **v0.3 (done):** audio engine alignment with `engines/beatoraja` behavior (timing cross-checks against the reference player).
4. **v0.4–v0.8 (done):** course/dan mode, score persistence + local leaderboards, WAV keysounds, measure-length timing, MIDI keyboard input.
5. **Later:** VR/saber mode via `engines/supersaber`, SDVX-style knobs via `engines/ksm-v2` charts — **Robert-confirm** sequencing.

## Relationship to bobmani

`bobmani` remains the legacy suite umbrella (its own submodule tree). MasterBeat is the United Beats *product* above the engines: one game, one design, engines as references and future runtimes — not a second copy of bobmani's tree. If the two ever conflict, this doc wins for MasterBeat.

## Timing conformance (v0.7.0)

Timing follows the BMS spec as implemented by beatoraja (`engines/beatoraja` reference): measure-length channel 02 scales measures, channel 03 BPM changes apply at slot positions inside the (possibly scaled) measure. `game/test/timing.test.js` cross-checks parser output against hand-computed times (120 BPM = 0.5s/beat) rather than the parser's own math, including combined length+BPM cases and a no-02 regression guard. Running beatoraja itself for a binary diff remains a heavier future check (Java toolchain) and is not claimed here.
