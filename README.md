# best-maze-game-20261212-1200-entry
[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Auuuaa/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Auuuaa/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# LUMENFALL — The Lantern Keeper's Maze

You are the last lantern keeper of the Moss Archive, a drowned library-garden
where the shelves grew into hedges and the reading lamps learned to hunt.
Carry your lantern through five deepening maze depths, gather star-gems and
coloured keys, slip past the patrolling Wraith Sentries, and reach the
glowing EXIT portal before your hearts run out. Every run is timed and every
step is counted.

## Features

- Seeded braided mazes (recursive backtracker + loop carving) that grow with
  each of the 5 depths; the seed is shown on screen.
- Fog-of-war minimap that fills in as you explore, with player dot, keys,
  doors and the exit once sighted.
- Coloured keys and locked doors placed on the true solution path, star-gems
  hidden in dead ends, and a compass beacon pointing toward the exit.
- Wraith Sentries with BFS pathfinding: they patrol waypoints, chase when
  close, and catching you costs a heart, 15 seconds and your position.
- Tools that change the route: stamina dash, a lantern flare that reveals the
  map and stuns sentries, a frost bell that freezes every sentry, and glowing
  breadcrumb marks for dead ends you never want to repeat.
- Three difficulties (Calm / Standard / Perilous), pause, instant restart,
  per-depth clear screens, a final victory rating, local best-run table, and
  fully synthesized WebAudio sound (no audio files, no network).

## How to play

- Move: WASD / arrow keys, or click a neighbouring tile.
- Dash: hold Shift or Space (drains stamina). Flare: F. Frost bell: Q.
  Breadcrumb: E. Pause: P / Esc. Restart depth: R. Mute: M.
- Open `game/index.html` in a desktop browser; everything runs offline from
  the files in `game/`.

<sub>Entered on [make.fun](https://make.fun/?ref=j8zsssgk&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
