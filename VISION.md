# MasterBeat — Vision

MasterBeat (United Beats LLC) is the IIDX-inspired piano BMS product: 7 keys + scratch, BMS-format charts, EX-score judgement, groove gauge. See [VERSION.md](VERSION.md) for the canonical version.

Fantasy: arcade piano-keyboard rhythm play in the beatmania IIDX shape, reading the existing BMS ecosystem. No Konami assets, names, or chart data ship in this repo.

Product rules:
- One game, one surface. Most capabilities live on the single screen; order by frequency and task criticality. No blanket Simple/Advanced split.
- Every control executes truthfully. No dead links, stub handlers, or silent no-ops. Labels say what happens.
- Engines under `engines/` are references and future runtimes, init on demand. `bobmani` stays the legacy suite umbrella; on conflict [docs/DESIGN.md](docs/DESIGN.md) wins for MasterBeat.
- Unsupported chart commands are reported, never silently dropped.
