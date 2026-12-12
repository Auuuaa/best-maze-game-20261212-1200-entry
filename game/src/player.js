// player.js — the lantern keeper: smooth tile-colliding movement, stamina
// dash, picking up keys and star-gems, opening coloured doors, the three
// route-changing tools, and stepping through the EXIT portal.

import { KEY_COLORS, TOOLS } from './config.js';
import {
  playBump, playDoor, playFlare, playFreezeBell, playGem, playKey, playLocked, playStep,
} from './audio.js';
import { spawnBurst, spawnFloater, spawnMotes } from './particles.js';
import { doorAt, isPassable, revealFogAround, showMessage, updateExitDistance } from './world.js';

const WALK_SPEED = 4.35; // tiles per second
const DASH_SPEED = 7.4;
const RADIUS = 0.31;

export function updatePlayer(state, dt, actions) {
  const p = state.player;
  const input = state.input;
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  // Mouse: clicking a neighbouring tile walks the keeper onto it.
  if (dx === 0 && dy === 0 && state.clickTarget) {
    const tx = state.clickTarget.x + 0.5 - p.x;
    const ty = state.clickTarget.y + 0.5 - p.y;
    if (Math.abs(tx) < 0.06 && Math.abs(ty) < 0.06) state.clickTarget = null;
    else if (Math.abs(tx) > Math.abs(ty)) dx = Math.sign(tx);
    else dy = Math.sign(ty);
  } else if (dx !== 0 || dy !== 0) {
    state.clickTarget = null;
  }

  const length = Math.hypot(dx, dy) || 1;
  dx /= length;
  dy /= length;
  const wantDash = input.dash && (dx !== 0 || dy !== 0) && p.stamina > 0.02;
  if (wantDash) p.stamina = Math.max(0, p.stamina - dt * 0.42);
  else p.stamina = Math.min(1, p.stamina + dt * 0.24);
  const speed = wantDash ? DASH_SPEED : WALK_SPEED;
  p.moving = dx !== 0 || dy !== 0;
  p.dashing = wantDash && p.moving;
  if (dx !== 0) p.face = Math.sign(dx);
  if (p.moving) p.walkPhase += dt * (p.dashing ? 15 : 10);

  const beforeX = p.x;
  const beforeY = p.y;
  moveAxis(state, dx * speed * dt, 0);
  moveAxis(state, 0, dy * speed * dt);
  p.vx = dt > 0 ? (p.x - beforeX) / dt : 0;
  p.vy = dt > 0 ? (p.y - beforeY) / dt : 0;
  if (p.moving && Math.abs(p.vx) + Math.abs(p.vy) < 0.25) bumpFeedback(state, dx, dy);

  countStepsAndTrail(state);
  revealFogAround(state, Math.floor(p.x), Math.floor(p.y), 4.1);
  collectPickups(state, actions);
  checkExitPortal(state, actions);
  updateToolTimers(state, dt);
  if (p.invuln > 0) p.invuln -= dt;
  if (p.bumpCooldown > 0) p.bumpCooldown -= dt;
  if (p.moving && state.animT > p.stepSoundAt) {
    p.stepSoundAt = state.animT + (p.dashing ? 0.16 : 0.27);
    playStep();
    spawnMotes(state, p.x, p.y + 0.25, 'rgba(255,214,140,0.9)', 1);
  }
}

function moveAxis(state, mx, my) {
  const p = state.player;
  if (mx === 0 && my === 0) return;
  const nx = p.x + mx;
  const ny = p.y + my;
  if (circleHitsWall(state, nx, ny)) {
    tryOpenDoorAhead(state, Math.sign(mx), Math.sign(my));
    if (circleHitsWall(state, nx, ny)) return;
  }
  p.x = nx;
  p.y = ny;
}

function circleHitsWall(state, cx, cy) {
  const x0 = Math.floor(cx - RADIUS);
  const x1 = Math.floor(cx + RADIUS);
  const y0 = Math.floor(cy - RADIUS);
  const y1 = Math.floor(cy + RADIUS);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (isPassable(state, tx, ty, false)) continue;
      const door = doorAt(state, tx, ty);
      if (door && !door.open && (state.keysHeld[door.color] || 0) > 0) continue;
      const nearX = Math.max(tx, Math.min(cx, tx + 1));
      const nearY = Math.max(ty, Math.min(cy, ty + 1));
      if ((cx - nearX) ** 2 + (cy - nearY) ** 2 < RADIUS * RADIUS) return true;
    }
  }
  return false;
}

function tryOpenDoorAhead(state, dirX, dirY) {
  const p = state.player;
  const tx = Math.floor(p.x + dirX * 0.75);
  const ty = Math.floor(p.y + dirY * 0.75);
  const door = doorAt(state, tx, ty);
  if (!door || door.open) return;
  const spec = KEY_COLORS.find((c) => c.id === door.color);
  if ((state.keysHeld[door.color] || 0) > 0) {
    state.keysHeld[door.color] -= 1;
    door.open = true;
    door.openAnim = 0.0001;
    state.checkpoint = { x: tx, y: ty };
    addScore(state, 150, tx + 0.5, ty + 0.2, `${spec.label} door open +150`);
    spawnBurst(state, tx + 0.5, ty + 0.5, spec.main, 26, 3);
    showMessage(state, `The ${spec.label} door swings open. Checkpoint set.`);
    playDoor();
    updateExitDistance(state);
  } else if (p.bumpCooldown <= 0) {
    p.bumpCooldown = 0.9;
    showMessage(state, `Locked. Find the ${spec.label} key.`, 1.8);
    playLocked();
  }
}

function bumpFeedback(state, dx, dy) {
  const p = state.player;
  if (p.bumpCooldown > 0) return;
  const aheadX = Math.floor(p.x + dx * 0.8);
  const aheadY = Math.floor(p.y + dy * 0.8);
  if (doorAt(state, aheadX, aheadY)) return; // door message already shown
  p.bumpCooldown = 0.35;
  playBump();
}

function countStepsAndTrail(state) {
  const p = state.player;
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  if (tx !== p.lastTileX || ty !== p.lastTileY) {
    p.lastTileX = tx;
    p.lastTileY = ty;
    state.steps += 1;
    state.totalSteps += 1;
    p.trail.push({ x: tx + 0.5, y: ty + 0.5, at: state.animT });
    if (p.trail.length > 90) p.trail.shift();
    updateExitDistance(state);
  }
}

function collectPickups(state, actions) {
  const p = state.player;
  for (const gem of state.gems) {
    if (gem.taken) continue;
    if (Math.hypot(gem.x + 0.5 - p.x, gem.y + 0.5 - p.y) < 0.52) {
      gem.taken = true;
      state.gemsGot += 1;
      state.totalGems += 1;
      state.gemCombo += 1;
      addScore(state, 100, gem.x + 0.5, gem.y + 0.1, '+100');
      spawnBurst(state, gem.x + 0.5, gem.y + 0.5, '#8ff7ff', 18, 2.4);
      playGem(state.gemCombo);
    }
  }
  for (const key of state.keys) {
    if (key.taken) continue;
    if (Math.hypot(key.x + 0.5 - p.x, key.y + 0.5 - p.y) < 0.55) {
      key.taken = true;
      state.keysHeld[key.color] = (state.keysHeld[key.color] || 0) + 1;
      const spec = KEY_COLORS.find((c) => c.id === key.color);
      addScore(state, 50, key.x + 0.5, key.y + 0.1, `${spec.label} key +50`);
      spawnBurst(state, key.x + 0.5, key.y + 0.5, spec.main, 22, 2.8);
      showMessage(state, `${spec.label} key found — its door is marked on your map.`);
      playKey();
      updateExitDistance(state);
    }
  }
  void actions;
}

function checkExitPortal(state, actions) {
  const p = state.player;
  if (Math.hypot(state.exit.x + 0.5 - p.x, state.exit.y + 0.5 - p.y) < 0.45) {
    actions.onReachExit();
  }
}

export function addScore(state, points, x, y, label) {
  const gained = Math.round(points * state.diff.scoreMul);
  state.score += gained;
  if (label) spawnFloater(state, x, y, label);
  return gained;
}

// ---- Tools that change the route -------------------------------------------

export function useFlare(state) {
  const tools = state.tools;
  if (tools.flareCd > 0 || state.mode !== 'playing') return;
  tools.flareCd = TOOLS.flare.cooldown;
  tools.flareFx = 1;
  const px = Math.floor(state.player.x);
  const py = Math.floor(state.player.y);
  revealFogAround(state, px, py, 9.5);
  let stunned = 0;
  for (const s of state.sentries) {
    if (Math.hypot(s.x - state.player.x, s.y - state.player.y) < 7) {
      s.stun = Math.max(s.stun, 2.6);
      stunned += 1;
    }
  }
  spawnBurst(state, state.player.x, state.player.y, '#ffd166', 42, 5.5);
  showMessage(state, stunned ? `Lantern flare! Map revealed, ${stunned} wraith(s) stunned.` : 'Lantern flare! The map fills in around you.');
  playFlare();
}

export function useFreezeBell(state) {
  const tools = state.tools;
  if (tools.freezeCd > 0 || state.mode !== 'playing') return;
  tools.freezeCd = TOOLS.freeze.cooldown;
  tools.freezeFx = 4;
  for (const s of state.sentries) s.stun = Math.max(s.stun, 4);
  spawnBurst(state, state.player.x, state.player.y, '#bfe9ff', 36, 4.5);
  showMessage(state, 'The frost bell tolls — every wraith freezes for 4 seconds.');
  playFreezeBell();
}

export function dropBreadcrumbMark(state) {
  if (state.mode !== 'playing') return;
  const tx = Math.floor(state.player.x);
  const ty = Math.floor(state.player.y);
  const existing = state.tools.marks.findIndex((m) => m.x === tx && m.y === ty);
  if (existing >= 0) {
    state.tools.marks.splice(existing, 1);
    showMessage(state, 'Breadcrumb mark lifted.', 1.4);
    return;
  }
  state.tools.marks.push({ x: tx, y: ty });
  if (state.tools.marks.length > 24) state.tools.marks.shift();
  spawnBurst(state, tx + 0.5, ty + 0.5, '#7bf1d3', 8, 1.4);
  showMessage(state, 'Glowing mark dropped — dead ends fear you now.', 1.6);
}

function updateToolTimers(state, dt) {
  const tools = state.tools;
  tools.flareCd = Math.max(0, tools.flareCd - dt);
  tools.freezeCd = Math.max(0, tools.freezeCd - dt);
  tools.flareFx = Math.max(0, tools.flareFx - dt * 0.8);
  tools.freezeFx = Math.max(0, tools.freezeFx - dt);
  for (const door of state.doors) {
    if (door.open && door.openAnim > 0 && door.openAnim < 1) {
      door.openAnim = Math.min(1, door.openAnim + dt * 1.8);
    }
  }
}
