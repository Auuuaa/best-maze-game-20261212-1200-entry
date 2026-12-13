// world.js — builds a run and each depth inside it: where the exit portal
// stands, which doors guard the true path, where their keys hide, which dead
// ends hold star-gems, and where the Wraith Sentries begin their patrols.
// Placement is always proven solvable with BFS before the depth starts.

import { DEPTHS, DIFFICULTIES, ECLIPSE, FINAL_DEPTH, KEY_COLORS, MEDALS, WARP } from './config.js';
import { FLOOR, generateBraidedMaze, listDeadEnds, listFloorTiles } from './maze-generator.js';
import { bfsDistances, farthestTile, findPathBfs, tileIndex } from './pathfinding.js';
import { makeRng, shuffleInPlace } from './rng.js';

export function createRunState(seed, difficultyKey) {
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.standard;
  return {
    mode: 'menu',
    seed: String(seed),
    difficultyKey: diff.key,
    diff,
    depth: 1,
    depthName: DEPTHS[0].name,
    palette: DEPTHS[0].palette,
    score: 0,
    hearts: diff.hearts,
    maxHearts: diff.hearts,
    runTime: 0,
    time: 0,
    steps: 0,
    totalSteps: 0,
    gemsGot: 0,
    gemsTotal: 0,
    totalGems: 0,
    catches: 0,
    par: 90,
    grid: null, width: 0, height: 0,
    start: { x: 1, y: 1 },
    exit: { x: 1, y: 1 },
    doors: [], keys: [], gems: [], sentries: [], warpGates: [],
    warpCooldown: 0, warpsUsed: 0,
    eclipse: { phase: 'calm', timer: ECLIPSE.firstAt, survived: 0 },
    combo: { count: 0, timer: 0, best: 0 },
    medals: [], medalToast: null, depthBannerUntil: 0, catchesAtDepthStart: 0,
    keysHeld: {},
    explored: new Uint8Array(0),
    seenExit: false,
    checkpoint: { x: 1, y: 1 },
    player: freshPlayer(1.5, 1.5),
    tools: { flareCd: 0, freezeCd: 0, flareFx: 0, freezeFx: 0, marks: [] },
    particles: [], floaters: [], buttons: [],
    input: { up: false, down: false, left: false, right: false, dash: false },
    clickTarget: null,
    hoverTile: null,
    cam: { x: 0, y: 0 },
    shake: 0,
    animT: 0,
    message: null,
    tutorialUntil: 0,
    gemCombo: 0,
    exitDistance: null,
    clearStats: null,
    bestRuns: [],
    muted: false,
    shotFrozen: false,
    menuMaze: null,
  };
}

export function freshPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, walkPhase: 0, moving: false,
    stamina: 1, invuln: 0, trail: [], lastTileX: Math.floor(x), lastTileY: Math.floor(y),
    bumpCooldown: 0, stepSoundAt: 0,
  };
}

export function isFloorTile(state, x, y) {
  if (x < 0 || y < 0 || x >= state.width || y >= state.height) return false;
  return state.grid[tileIndex(state.width, x, y)] === FLOOR;
}

export function doorAt(state, x, y) {
  return state.doors.find((d) => d.x === x && d.y === y) || null;
}

// Walkable for pathfinding. Closed doors block sentries and the compass;
// the keeper may path through a door whose key they already hold.
export function isPassable(state, x, y, forKeeper = false) {
  if (!isFloorTile(state, x, y)) return false;
  const door = doorAt(state, x, y);
  if (!door || door.open) return true;
  return forKeeper && (state.keysHeld[door.color] || 0) > 0;
}

export function buildDepth(state, depth) {
  const spec = DEPTHS[Math.min(depth, FINAL_DEPTH) - 1];
  const rng = makeRng(`${state.seed}:depth:${depth}:${state.difficultyKey}`);
  const sizeBonus = state.diff.sizeBonus;
  const maze = generateBraidedMaze(spec.w + sizeBonus, spec.h + Math.floor(sizeBonus * 0.7), rng, 0.13 + depth * 0.015);
  state.depth = depth;
  state.depthName = spec.name;
  state.palette = spec.palette;
  state.grid = maze.grid;
  state.width = maze.width;
  state.height = maze.height;
  state.start = { x: 1, y: 1 };
  state.checkpoint = { x: 1, y: 1 };
  state.time = 0;
  state.steps = 0;
  state.gemsGot = 0;
  state.keysHeld = {};
  state.tools = { flareCd: 0, freezeCd: 0, flareFx: 0, freezeFx: 0, marks: [] };
  state.particles = [];
  state.floaters = [];
  state.seenExit = false;
  state.explored = new Uint8Array(state.width * state.height);
  state.player = freshPlayer(1.5, 1.5);

  const open = (x, y) => isFloorTile(state, x, y);
  state.exit = chooseExitTile(state, spec, rng);
  const solution = findPathBfs(state.width, state.height, 1, 1, state.exit.x, state.exit.y, open) || [];
  state.solutionPath = solution;
  state.par = Math.max(30, Math.round(solution.length * 0.58));

  state.warpCooldown = 0;
  state.eclipse = { phase: 'calm', timer: ECLIPSE.firstAt, survived: state.eclipse ? state.eclipse.survived : 0 };
  state.combo = { count: 0, timer: 0, best: state.combo ? state.combo.best : 0 };
  state.catchesAtDepthStart = state.catches;
  placeDoorsAndKeys(state, spec, solution, rng);
  placeGems(state, spec, rng);
  placeWarpGates(state, rng);
  placeSentries(state, spec, rng);
  revealFogAround(state, 1, 1, 5);
  updateExitDistance(state);
  snapCameraToPlayer(state);
  return state;
}

// The portal stands a good walk away — far enough to be worth finding, near
// enough that a depth is a run, not a commute. Prefer the far corners.
function chooseExitTile(state, spec, rng) {
  const dist = bfsDistances(state.width, state.height, 1, 1, (x, y) => isFloorTile(state, x, y));
  const far = farthestTile(state.width, state.height, 1, 1, (x, y) => isFloorTile(state, x, y));
  const target = Math.min(spec.exitWalk, far.dist);
  let best = { x: far.x, y: far.y };
  let bestScore = -Infinity;
  for (let y = 1; y < state.height - 1; y++) {
    for (let x = 1; x < state.width - 1; x++) {
      const d = dist[tileIndex(state.width, x, y)];
      if (d < target * 0.82) continue;
      const cornerBonus = (x + y) * 0.35;
      const score = -Math.abs(d - target) * 2 + cornerBonus + rng() * 6;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

// Doors sit ON the solution path, and any braided loop that would let the
// keeper stroll around a locked door is hedged shut, so each key truly
// gates the way on. Keys hide in the region before their door, favouring
// dead ends: the depth is always solvable in order, key then door.
function placeDoorsAndKeys(state, spec, solution, rng) {
  state.doors = [];
  state.keys = [];
  const fractions = spec.doors === 1 ? [0.55] : spec.doors === 2 ? [0.38, 0.72] : [0.3, 0.55, 0.8];
  for (let i = 0; i < spec.doors; i++) {
    const route = findPathBfs(state.width, state.height, 1, 1, state.exit.x, state.exit.y,
      (x, y) => isFloorTile(state, x, y)) || solution;
    const at = Math.floor(route.length * fractions[i]);
    const color = KEY_COLORS[i % KEY_COLORS.length].id;
    // Try door spots around the target point until one truly gates the exit
    // once its bypass loops are hedged shut; restore the maze between tries.
    let placed = null;
    for (const offset of [0, 3, -3, 6, -6, 10, -10, 15, -15, 22, -22]) {
      const tile = route[Math.min(route.length - 3, Math.max(6, at + offset))];
      if (!tile || state.doors.some((d) => d.x === tile.x && d.y === tile.y)) continue;
      const gridBefore = Uint8Array.from(state.grid);
      const door = { x: tile.x, y: tile.y, color, open: false, openAnim: 0 };
      state.doors.push(door);
      sealDoorBypasses(state, door);
      const gated = !findPathBfs(state.width, state.height, 1, 1, state.exit.x, state.exit.y,
        (x, y) => isFloorTile(state, x, y) && !(x === door.x && y === door.y));
      if (gated) {
        placed = door;
        break;
      }
      state.doors.pop();
      state.grid.set(gridBefore);
    }
    if (!placed) continue;
    const keyTile = chooseKeyTile(state, rng);
    if (keyTile) state.keys.push({ x: keyTile.x, y: keyTile.y, color, taken: false });
  }
  state.solutionPath = findPathBfs(state.width, state.height, 1, 1, state.exit.x, state.exit.y,
    (x, y) => isFloorTile(state, x, y)) || solution;
}

// Hedge shut every route to the exit that avoids this door (earlier doors
// count as open: their keys come first). A tile is only walled if the whole
// maze stays connected once the door is open.
function sealDoorBypasses(state, door) {
  const earlier = state.doors.slice(0, -1);
  const passableAvoiding = (x, y) => isFloorTile(state, x, y)
    && !(x === door.x && y === door.y);
  for (let guard = 0; guard < 24; guard++) {
    const bypass = findPathBfs(state.width, state.height, 1, 1, state.exit.x, state.exit.y, passableAvoiding);
    if (!bypass) return;
    const candidates = bypass.slice(3, -2)
      .filter((t) => !earlier.some((d) => d.x === t.x && d.y === t.y))
      .sort((a, b) => Math.abs(bypass.indexOf(a) - bypass.length / 2)
        - Math.abs(bypass.indexOf(b) - bypass.length / 2));
    // Prefer hedging that keeps every corridor connected; if none does,
    // accept a sealed-off pocket (nothing is ever placed inside one) as
    // long as the exit stays reachable through the door.
    let walled = false;
    for (const requireConnected of [true, false]) {
      for (const tile of candidates) {
        const idx = tileIndex(state.width, tile.x, tile.y);
        state.grid[idx] = 1;
        const stillSolvable = findPathBfs(state.width, state.height, 1, 1, state.exit.x, state.exit.y,
          (x, y) => isFloorTile(state, x, y));
        let connected = true;
        if (requireConnected) {
          const floorCount = listFloorTiles(state.grid, state.width, state.height).length;
          const reached = bfsDistances(state.width, state.height, 1, 1, (x, y) => isFloorTile(state, x, y));
          let reachedCount = 0;
          for (const d of reached) if (d >= 0) reachedCount += 1;
          connected = reachedCount === floorCount;
        }
        if (stillSolvable && connected) {
          walled = true;
          break;
        }
        state.grid[idx] = FLOOR;
      }
      if (walled) break;
    }
    if (!walled) return;
  }
}

function chooseKeyTile(state, rng) {
  // Reachable from the start with the newest door (and any later ones) shut,
  // but earlier doors treated as open: their keys come first by construction.
  const newest = state.doors[state.doors.length - 1];
  const blocked = new Set(state.doors.filter((d) => d === newest).map((d) => `${d.x},${d.y}`));
  const dist = bfsDistances(state.width, state.height, 1, 1,
    (x, y) => isFloorTile(state, x, y) && !blocked.has(`${x},${y}`));
  const taken = new Set([
    ...state.keys.map((k) => `${k.x},${k.y}`),
    ...state.doors.map((d) => `${d.x},${d.y}`),
    `${state.exit.x},${state.exit.y}`, '1,1',
  ]);
  const deadEnds = new Set(listDeadEnds(state.grid, state.width, state.height).map((t) => `${t.x},${t.y}`));
  // A fair hunt, not a marathon: prefer a dead end a moderate walk away,
  // roughly as deep into the maze as the door it opens.
  const targetWalk = 26 + state.depth * 9 + state.doors.length * 14;
  const candidates = listFloorTiles(state.grid, state.width, state.height)
    .filter((t) => {
      const d = dist[tileIndex(state.width, t.x, t.y)];
      return d >= 8 && !taken.has(`${t.x},${t.y}`);
    })
    .map((t) => ({
      ...t,
      score: -Math.abs(dist[tileIndex(state.width, t.x, t.y)] - targetWalk) * 1.6
        + (deadEnds.has(`${t.x},${t.y}`) ? 20 : 0)
        + rng() * 12,
    }))
    .sort((a, b) => b.score - a.score);
  return candidates.length ? candidates[0] : null;
}

function placeGems(state, spec, rng) {
  const reserved = new Set([
    ...state.keys.map((k) => `${k.x},${k.y}`),
    ...state.doors.map((d) => `${d.x},${d.y}`),
    `${state.exit.x},${state.exit.y}`, '1,1', '2,1', '1,2',
  ]);
  const dist = bfsDistances(state.width, state.height, 1, 1, (x, y) => isFloorTile(state, x, y));
  const deadEnds = shuffleInPlace(rng, listDeadEnds(state.grid, state.width, state.height)
    .filter((t) => !reserved.has(`${t.x},${t.y}`) && dist[tileIndex(state.width, t.x, t.y)] > 5));
  const others = shuffleInPlace(rng, listFloorTiles(state.grid, state.width, state.height)
    .filter((t) => !reserved.has(`${t.x},${t.y}`) && dist[tileIndex(state.width, t.x, t.y)] > 9));
  const chosen = [];
  for (const t of [...deadEnds, ...others]) {
    if (chosen.length >= spec.gems) break;
    if (chosen.some((c) => Math.abs(c.x - t.x) + Math.abs(c.y - t.y) < 4)) continue;
    chosen.push(t);
  }
  state.gems = chosen.map((t) => ({ x: t.x, y: t.y, taken: false, phase: rng() * Math.PI * 2 }));
  state.gemsTotal = state.gems.length;
}

function placeSentries(state, spec, rng) {
  const count = Math.max(1, spec.sentries + state.diff.sentryBonus);
  const dist = bfsDistances(state.width, state.height, 1, 1, (x, y) => isFloorTile(state, x, y));
  const spots = shuffleInPlace(rng, listFloorTiles(state.grid, state.width, state.height)
    .filter((t) => dist[tileIndex(state.width, t.x, t.y)] > 16
      && !(t.x === state.exit.x && t.y === state.exit.y)
      && !doorAt(state, t.x, t.y)));
  state.sentries = [];
  for (const t of spots) {
    if (state.sentries.length >= count) break;
    if (state.sentries.some((s) => Math.abs(s.homeX - t.x) + Math.abs(s.homeY - t.y) < 9)) continue;
    state.sentries.push({
      x: t.x + 0.5, y: t.y + 0.5, homeX: t.x, homeY: t.y,
      path: [], pathAt: 0, repathIn: rng() * 0.5, mode: 'patrol',
      stun: 0, alarmCooldown: 0, phase: rng() * Math.PI * 2, face: 1, boss: false,
    });
  }
  // Depth 5 is guarded by THE ARCHIVIST: a crowned boss wraith, larger,
  // faster and keener than any sentry, who haunts the EXIT portal itself.
  if (state.depth >= FINAL_DEPTH && state.sentries.length) {
    const boss = state.sentries[0];
    const guard = listFloorTiles(state.grid, state.width, state.height)
      .filter((t) => Math.abs(t.x - state.exit.x) + Math.abs(t.y - state.exit.y) >= 3
        && Math.abs(t.x - state.exit.x) + Math.abs(t.y - state.exit.y) <= 7
        && !doorAt(state, t.x, t.y))
      .sort((p, q) => (Math.abs(p.x - state.exit.x) + Math.abs(p.y - state.exit.y))
        - (Math.abs(q.x - state.exit.x) + Math.abs(q.y - state.exit.y)))[0];
    if (guard) {
      boss.x = guard.x + 0.5;
      boss.y = guard.y + 0.5;
      boss.homeX = guard.x;
      boss.homeY = guard.y;
    }
    boss.boss = true;
    boss.name = 'THE ARCHIVIST';
  }
}

// Warp gates: linked portal pairs (cyan ↔ violet) set far apart on open
// floor. Stepping into one folds the archive and drops the keeper at its
// twin — a shortcut, an escape hatch, and a risk when a wraith is waiting.
function placeWarpGates(state, rng) {
  state.warpGates = [];
  const pairs = WARP.pairsByDepth[Math.min(state.depth, FINAL_DEPTH) - 1] || 1;
  const reserved = new Set([
    ...state.keys.map((k) => `${k.x},${k.y}`),
    ...state.doors.map((d) => `${d.x},${d.y}`),
    ...state.gems.map((g) => `${g.x},${g.y}`),
    `${state.exit.x},${state.exit.y}`, '1,1', '2,1', '1,2',
  ]);
  const dist = bfsDistances(state.width, state.height, 1, 1, (x, y) => isFloorTile(state, x, y));
  const spots = shuffleInPlace(rng, listFloorTiles(state.grid, state.width, state.height)
    .filter((t) => !reserved.has(`${t.x},${t.y}`) && dist[tileIndex(state.width, t.x, t.y)] > 12));
  for (let pair = 0; pair < pairs; pair++) {
    const a = spots.find((t) => !state.warpGates.some((g) => Math.abs(g.x - t.x) + Math.abs(g.y - t.y) < 8));
    if (!a) break;
    // The twin sits as far across the maze as we can put it.
    const b = spots
      .filter((t) => t !== a && !state.warpGates.some((g) => g.x === t.x && g.y === t.y))
      .sort((p, q) => (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)) - (Math.abs(p.x - a.x) + Math.abs(p.y - a.y)))[0];
    if (!b) break;
    state.warpGates.push(
      { x: a.x, y: a.y, pair, hue: 'cyan', phase: rng() * Math.PI * 2 },
      { x: b.x, y: b.y, pair, hue: 'violet', phase: rng() * Math.PI * 2 },
    );
  }
}

// Medals: small permanent honours for the run, toasted on screen the moment
// they are earned and listed on the victory card.
export function unlockMedal(state, id) {
  if (state.medals.includes(id)) return false;
  const spec = MEDALS.find((m) => m.id === id);
  if (!spec) return false;
  state.medals.push(id);
  state.medalToast = { icon: spec.icon, label: spec.label, until: state.animT + 3.4 };
  state.score += Math.round(250 * state.diff.scoreMul);
  return true;
}

export function eclipseActive(state) {
  return state.eclipse && state.eclipse.phase === 'eclipse';
}

// Fog of war: the lantern reveals a soft disc; the flare reveals far more.
export function revealFogAround(state, cx, cy, radius) {
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= radius * radius + radius * 0.6) {
        state.explored[tileIndex(state.width, x, y)] = 1;
      }
    }
  }
  if (state.explored[tileIndex(state.width, state.exit.x, state.exit.y)]) state.seenExit = true;
}

export function exploredShare(state) {
  let seen = 0;
  for (let i = 0; i < state.explored.length; i++) seen += state.explored[i];
  return state.explored.length ? seen / state.explored.length : 0;
}

export function updateExitDistance(state) {
  const px = Math.floor(state.player.x);
  const py = Math.floor(state.player.y);
  // The beacon counts steps through locked doors too: it measures the walk
  // home, even when a key still stands between the keeper and the portal.
  const path = findPathBfs(state.width, state.height, px, py, state.exit.x, state.exit.y,
    (x, y) => isFloorTile(state, x, y));
  state.exitDistance = path ? path.length - 1 : null;
  state.exitPath = path;
}

export function snapCameraToPlayer(state) {
  const viewTilesX = 900 / 36;
  const viewTilesY = 648 / 36;
  state.cam.x = clampCam(state.player.x - viewTilesX / 2, state.width - viewTilesX);
  state.cam.y = clampCam(state.player.y - viewTilesY / 2, state.height - viewTilesY);
}

export function followCamera(state, dt) {
  const viewTilesX = 900 / 36;
  const viewTilesY = 648 / 36;
  const targetX = clampCam(state.player.x - viewTilesX / 2, state.width - viewTilesX);
  const targetY = clampCam(state.player.y - viewTilesY / 2, state.height - viewTilesY);
  const ease = Math.min(1, dt * 5.5);
  state.cam.x += (targetX - state.cam.x) * ease;
  state.cam.y += (targetY - state.cam.y) * ease;
}

function clampCam(value, max) {
  if (max <= 0) return max / 2;
  return Math.max(0, Math.min(max, value));
}

export function showMessage(state, text, seconds = 2.6) {
  state.message = { text, until: state.animT + seconds };
}
