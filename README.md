# Aurora Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/chii66550-ship-it/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/chii66550-ship-it/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Fly a little courier plane between island airstrips at the edge of the polar
night. Lift off at dawn, dusk or under the aurora, thread every glowing
route ring in order, mind the fuel gauge and the stall warning, then put
the mail down gently on the far runway.

![Aurora Courier at dusk, banked onto a route ring](screenshots/1-cover.jpg)

## The three routes

- **Route 1 · Dawn Post** — first light over the fjord, six easy rings.
- **Route 2 · Ember Run** — dusk over the lit townships, eight rings.
- **Route 3 · Aurora Mail** — full polar night, ten rings, thin fuel margin.

Scoring rewards dead-centre ring passes, a smooth touchdown, fuel left in
the tank and beating the route's par time. Best scores persist per route.

## Controls

| Keys | Action |
| --- | --- |
| W / S or ↑ / ↓ | Pitch — climb and descend |
| A / D or ← / → | Bank and turn |
| Shift / Ctrl or + / − | Throttle up / down |
| Mouse hold + move | Steer toward the cursor |
| Mouse wheel | Trim throttle |
| F | Flaps: up → take-off → landing |
| Space / B | Wheel brake |
| C | Chase / high chase camera |
| P or Esc | Pause |
| R | Restart route |
| H | Help |
| M | Mute |
| 1 · 2 · 3 | Choose route |

## How it is built

Plain static files, no build step and no network requests: `game/index.html`
plus ES modules under `game/src/`, each with one job —

- `config.js` — routes, sky palettes, scoring
- `terrain.js` — the seeded island heightfield, townships and forest
- `flight.js` — flight model and mission rules (pure simulation)
- `render3d.js` — chase-camera software 3D on Canvas 2D: terrain mesh, sea,
  aurora, clouds, runways, rings, particles
- `aircraft.js` — the courier plane, control surfaces and nav lights
- `hud.js` — compass, speed/altitude tapes, pitch ladder, instruments, minimap
- `screens.js` — title, help, pause and results
- `input.js`, `audio.js` — keyboard/mouse controls and synthesised sound
  (engine, wind, ring chimes; no audio files)
- `shots.js` — the `?shot=` scenes the screenshots were taken from

Everything is original: idea, art, names and sound are generated in code,
with no external assets or libraries.

## Play locally

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static HTTP server in a desktop browser.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`. Locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see [LICENSE](LICENSE).
