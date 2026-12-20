# Aurora Rescue

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Ezreal23/aurora-rescue-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Ezreal23/aurora-rescue-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A night seaplane rescue under the northern lights. You fly the rescue plane **AR-7**
over a moonlit arctic archipelago — spruce islands, lit shore cabins, a sweeping
lighthouse — on one three-part mission:

1. **Aurora rings** — thread three glowing rings over the islands; dead-centre pays a bonus.
2. **Supply drop** — a fishing boat is stranded west of the main island, flare burning.
   Line up, press **Space**, and drift the parachute crate into the amber ring.
3. **Night landing** — bring her home to the snow-island runway: slow, flat, gentle sink.

Mind the stall (slow and nose-high drops the nose), the fuel gauge, and the hull:
hard arrivals cost structure, and the water is always there if you need it — she is a
seaplane, after all. Full throttle and pull up to take off again.

## Controls

| Input | Action |
| --- | --- |
| Mouse, or ← → ↑ ↓ / A D | Bank and pitch |
| W / S (or mouse wheel) | Throttle up / down |
| Space or click | Drop the supply crate |
| C | Chase view ⇄ cockpit view (lit instrument panel) |
| P | Pause |
| M | Sound on/off |
| R | Restart the flight |

The HUD carries a compass ribbon, airspeed and altitude tapes, vertical speed, a
minimap of the archipelago with your target, and throttle / fuel / hull bars. Sound is
procedural WebAudio — engine putter, wind, ring chimes, splash — with no audio files.

## Running it

The game is static files with no build step and no network requests. Serve `game/`
with any static server and open it in a desktop browser:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

Screenshot scenes are staged deterministically with `?shot=rings|drop|cockpit|title`.

`main.ts` at the repository root is the make.fun hand-in program (Node 22, standard
library only): it copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Source layout

Hand-rolled canvas 3D, no libraries. Each file has one job:

- `game/js/config.js` — places, tuning numbers, palette
- `game/js/world.js` — deterministic height-field archipelago and prop placement
- `game/js/flight.js` — flight model: throttle, bank turns, stall, fuel, damage, touchdown
- `game/js/render3d.js` — perspective camera, aurora sky, terrain mesh, projected props
- `game/js/aircraft.js` — the seaplane from astern, and the cockpit panel
- `game/js/hud.js` — compass, tapes, mission card, minimap, title and debrief screens
- `game/js/input.js` — keyboard and mouse controls
- `game/js/audio.js` — procedural engine, wind and effects
- `game/js/main.js` — mission rules, scoring, crate physics, game flow

MIT licensed; see `LICENSE`.
