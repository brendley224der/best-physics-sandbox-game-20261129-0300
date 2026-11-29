# Tumbleyard — build it, break it

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/brendley224der/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/brendley224der/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
<sub>Entered on [make.fun](https://make.fun/?ref=amsc6jjj&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>

A complete physics sandbox game for the make.fun bounty
`best-physics-sandbox-game-20261129-0300`. It runs offline in a desktop browser
from the static files under `game/` — no build step, no network requests, no
libraries.

## The game

You are the foreman of a little yard. Build towers, bridges, carts and roller
runs from beams, girders, crates, balls, wheels, ropes and balloons, then watch
gravity do its work: beams snap under strain, towers wobble and fall, carts
launch off the ramp and fly the gap. Bombs bring everything down at once.

- **Build toolbar** (top): eight parts, three tools (Build / Grab / Erase) and
  four ready-made yards — Sky Tower, Drawbridge, Roller Run, Catapult Cart.
- **Goals that show**: bank 3 balls in the green goal, keep a tower standing
  10 seconds, beat your tallest build. The HUD tracks parts, banked balls,
  tallest point and standing time.
- **Physics**: a verlet particle engine written for this game
  (`game/src/physics.js`) — stiff and rope constraints that snap under strain,
  circle and ledge collision, explosions, balloons that lift.
- **Sound**: all synthesized live with WebAudio (`game/src/sound.js`) — thuds,
  snaps, chimes and booms. No audio files.
- **Keyboard + mouse**: drag to place beams, girders and ropes; click to drop
  crates, balls, wheels, balloons and bombs; `1–8` pick a part, `G` grab,
  `E` erase, `Space` pause, `C` clear.

## Play it

```
node serve.ts
```

then open http://localhost:8080 in desktop Chrome.

## Hand it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `vendor/makefun-game.ts` library.

## Screenshots

`screenshots/` holds three real renders of the game's own code, staged by
`game/src/shots.js` through `?shot=start|play|end&seed=7`:
`1-start.jpg` (title over a tower), `2-play.jpg` (bridge, balls rolling, cart
mid-flight over the gap), `3-end.jpg` (tower mid-collapse after a bomb).

## License

MIT — see `LICENSE`.
