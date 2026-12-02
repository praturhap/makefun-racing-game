# Senja Circuit

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/praturhap/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/praturhap/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down sunset racer for the make.fun "Make the best racing game" bounty. Six cars, three laps
around the Karang Senja Coast: a beach straight, a fast sweeper, a cliff-top chicane and a long
dune hairpin. Vanilla JavaScript and Canvas 2D, no libraries, no network, no audio files.

## Play

Open `game/index.html` in desktop Chrome, or run `node serve.ts` and visit http://localhost:8080.

| Key | Action |
| --- | --- |
| W / Up | Throttle |
| S / Down | Brake / reverse |
| A D / Left Right | Steer |
| Space | Handbrake drift |
| R | Restart the race |
| Esc | Back to the menu |
| M | Mute |

Pick one of three cars with the mouse or arrow keys: Ember (balanced), Tidal (fast, twitchy) or
Bruiser (grippy, punchy). Tyres only hold so much sideways speed, so brake before the corner:
carry too much speed in and the car slides wide into the sand and the tyre wall. Rivals use
light rubber banding to keep the field close.

## Layout

| File | Job |
| --- | --- |
| `game/src/config.js` | Track outline, car roster, race rules |
| `game/src/track.js` | Spline track, nearest-point queries, curvature |
| `game/src/car.js` | Car physics: grip, drift, surfaces, walls |
| `game/src/ai.js` | Rival drivers and braking plans |
| `game/src/race.js` | Grid, countdown, laps, contact, standings |
| `game/src/trackArt.js` | Paints the circuit and scenery |
| `game/src/carArt.js` | Car silhouettes |
| `game/src/render.js` | Camera, scene and speed effects |
| `game/src/hud.js` | Lap, position, minimap, speedometer, start lights |
| `game/src/screens.js` | Menu, results card, confetti |
| `game/src/audio.js` | Synthesised engine, skid, beeps, music |
| `game/src/particles.js` | Dust, sparks, confetti |
| `game/src/input.js` | Keyboard |
| `game/src/shots.js` | Deterministic `?shot=start|play|finish&seed=1` scenes |
| `main.ts` | Hand-in program: copies `game/` and `screenshots/`, writes `dossier.json` |

## Hand-in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
