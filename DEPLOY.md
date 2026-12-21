# MasterBeat — Deploy

There is no cloud deploy. The game is a zero-dependency static server plus browser UI.

Run locally:
- `node game/server.js` (port `4174` by default, `PORT` overrides)
- Open `http://localhost:4174`

Notes:
- `game/server.js` serves files under `game/` only; missing paths return 404.
- Scores, settings, and MIDI maps persist per machine in `localStorage`; no backend or account.
- WAV keysounds are user-supplied audio files loaded in the browser; no samples ship.
