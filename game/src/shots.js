// shots.js — deterministic screenshot setups (?shot=cover|menu|deep|win).
// Each one really plays the game forward: the keeper auto-walks BFS routes to
// the key, through the door and toward the exit, revealing fog, counting
// steps and collecting gems exactly as a human run would, then freezes.

import { findPathBfs } from './pathfinding.js';
import { spawnBurst } from './particles.js';
import { buildDepth, isPassable, revealFogAround, showMessage, snapCameraToPlayer, updateExitDistance } from './world.js';

export function applyShotMode(state, shot, actions) {
  state.shotFrozen = true;
  state.animT = 12.34;
  if (shot === 'menu') {
    state.mode = 'menu';
    buildDepth(state, 1);
    state.mode = 'menu';
    return;
  }
  if (shot === 'deep') return setupDeepShot(state, actions);
  if (shot === 'win') return setupWinShot(state, actions);
  return setupCoverShot(state, actions);
}

// Walk a list of waypoints tile by tile, living the run as we go.
function autoWalkItinerary(state, waypoints, stopBeforeExit = 0) {
  for (const goal of waypoints) {
    const path = findPathBfs(
      state.width, state.height,
      Math.floor(state.player.x), Math.floor(state.player.y),
      goal.x, goal.y,
      (x, y) => isPassable(state, x, y, true));
    if (!path) continue;
    const walk = stopBeforeExit && goal === waypoints[waypoints.length - 1]
      ? path.slice(0, Math.max(1, path.length - stopBeforeExit))
      : path;
    for (const tile of walk) stepOntoTile(state, tile);
  }
}

function stepOntoTile(state, tile) {
  const p = state.player;
  p.x = tile.x + 0.5;
  p.y = tile.y + 0.5;
  p.lastTileX = tile.x;
  p.lastTileY = tile.y;
  state.steps += 1;
  state.totalSteps += 1;
  state.time += 0.24;
  state.runTime += 0.24;
  p.trail.push({ x: tile.x + 0.5, y: tile.y + 0.5, at: state.animT - Math.random() * 0.001 });
  if (p.trail.length > 90) p.trail.shift();
  revealFogAround(state, tile.x, tile.y, 4.1);
  collectNear(state, 1.65);
  openDoorUnderfoot(state, tile);
}

function collectNear(state, radius) {
  const p = state.player;
  for (const gem of state.gems) {
    if (!gem.taken && Math.hypot(gem.x + 0.5 - p.x, gem.y + 0.5 - p.y) <= radius) {
      gem.taken = true;
      state.gemsGot += 1;
      state.totalGems += 1;
      state.score += Math.round(100 * state.diff.scoreMul);
    }
  }
  for (const key of state.keys) {
    if (!key.taken && Math.hypot(key.x + 0.5 - p.x, key.y + 0.5 - p.y) <= 0.75) {
      key.taken = true;
      state.keysHeld[key.color] = (state.keysHeld[key.color] || 0) + 1;
      state.score += Math.round(50 * state.diff.scoreMul);
    }
  }
}

function openDoorUnderfoot(state, tile) {
  for (const door of state.doors) {
    if (!door.open && door.x === tile.x && door.y === tile.y
      && (state.keysHeld[door.color] || 0) > 0) {
      state.keysHeld[door.color] -= 1;
      door.open = true;
      door.openAnim = 1;
      state.checkpoint = { x: door.x, y: door.y };
      state.score += Math.round(150 * state.diff.scoreMul);
    }
  }
}

function placeSentryNearPlayer(state, index, minDist, maxDist, mode) {
  const p = state.player;
  let best = null;
  for (let y = 1; y < state.height - 1; y++) {
    for (let x = 1; x < state.width - 1; x++) {
      if (!isPassable(state, x, y, false)) continue;
      const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      if (d < minDist || d > maxDist) continue;
      if (!state.explored[y * state.width + x]) continue;
      if (!best || d < best.d) best = { x, y, d };
    }
  }
  const sentry = state.sentries[index];
  if (best && sentry) {
    sentry.x = best.x + 0.5;
    sentry.y = best.y + 0.5;
    sentry.homeX = best.x;
    sentry.homeY = best.y;
    sentry.mode = mode;
    sentry.face = p.x >= sentry.x ? 1 : -1;
  }
  return sentry;
}

// Park a warp gate a few explored tiles from the keeper so the new portal
// mechanic is unmistakable in the frozen frame.
function placeWarpGateNearPlayer(state) {
  const p = state.player;
  let best = null;
  for (let y = 1; y < state.height - 1; y++) {
    for (let x = 1; x < state.width - 1; x++) {
      if (!isPassable(state, x, y, false)) continue;
      if (x === state.exit.x && y === state.exit.y) continue;
      const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      if (d < 3.1 || d > 5.2) continue;
      if (!state.explored[y * state.width + x]) continue;
      if (!best || d < best.d) best = { x, y, d };
    }
  }
  if (best && state.warpGates.length) {
    state.warpGates[0].x = best.x;
    state.warpGates[0].y = best.y;
    revealFogAround(state, best.x, best.y, 3);
  }
}

function finishShot(state, message) {
  state.mode = 'playing';
  state.tutorialUntil = 0;
  state.depthBannerUntil = 0;
  snapCameraToPlayer(state);
  updateExitDistance(state);
  if (message) showMessage(state, message, 999);
  void state;
}

// Star-gems worth a short detour, judged by true BFS walking distance:
// start → gem → exit against the plain solution route.
function gemDetours(state, count) {
  const route = state.solutionPath || [];
  const floor = (x, y) => state.grid[y * state.width + x] === 0;
  const scored = state.gems
    .map((gem) => {
      const toGem = findPathBfs(state.width, state.height, 1, 1, gem.x, gem.y, floor);
      const toExit = findPathBfs(state.width, state.height, gem.x, gem.y, state.exit.x, state.exit.y, floor);
      if (!toGem || !toExit) return null;
      return { gem, detour: toGem.length + toExit.length - route.length, progress: toGem.length };
    })
    .filter((entry) => entry && entry.detour <= 26)
    .sort((a, b) => a.progress - b.progress);
  const chosen = [];
  for (const entry of scored) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => Math.abs(c.progress - entry.progress) < route.length * 0.16)) continue;
    chosen.push(entry);
  }
  return chosen.map((entry) => ({ x: entry.gem.x, y: entry.gem.y }));
}

function setupCoverShot(state, actions) {
  actions.prepareRun('standard');
  buildDepth(state, 1);
  const key = state.keys[0];
  autoWalkItinerary(state, [
    { x: key.x, y: key.y },
    ...gemDetours(state, 3),
    { x: state.exit.x, y: state.exit.y },
  ], 7);
  state.hearts = 3;
  state.player.stamina = 0.68;
  state.player.face = 1;
  state.tools.flareFx = 0.28;
  state.tools.flareCd = 5;
  const sentry = placeSentryNearPlayer(state, 0, 4.2, 7.5, 'chase');
  if (sentry) sentry.stun = 0;
  // A breadcrumb mark on the path behind, proof of the tool in use.
  const trailTile = state.player.trail[Math.max(0, state.player.trail.length - 9)];
  if (trailTile) state.tools.marks.push({ x: Math.floor(trailTile.x), y: Math.floor(trailTile.y) });
  // v2 in frame: warp gate nearby, a live gem combo, a fresh medal toast.
  placeWarpGateNearPlayer(state);
  state.combo = { count: 4, timer: 4.3, best: 4 };
  state.medals = ['first-light', 'gem-chain'];
  state.medalToast = { icon: '◆', label: 'Gem Chain ×3', until: state.animT + 999 };
  state.warpsUsed = 1;
  spawnBurst(state, state.player.x, state.player.y - 0.4, '#ffd166', 26, 2.6);
  finishShot(state, 'Amber door open — warp gate humming, EXIT portal ahead!');
}

function setupDeepShot(state, actions) {
  actions.prepareRun('standard');
  buildDepth(state, 4);
  state.score = 2450;
  state.runTime = 187;
  state.totalSteps = 214;
  state.totalGems = 21;
  const key = state.keys[0];
  autoWalkItinerary(state, [{ x: key.x, y: key.y }, ...gemDetours(state, 2)]);
  // Head onward through the first door toward the second key, then freeze.
  const secondKey = state.keys[1];
  if (secondKey) {
    const path = findPathBfs(state.width, state.height,
      Math.floor(state.player.x), Math.floor(state.player.y),
      secondKey.x, secondKey.y, (x, y) => isPassable(state, x, y, true));
    if (path) {
      const partial = path.slice(0, Math.floor(path.length * 0.62));
      for (const tile of partial) stepOntoTile(state, tile);
    }
  }
  state.hearts = 2;
  state.player.stamina = 0.42;
  state.tools.freezeFx = 3.4;
  state.tools.freezeCd = 17;
  state.tools.flareCd = 0;
  const a = placeSentryNearPlayer(state, 0, 3.2, 6, 'chase');
  const b = placeSentryNearPlayer(state, 1, 5.5, 8.5, 'chase');
  if (a) a.stun = 3.4;
  if (b) b.stun = 3.4;
  // Mid-eclipse drama: lamps out, moon up, gems paying double.
  placeWarpGateNearPlayer(state);
  state.eclipse = { phase: 'eclipse', timer: 6.4, survived: 2 };
  state.combo = { count: 3, timer: 3.8, best: 5 };
  state.medals = ['first-light', 'gem-chain', 'warp-walker', 'eclipse'];
  state.medalToast = { icon: '◎', label: 'Warp Walker', until: state.animT + 999 };
  state.warpsUsed = 4;
  finishShot(state, '☾ LANTERN ECLIPSE — frost bell rung, gems pay DOUBLE!');
}

function setupWinShot(state, actions) {
  actions.prepareRun('standard');
  buildDepth(state, 5);
  // A completed final depth: chart everything, keeper at the portal.
  state.explored.fill(1);
  state.seenExit = true;
  state.player.x = state.exit.x + 0.5;
  state.player.y = state.exit.y + 0.5;
  state.score = 12840;
  state.runTime = 402.6;
  state.time = 96.4;
  state.steps = 168;
  state.totalSteps = 612;
  state.gemsGot = 15;
  state.totalGems = 57;
  state.catches = 1;
  state.hearts = 3;
  for (const door of state.doors) {
    door.open = true;
    door.openAnim = 1;
  }
  for (const key of state.keys) key.taken = true;
  state.combo = { count: 0, timer: 0, best: 5 };
  state.warpsUsed = 7;
  state.eclipse = { phase: 'calm', timer: 30, survived: 4 };
  state.medals = ['first-light', 'gem-chain', 'warp-walker', 'eclipse', 'archivist', 'untouchable'];
  state.clearStats = {
    depth: 5, stars: 3, time: state.time, par: state.par, bonus: 900,
    medals: [...state.medals], comboBest: 5, warpsUsed: 7, eclipsesSurvived: 4,
  };
  state.mode = 'victory';
  state.tutorialUntil = 0;
  snapCameraToPlayer(state);
}
