// input.js — keyboard and mouse, both first-class: WASD/arrows walk, Shift
// dashes, F/Q/E fire the tools, P pauses, R restarts, M mutes; the mouse
// clicks menu buttons and neighbouring tiles to walk onto them.

import { VIEW } from './config.js';

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(canvas, state, actions) {
  window.addEventListener('keydown', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) {
      state.input[move] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') {
      state.input.dash = true;
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    if (event.repeat) return;
    const action = {
      KeyF: 'flare',
      KeyQ: 'freeze',
      KeyE: 'mark',
      KeyP: 'pause',
      Escape: 'pause',
      KeyR: 'restart',
      KeyM: 'mute',
      Enter: 'confirm',
    }[event.code];
    if (action) actions.onKeyAction(action);
  });

  window.addEventListener('keyup', (event) => {
    const move = MOVE_KEYS[event.code];
    if (move) state.input[move] = false;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') {
      state.input.dash = false;
    }
  });

  window.addEventListener('blur', () => {
    state.input = { up: false, down: false, left: false, right: false, dash: false };
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = toLogicalPoint(canvas, event);
    state.hoverPoint = point;
    state.hoverTile = pointToNeighbourTile(state, point);
  });

  canvas.addEventListener('mouseleave', () => {
    state.hoverPoint = null;
    state.hoverTile = null;
  });

  canvas.addEventListener('click', (event) => {
    const point = toLogicalPoint(canvas, event);
    actions.onCanvasClick(point.x, point.y);
  });
}

export function toLogicalPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

// The tile under the cursor, if it neighbours the keeper (click-to-walk).
export function pointToNeighbourTile(state, point) {
  if (state.mode !== 'playing') return null;
  if (point.x < VIEW.mazeX || point.x > VIEW.mazeX + VIEW.mazeW
    || point.y < VIEW.mazeY || point.y > VIEW.mazeY + VIEW.mazeH) return null;
  const tx = Math.floor(state.cam.x + (point.x - VIEW.mazeX) / VIEW.tile);
  const ty = Math.floor(state.cam.y + (point.y - VIEW.mazeY) / VIEW.tile);
  const px = Math.floor(state.player.x);
  const py = Math.floor(state.player.y);
  if (Math.abs(tx - px) + Math.abs(ty - py) === 1) return { x: tx, y: ty };
  return null;
}

export function clickNeighbourTile(state, point) {
  const tile = pointToNeighbourTile(state, point);
  if (tile) state.clickTarget = tile;
  return Boolean(tile);
}
