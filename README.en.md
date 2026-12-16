# ts-redalert2 · Red Alert 2 & Yuri's Revenge browser engine

[中文说明](README.md) · [Pixel Red Alert](#pixel-red-alert) · [Three.js effects](guides/effects.md) · [Rendering benchmark](guides/performance.md) · [Source code](src/)

**ts-redalert2 is an open-source real-time strategy (RTS) engine for Command & Conquer: Red Alert 2 (RA2).** It reimplements game logic in TypeScript, draws the battlefield with Three.js and WebGL 2, and uses React for menus and the in-game HUD. You can play skirmishes, review replays and experiment with live chat interactions. Bring your own game data.

## Does it support Yuri's Revenge?

Support for **Command & Conquer: Yuri's Revenge (YR)** is in development. The default [engine selector](src/engine/Engine.ts) runs Red Alert 2. The engine includes YR theater definitions, and the [virtual file system](src/data/vfs/VirtualFileSystem.ts) recognizes archives such as `ra2md.mix`. Complete YR campaigns, faction behavior and third-party mod compatibility remain unverified.

## Run locally

Use Git, Bun 1.3+, Node.js 22.12+ and a desktop browser with WebGL 2, Web Audio and file system access, such as Chrome or Edge.

```bash
git clone https://github.com/huangkaoya/ts-redalert2.git
cd ts-redalert2
bun install --frozen-lockfile
bun run dev --host 127.0.0.1
```

Open the HTTPS address printed by Vite (port `4000` by default). When prompted, select the folder from your own RA2 installation containing `ra2.mix`, `language.mix` and `multi.mix`. The [local importer](src/engine/gameRes/GameResImporter.ts) treats `theme.mix` as optional. Choose a map, side and computer opponent to start a skirmish.

**Want to try the renderer without game files?** Open `/src/test/rendering/scale.html` on the same development server. The page uses generated geometry and takes two measurements, one at full view and one while panning.

## Pixel Red Alert

Enable **HD pixel art** in **Options → Graphics** before starting a match or replay. The setting defaults to off. Return to the main menu to switch back. In pixel mode, the mouse wheel zooms the battlefield from 1× to 5×.

![Pixel Red Alert gameplay showing a Rhino Tank crossing the shallows and climbing the opposite bank](guides/media/pixel-red-alert.gif)

*Recorded in a local skirmish on `mp02t2.map`. Each crossing takes one move order to the far bank. The Rhino Tank picks its route, slows down in the water and picks up speed on land.*

This mode uses [ply2d](https://github.com/danielwh2/ply2d) to draw voxel units. Wind, vehicles and rotors disturb temperate grass, and individual stones disappear as harvesters mine a deposit. The repository includes [tree, shadow and mineral atlases](src/engine/ply2d/art). Each layer falls back to the original sprites if its atlas fails to load. You still need your own game files.

In **local single-player skirmishes**, this option also lets tracked vehicles ford shallow water. Shallows extend up to two water tiles from a passable bank, with beach tiles serving as the approach. Vehicles travel at 45% of base speed in the shallows and regain land speed on exit. Pathfinding accounts for the slowdown and can choose a faster dry route. Deep water, bridge decks, infantry and ships retain their original rules.

All multiplayer matches and new games with the setting off use the original movement rules. Replays follow the recorded rules regardless of the current graphics setting. Ford-enabled recordings require a client that supports the rule. Older recordings remain playable.

## Why use TypeScript and Three.js for an RTS?

- **Short edit cycles.** Vite transforms modules on demand. React and CSS edits can update in place, and some engine edits reload the page. You can iterate without creating a fresh production bundle on disk after every change. In a [local smoke-effect edit](guides/effects.md), the dev server served the new opacity and all 120 existing output files stayed untouched. Dependency installs, caches and release builds still write files.
- **Effects you can change independently.** Follow the [smoke example](guides/effects.md) or explore [spark emitters](src/engine/renderable/fx/SparkFx.ts), [motion trails](src/engine/renderable/fx/LineTrailFx.ts) and [palette materials](src/engine/gfx/material/). The effects live separately from the [simulation rules](src/game/rules/).
- **Large maps and dense scenes.** [Terrain rendering](src/engine/renderable/entity/map/MapTileLayer.ts) packs tiles into a texture atlas and merges geometry. The [mesh batcher](src/engine/gfx/batch/MeshBatchManager.ts) groups compatible objects and culls distant instances while retaining relevant shadow casters.

The maintainers report smooth play in large-map and 10,000+ unit scenarios. To measure one part of that workload, the [reproducible WebGL test](guides/performance.md) submits **12,288 moving meshes in 12 draw calls** at full view. Three runs on an Apple M5 Max with Chrome 159 averaged about 120 FPS each at 1280 × 720. The test excludes game AI, pathfinding, unit art and terrain. Full-match performance depends on the machine, map and orders.

## Find the implementation

| Area | Source |
| --- | --- |
| File formats | [MIX](src/data/MixFile.ts) · [SHP](src/data/ShpFile.ts) · [VXL](src/data/VxlFile.ts) · [HVA](src/data/HvaFile.ts) · [TMP](src/data/TmpFile.ts) · [maps](src/data/MapFile.ts) |
| Simulation | [Game loop](src/game/Game.ts) · [units and structures](src/game/gameobject/) · [triggers](src/game/trigger/) · [AI](src/game/ai/) |
| Graphics | [World scene](src/engine/renderable/WorldScene.ts) · [voxel batches](src/engine/renderable/builder/VxlBatchedBuilder.ts) · [sprites](src/engine/renderable/builder/BatchShpBuilder.ts) |
| Interfaces | [Menus](src/gui/screen/mainMenu/) · [HUD](src/gui/screen/game/) · [replays](src/network/gamestate/Replay.ts) · [interactive tools](src/tools/) |

Run `bun run test:sim` for game logic, `bun run test:rendering` for the graphics tests and `bun run typecheck:entry` to check the app entry point. Run `bun run build` to produce `dist/`, then `bun run preview` after stopping the dev server.

## Project background

This community project is independent of the build hosted at RA2WEB. The repository documents its RA2WEB background, contributions from the OpenRA and XCC ecosystems, and terms for contributions in the [project statement](README.md#disclaimer). See the [license](LICENSE), [project notices](README.md#许可证) and [credits](README.md#致谢-special-thanks). Use game assets from a copy you own.
