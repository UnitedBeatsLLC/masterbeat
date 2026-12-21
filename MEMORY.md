# MasterBeat — Memory

Non-sensitive architecture notes. No secrets live here.

- Pure logic lives in Node-tested modules: `game/engine.js`, `game/settings.js`, `game/course.js`, `game/scores.js`, `game/keysound.js`, `game/midi.js`. The browser layer `game/game.js` wires input, audio, canvas, and storage.
- BMS subset: lanes 11–19 plus scratch 16; long notes are 5x twins; measure length channel 02; BPM channel 03 hex; `#WAV` indexed; unsupported and unterminated LNs reported, never silent.
- Judgement: PGREAT 25ms, GREAT 60, GOOD 120, BAD 200, else POOR. Free-play gauge starts 22, clear at 80. Course gauge starts 100, must end at 30 or above.
- MIDI default: B below middle C is scratch, C–B are keys 1–7; learn mode steals one note per lane; maps persist in `localStorage`.
- Engines are gitlinks, init on demand. `bobmani` is the legacy umbrella; MasterBeat is the product.
