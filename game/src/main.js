// main.js — boots LUMENFALL, runs the frame loop, and owns the state machine:
// menu → playing → depth clear → … → victory / game over, with pause,
// restart, difficulty choice, best-run storage and screenshot shot modes.

import { DEPTHS, ECLIPSE, FINAL_DEPTH, VIEW } from './config.js';
import {
  ensureAudio, playClick, playDepthClear, playEclipseEnd, playEclipseWarn, playGameOver,
  playMedal, playVictory, setMuted, updateAmbience,
} from './audio.js';
import { drawHud } from './hud.js';
import { attachInput, clickNeighbourTile } from './input.js';
import { spawnBurst, spawnMotes, updateParticles } from './particles.js';
import { dropBreadcrumbMark, updatePlayer, useFlare, useFreezeBell } from './player.js';
import { drawWorld } from './render.js';
import {
  drawDepthClearScreen, drawGameOverScreen, drawMenuScreen, drawPauseScreen, drawVictoryScreen,
} from './screens.js';
import { updateSentries } from './sentries.js';
import { applyShotMode } from './shots.js';
import {
  buildDepth, createRunState, followCamera, showMessage, snapCameraToPlayer, unlockMedal,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = params.get('seed') || String(Math.floor(Date.now() / 86400000));
const state = createRunState(seed, params.get('difficulty') || 'standard');
state.bestRuns = loadBestRuns();
buildDepth(state, 1);
state.mode = 'menu';

const actions = {
  prepareRun(difficultyKey) {
    const fresh = createRunState(state.seed, difficultyKey || state.difficultyKey);
    Object.assign(state, fresh, { bestRuns: state.bestRuns, muted: state.muted, shotFrozen: state.shotFrozen });
  },
  onReachExit() {
    if (state.mode !== 'playing') return;
    completeDepth();
  },
  onGameOver() {
    state.mode = 'gameover';
    saveBestRun();
    playGameOver();
  },
  onCaught() {
    snapCameraToPlayer(state);
  },
  onKeyAction(action) {
    ensureAudio();
    if (action === 'mute') {
      state.muted = !state.muted;
      setMuted(state.muted);
      showMessage(state, state.muted ? 'Sound off.' : 'Sound on.', 1.4);
      return;
    }
    if (state.mode === 'playing') {
      if (action === 'flare') useFlare(state);
      else if (action === 'freeze') useFreezeBell(state);
      else if (action === 'mark') dropBreadcrumbMark(state);
      else if (action === 'pause') state.mode = 'paused';
      else if (action === 'restart') restartDepth();
    } else if (state.mode === 'paused') {
      if (action === 'pause' || action === 'confirm') state.mode = 'playing';
      else if (action === 'restart') restartDepth();
    } else if (action === 'confirm') {
      if (state.mode === 'menu') startRun();
      else if (state.mode === 'clear') descendToNextDepth();
      else if (state.mode === 'victory' || state.mode === 'gameover') startRun();
    }
  },
  onCanvasClick(x, y) {
    ensureAudio();
    for (const button of state.buttons) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        handleButton(button.id);
        return;
      }
    }
    if (state.mode === 'playing') clickNeighbourTile(state, { x, y });
  },
};

function handleButton(id) {
  playClick();
  if (id.startsWith('difficulty:')) {
    const key = id.slice('difficulty:'.length);
    actions.prepareRun(key);
    buildDepth(state, 1);
    state.mode = 'menu';
  } else if (id === 'start' || id === 'again') {
    if (id === 'again' && !state.shotFrozen) state.seed = String(Math.floor(Math.random() * 89999) + 10000);
    startRun();
  } else if (id === 'resume') {
    state.mode = 'playing';
  } else if (id === 'restart') {
    restartDepth();
  } else if (id === 'next') {
    descendToNextDepth();
  } else if (id === 'menu') {
    actions.prepareRun(state.difficultyKey);
    buildDepth(state, 1);
    state.mode = 'menu';
  }
}

function startRun() {
  actions.prepareRun(state.difficultyKey);
  beginDepth(1);
  showMessage(state, 'Find the key, open its door, reach the EXIT portal.', 4);
}

function beginDepth(depth) {
  buildDepth(state, depth);
  state.mode = 'playing';
  state.depthBannerUntil = state.animT + 3.2;
  state.tutorialUntil = state.animT + (depth === 1 ? 14 : 5);
  state.scoreAtDepthStart = state.score;
  state.heartsAtDepthStart = state.hearts;
  snapCameraToPlayer(state);
}

function restartDepth() {
  state.score = state.scoreAtDepthStart ?? state.score;
  state.hearts = state.heartsAtDepthStart ?? state.maxHearts;
  beginDepth(state.depth);
  showMessage(state, `Depth ${state.depth} again — the maze remembers, so do you.`, 2.6);
}

function descendToNextDepth() {
  const next = Math.min(FINAL_DEPTH, state.depth + 1);
  state.hearts = Math.min(state.maxHearts, state.hearts + 1);
  beginDepth(next);
  showMessage(state, `Depth ${next}: ${DEPTHS[next - 1].name}. +1 heart.`, 3.4);
}

function completeDepth() {
  const timeBonus = Math.max(0, Math.round((state.par - state.time) * 12 * state.diff.scoreMul));
  const gemBonus = state.gemsGot === state.gemsTotal
    ? Math.round(400 * state.diff.scoreMul) : 0;
  state.score += timeBonus + gemBonus;
  if (state.catches === state.catchesAtDepthStart && unlockMedal(state, 'untouchable')) playMedal();
  spawnBurst(state, state.exit.x + 0.5, state.exit.y + 0.5, '#a7f3c9', 60, 5);
  spawnBurst(state, state.exit.x + 0.5, state.exit.y + 0.5, '#ffd166', 40, 3.6);
  state.clearStats = {
    depth: state.depth,
    time: state.time,
    par: state.par,
    steps: state.steps,
    gemsGot: state.gemsGot,
    gemsTotal: state.gemsTotal,
    bonus: timeBonus + gemBonus,
    nextName: state.depth < FINAL_DEPTH ? DEPTHS[state.depth].name : null,
    stars: rateRun(),
    medals: [...state.medals],
    comboBest: state.combo.best,
    warpsUsed: state.warpsUsed,
    eclipsesSurvived: state.eclipse.survived,
  };
  if (state.depth >= FINAL_DEPTH) {
    state.mode = 'victory';
    state.explored.fill(1);
    state.seenExit = true;
    saveBestRun();
    playVictory();
  } else {
    state.mode = 'clear';
    playDepthClear();
  }
}

function rateRun() {
  let stars = 1;
  if (state.catches <= 2 && state.hearts >= 2) stars += 1;
  if (state.catches === 0 && state.totalGems >= 45) stars += 1;
  return Math.min(3, stars);
}

function loadBestRuns() {
  try {
    const raw = window.localStorage.getItem('lumenfall-best-runs');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function saveBestRun() {
  if (state.shotFrozen) return;
  const entry = {
    score: Math.round(state.score),
    time: Math.round(state.runTime),
    depth: state.depth,
    difficulty: state.diff.label,
    seed: state.seed,
  };
  state.bestRuns = [...state.bestRuns, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  try {
    window.localStorage.setItem('lumenfall-best-runs', JSON.stringify(state.bestRuns));
  } catch (err) {
    // Storage may be unavailable; the run still counts on screen.
  }
}

// The Lantern Eclipse: every so often the archive's lamps gutter out.
// A warning toll, then nine seconds of near-dark where wraiths hunt faster
// and keener — but star-gems pay double for keepers brave enough to gather.
function updateEclipse(dt) {
  const e = state.eclipse;
  e.timer -= dt;
  if (e.timer > 0) return;
  if (e.phase === 'calm') {
    e.phase = 'warn';
    e.timer = ECLIPSE.warnFor;
    showMessage(state, '☾ The lamps gutter… a Lantern Eclipse is coming!', 3.2);
    playEclipseWarn();
  } else if (e.phase === 'warn') {
    e.phase = 'eclipse';
    e.timer = ECLIPSE.lastsFor;
    state.shake = Math.max(state.shake, 0.45);
    showMessage(state, '☾ LANTERN ECLIPSE — wraiths hunt faster, gems pay DOUBLE!', 3.4);
    playEclipseWarn();
  } else {
    e.phase = 'calm';
    e.timer = ECLIPSE.every;
    e.survived += 1;
    showMessage(state, '☀ The lamps relight. You outlasted the eclipse.', 2.8);
    playEclipseEnd();
    if (unlockMedal(state, 'eclipse')) playMedal();
  }
}

function update(dt) {
  state.animT += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
  updateParticles(state, dt);
  if (state.mode !== 'playing' || state.shotFrozen) return;
  state.time += dt;
  state.runTime += dt;
  updateEclipse(dt);
  updatePlayer(state, dt, actions);
  if (state.mode === 'playing') updateSentries(state, dt, actions);
  followCamera(state, dt);
  updateAmbience(dt, true);
  // Portal motes drift upward; gems twinkle now and then.
  if (Math.random() < dt * 7) spawnMotes(state, state.exit.x + 0.5, state.exit.y + 0.5, 'rgba(167,243,201,0.95)', 1);
  if (state.tools.freezeFx > 0 && Math.random() < dt * 10) {
    spawnMotes(state, state.player.x, state.player.y, 'rgba(191,233,255,0.9)', 2);
  }
}

function draw() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (state.mode === 'menu') {
    drawMenuScreen(ctx, state);
    return;
  }
  state.buttons = [];
  drawWorld(ctx, state);
  drawHud(ctx, state);
  if (state.mode === 'paused') drawPauseScreen(ctx, state);
  else if (state.mode === 'clear') drawDepthClearScreen(ctx, state);
  else if (state.mode === 'victory') drawVictoryScreen(ctx, state);
  else if (state.mode === 'gameover') drawGameOverScreen(ctx, state);
}

attachInput(canvas, state, actions);
if (params.get('shot')) applyShotMode(state, params.get('shot'), actions);

// Exposed for local play-testing and screenshot checks.
window.__lumenfall = { state, actions, startRun };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
