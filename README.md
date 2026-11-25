# MasterBeat — IIDX-Inspired Piano BMS Game

**Owner:** United Beats LLC · **Repo:** `UnitedBeatsLLC/masterbeat` · **Version:** see [VERSION.md](VERSION.md)

MasterBeat is United Beats' rhythm-game product: a **beatmania IIDX-inspired, piano-style BMS game** — 7 keys + scratch, BMS-format charts, EX-score judgement — built as a subproject of the United Beats umbrella (`unitedbeats/masterbeat/`), alongside the existing rhythm engines grouped as submodules.

## Play the built-in game (v0.1.0)

```bash
node game/server.js   # zero-dependency static server
# open http://localhost:4174
```

Keys: **S D F Space J K L** = keys 1–7, **Left Shift** = scratch. Or just open `game/index.html` from disk (module scripts need the server or a static host for CORS-free file access in some browsers — the server is the supported path).

## Layout

| Path | What |
|---|---|
| `game/` | The playable MasterBeat web game: BMS-subset parser, judgement/scoring engine, canvas playfield, WebAudio synth hits |
| `docs/DESIGN.md` | Game design: lanes, judgement windows, gauge, chart format, roadmap |
| `engines/` | Submodules: the existing rhythm projects MasterBeat draws on (below) |

## Engines (submodules, init on demand)

| Engine | Style | Repo |
|---|---|---|
| `engines/beatoraja` | BMS player (Java) — chart-format reference | robertpelloni/beatoraja |
| `engines/ksm-v2` | K-Shoot / Sound Voltex-style | robertpelloni/ksm-v2 |
| `engines/supersaber` | Beat Saber clone (VR saber) | robertpelloni/supersaber |
| `engines/itgmania` · `engines/stepmania` | Dance (4-panel) | robertpelloni/itgmania · /stepmania |
| `engines/pianogame` · `engines/linthesia` | Piano falling-notes | robertpelloni/pianogame · /linthesia |
| `engines/hymnmania` | Music/media rhythm content | robertpelloni/hymnmania |
| `engines/arrowvortex` | Chart editor | robertpelloni/arrowvortex |
| `engines/bobmani` | Legacy rhythm suite umbrella (reference) | robertpelloni/bobmani |

Heavy engines are registered gitlinks — clone with `git submodule update --init engines/<name>` only for what you need. MasterBeat is itself a submodule of `unitedbeats` and of `robertpelloni/workspace`.
