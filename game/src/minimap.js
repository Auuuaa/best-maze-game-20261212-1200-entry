// minimap.js — the archive map that fills as you explore. Explored corridors
// glow parchment-bright, unexplored wings stay ink-dark, and the keeper, keys,
// doors, gems and (once sighted) the EXIT portal are plotted live.

import { KEY_COLORS } from './config.js';
import { FLOOR } from './maze-generator.js';
import { roundRectPath } from './render.js';
import { exploredShare } from './world.js';

export function drawMinimap(ctx, state, x, y, w) {
  const cell = w / state.width;
  const h = cell * state.height;
  ctx.save();
  // Title row: say plainly what the map does.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAP — fills as you explore', x, y + 9);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '600 14px Georgia, serif';
  ctx.fillText(`${Math.round(exploredShare(state) * 100)}% charted`, x + w, y + 9);

  const top = y + 22;
  roundRectPath(ctx, x - 4, top - 4, w + 8, h + 8, 10);
  ctx.fillStyle = '#081426';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,220,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  for (let ty = 0; ty < state.height; ty++) {
    for (let tx = 0; tx < state.width; tx++) {
      const explored = state.explored[ty * state.width + tx];
      const isFloor = state.grid[ty * state.width + tx] === FLOOR;
      if (!explored) {
        ctx.fillStyle = '#0d1b30';
      } else if (isFloor) {
        ctx.fillStyle = '#e8d9ae';
      } else {
        ctx.fillStyle = state.palette.wallTop;
      }
      ctx.fillRect(x + tx * cell, top + ty * cell, cell + 0.6, cell + 0.6);
    }
  }

  const plot = (tx, ty) => ({ x: x + (tx + 0.5) * cell, y: top + (ty + 0.5) * cell });

  for (const gem of state.gems) {
    if (gem.taken || !state.explored[gem.y * state.width + gem.x]) continue;
    const p = plot(gem.x, gem.y);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.8, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const mark of state.tools.marks) {
    const p = plot(mark.x, mark.y);
    ctx.strokeStyle = '#7bf1d3';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2.6, cell * 0.45), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const door of state.doors) {
    if (door.open) continue;
    const spec = KEY_COLORS.find((c) => c.id === door.color);
    const p = plot(door.x, door.y);
    ctx.fillStyle = spec.main;
    const s = Math.max(5, cell * 1.15);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  }
  for (const key of state.keys) {
    if (key.taken) continue;
    const spec = KEY_COLORS.find((c) => c.id === key.color);
    const p = plot(key.x, key.y);
    ctx.fillStyle = spec.main;
    ctx.shadowColor = spec.main;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, cell * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (state.seenExit) {
    const p = plot(state.exit.x, state.exit.y);
    const pulse = 1 + Math.sin(state.animT * 4) * 0.25;
    ctx.fillStyle = '#34d399';
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(4.5, cell * 0.8) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#d1fae5';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', p.x, p.y - Math.max(8, cell * 1.2));
  }
  for (const gate of state.warpGates || []) {
    if (!state.explored[gate.y * state.width + gate.x]) continue;
    const p = plot(gate.x, gate.y);
    ctx.strokeStyle = gate.hue === 'cyan' ? '#22d3ee' : '#c084fc';
    ctx.lineWidth = 2;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3.4, cell * 0.55), 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of state.sentries) {
    const tx = Math.floor(s.x);
    const ty = Math.floor(s.y);
    if (!state.explored[ty * state.width + tx]) continue;
    const p = plot(s.x - 0.5, s.y - 0.5);
    ctx.fillStyle = s.boss ? '#f59e0b' : s.mode === 'chase' ? '#ff3355' : '#c084fc';
    if (s.boss) {
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2.6, cell * (s.boss ? 0.75 : 0.42)), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // The keeper: a warm lantern dot with a white heart.
  const pp = plot(state.player.x - 0.5, state.player.y - 0.5);
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, Math.max(4, cell * 0.72), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, Math.max(1.8, cell * 0.32), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, Math.max(4, cell * 0.72), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  return 22 + h + 8;
}
