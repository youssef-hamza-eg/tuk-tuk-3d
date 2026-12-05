# توك توك بالليل — Tuk Tuk at Night

A 3D endless runner you play in the browser: a Cairo tuk-tuk weaving through night traffic.
Built with three.js (WebGL), no build step, no server, works offline after the first visit.

**Play:** https://youssef-hamza-eg.github.io/tuk-tuk-3d/

## Controls

- Tap the left or right half of the screen to change lane
- Or swipe / drag sideways
- Arrow keys / A and D on desktop

## The game

- Endless 3-lane Cairo street at night, camera behind the tuk-tuk
- Collect جنيه notes (5, 10, 20, 50) for tips; score = metres + tips × 5
- Three crashes end the run; each crash shakes the screen, flashes red and vibrates
- Traffic speeds up over time; rows always leave a reachable lane
- Best score is saved on the device (localStorage)
- Arabic RTL interface, Eastern Arabic numerals, synthesized sound (Web Audio, no audio files)

## Files

| File | What it is |
| --- | --- |
| `index.html` | UI shell, screens, styles, Arabic webfont declarations |
| `game.js` | Game loop, input, spawning, collisions, audio, UI wiring |
| `scene.js` | Textures (canvas), street, buildings, lamps, vehicles, the tuk-tuk |
| `three.module.min.js` | three.js r160 (MIT), vendored so the game works offline |
| `sw.js` | Service worker: cache-first app shell |
| `cairo-*.woff2` | Cairo (SIL OFL) Arabic and Latin subsets |
| `manifest.webmanifest`, `icon.svg` | Add-to-home-screen metadata |

## Performance notes

- Low-poly, vertex-coloured merged geometry: one mesh for a vehicle body, one additive mesh for its lights
- Pixel ratio capped at 2, adaptive: drops to 1.35 and then disables shadows if frames run long
- One shadow-casting directional light with a tight 1024 shadow map, three point lights moved to the nearest street lamps
- Fog instead of distance culling tricks, ~60 draw calls in a busy frame

## Run locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

Service workers need `http://` or `https://`, not `file://`.

## Licences

three.js — MIT. Cairo font — SIL Open Font License 1.1. Game code and art — do what you like with it.
