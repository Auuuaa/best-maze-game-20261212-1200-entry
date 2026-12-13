// sentries.js — the Wraith Sentries. They patrol waypoints through the
// hedge-walls, switch to a BFS chase when the lantern glow comes close, and
// catching the keeper costs a heart, fifteen seconds and the walk back from
// the last checkpoint. A wrong turn should cost something; this is the bill.

import { playAlarm, playBossAlarm, playCatch } from './audio.js';
import { findPathBfs } from './pathfinding.js';
import { spawnBurst, spawnFloater } from './particles.js';
import { eclipseActive, isPassable, showMessage } from './world.js';

const PATROL_SPEED = 2.35;
const CHASE_SPEED = 3.45;
const SENSE_TILES = 8;

export function updateSentries(state, dt, actions) {
  for (const s of state.sentries) {
    if (s.alarmCooldown > 0) s.alarmCooldown -= dt;
    if (s.stun > 0) {
      s.stun -= dt;
      continue;
    }
    const distToPlayer = Math.hypot(s.x - state.player.x, s.y - state.player.y);
    // The Archivist smells lantern-light from farther off, and every wraith
    // hunts keener while a Lantern Eclipse swallows the light.
    const sense = (s.boss ? SENSE_TILES + 3.5 : SENSE_TILES) + (eclipseActive(state) ? 2.5 : 0);
    const chasing = distToPlayer < sense && state.player.invuln <= 0;
    if (chasing && s.mode !== 'chase' && s.alarmCooldown <= 0) {
      s.alarmCooldown = 3.5;
      if (s.boss) {
        showMessage(state, 'THE ARCHIVIST has your scent — flare it, freeze it, or RUN!', 2.6);
        playBossAlarm();
      } else {
        showMessage(state, 'A Wraith Sentry has your scent — run, dash, or ring the bell!', 2.2);
        playAlarm();
      }
    }
    s.mode = chasing ? 'chase' : 'patrol';
    s.repathIn -= dt;
    if (s.repathIn <= 0 || s.path.length === 0) {
      s.repathIn = chasing ? 0.35 : 1.4;
      planSentryPath(state, s, chasing);
    }
    followSentryPath(state, s, dt, chasing);
    if (distToPlayer < (s.boss ? 0.66 : 0.52) && state.player.invuln <= 0) {
      catchPlayer(state, s, actions);
    }
  }
}

function planSentryPath(state, s, chasing) {
  const sx = Math.floor(s.x);
  const sy = Math.floor(s.y);
  const passable = (x, y) => isPassable(state, x, y, false);
  let goal;
  if (chasing) {
    goal = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  } else {
    goal = choosePatrolWaypoint(state, s);
  }
  const path = findPathBfs(state.width, state.height, sx, sy, goal.x, goal.y, passable);
  s.path = path ? path.slice(1) : [];
}

function choosePatrolWaypoint(state, s) {
  // Wander the neighbourhood of home so each wing of the maze has an owner.
  for (let tries = 0; tries < 14; tries++) {
    const x = s.homeX + Math.round((Math.random() - 0.5) * 22);
    const y = s.homeY + Math.round((Math.random() - 0.5) * 16);
    if (isPassable(state, x, y, false)) return { x, y };
  }
  return { x: s.homeX, y: s.homeY };
}

function followSentryPath(state, s, dt, chasing) {
  if (!s.path.length) return;
  const target = s.path[0];
  const tx = target.x + 0.5;
  const ty = target.y + 0.5;
  const dx = tx - s.x;
  const dy = ty - s.y;
  const dist = Math.hypot(dx, dy);
  const speed = (chasing ? CHASE_SPEED : PATROL_SPEED) * state.diff.sentrySpeed
    * (s.boss ? 1.18 : 1) * (eclipseActive(state) ? 1.22 : 1);
  if (dist < 0.08) {
    s.path.shift();
    return;
  }
  const step = Math.min(dist, speed * dt);
  s.x += (dx / dist) * step;
  s.y += (dy / dist) * step;
  if (dx !== 0) s.face = Math.sign(dx);
}

function catchPlayer(state, s, actions) {
  state.hearts -= 1;
  state.catches += 1;
  state.time += 15;
  state.runTime += 15;
  state.score = Math.max(0, state.score - Math.round(200 * state.diff.scoreMul));
  state.shake = 1;
  state.gemCombo = 0;
  state.combo.count = 0;
  state.combo.timer = 0;
  spawnBurst(state, state.player.x, state.player.y, '#ef476f', 34, 4);
  spawnFloater(state, state.player.x, state.player.y - 0.6, 'CAUGHT! −1 heart, +15s', '#ff8fab');
  playCatch();
  if (state.hearts <= 0) {
    actions.onGameOver();
    return;
  }
  // Back to the last opened door (or the entrance), briefly untouchable.
  state.player.x = state.checkpoint.x + 0.5;
  state.player.y = state.checkpoint.y + 0.5;
  state.player.invuln = 2.5;
  state.player.trail = [];
  s.x = s.homeX + 0.5;
  s.y = s.homeY + 0.5;
  s.path = [];
  s.stun = 1.2;
  showMessage(state, `Caught! Back to the checkpoint. ${state.hearts} heart(s) left.`, 3);
  actions.onCaught();
}
