// render.js — draws the Moss Archive itself: hedge-walls with moss and rune
// stones, parchment corridors, fog that lifts around the lantern, the keeper
// and their trail, keys, doors, star-gems, Wraith Sentries and the glowing
// EXIT portal with its beacon. Everything is canvas shapes; no images.

import { KEY_COLORS, VIEW, clamp } from './config.js';
import { FLOOR } from './maze-generator.js';
import { drawParticles } from './particles.js';
import { tileHash } from './rng.js';
import { doorAt, eclipseActive } from './world.js';

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawPanel(ctx, x, y, w, h, fill = 'rgba(10,22,38,0.88)', stroke = 'rgba(140,200,220,0.35)') {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function tileToPx(state, x, y) {
  return {
    x: VIEW.mazeX + (x - state.cam.x) * VIEW.tile,
    y: VIEW.mazeY + (y - state.cam.y) * VIEW.tile,
  };
}

export function drawWorld(ctx, state) {
  const pal = state.palette;
  ctx.save();
  roundRectPath(ctx, VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH, 16);
  ctx.clip();
  ctx.fillStyle = pal.fog;
  ctx.fillRect(VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH);

  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 8 * state.shake : 0;
  ctx.translate(shakeX, shakeY);

  drawTiles(ctx, state);
  drawTrailAndMarks(ctx, state);
  drawWarpGates(ctx, state);
  drawPickupsAndDoors(ctx, state);
  drawExitPortal(ctx, state);
  for (const s of state.sentries) drawSentry(ctx, state, s);
  drawPlayer(ctx, state);
  drawParticles(ctx, state, (x, y) => tileToPx(state, x, y));
  drawFogAndLanternGlow(ctx, state);
  drawHoverTile(ctx, state);
  ctx.restore();

  // Frame + exit beacon arrow pinned to the maze edge.
  ctx.save();
  roundRectPath(ctx, VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH, 16);
  ctx.strokeStyle = 'rgba(150,215,225,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  drawExitBeacon(ctx, state);
  drawToast(ctx, state);
  drawMedalToast(ctx, state);
  drawDepthBanner(ctx, state);
}

// Objective banner as each depth begins: where you are, what guards it.
function drawDepthBanner(ctx, state) {
  if (state.mode !== 'playing' || state.animT > state.depthBannerUntil) return;
  const left = state.depthBannerUntil - state.animT;
  const alpha = Math.min(1, left / 0.6, (3.2 - left) / 0.35 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const cx = VIEW.mazeX + VIEW.mazeW / 2;
  const cy = VIEW.mazeY + 128;
  roundRectPath(ctx, cx - 330, cy - 58, 660, 116, 18);
  ctx.fillStyle = 'rgba(6,18,32,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`— DEPTH ${state.depth} OF 5 —`, cx, cy - 32);
  ctx.fillStyle = '#fff3cf';
  ctx.shadowColor = 'rgba(255,190,80,0.6)';
  ctx.shadowBlur = 16;
  ctx.font = '700 36px Georgia, serif';
  ctx.fillText(state.depthName, cx, cy + 2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#bfe3ee';
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillText(state.depth >= 5
    ? 'THE ARCHIVIST guards the EXIT. Warp gates fold the maze — use them.'
    : 'Find the key · chain the gems · warp gates fold the maze · beware the eclipse', cx, cy + 36);
  ctx.restore();
}

function drawMedalToast(ctx, state) {
  const toast = state.medalToast;
  if (!toast || state.animT > toast.until) return;
  ctx.save();
  const x = VIEW.mazeX + 18;
  const y = VIEW.mazeY + VIEW.mazeH - 74;
  roundRectPath(ctx, x, y, 318, 56, 13);
  ctx.fillStyle = 'rgba(52,36,4,0.94)';
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 12;
  ctx.font = '700 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(toast.icon, x + 34, y + 29);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText('MEDAL EARNED  +250', x + 64, y + 17);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText(toast.label, x + 64, y + 40);
  ctx.restore();
}

function visibleTileRange(state) {
  return {
    x0: Math.max(0, Math.floor(state.cam.x) - 1),
    y0: Math.max(0, Math.floor(state.cam.y) - 1),
    x1: Math.min(state.width - 1, Math.ceil(state.cam.x + VIEW.mazeW / VIEW.tile) + 1),
    y1: Math.min(state.height - 1, Math.ceil(state.cam.y + VIEW.mazeH / VIEW.tile) + 1),
  };
}

function drawTiles(ctx, state) {
  const pal = state.palette;
  const T = VIEW.tile;
  const range = visibleTileRange(state);
  for (let ty = range.y0; ty <= range.y1; ty++) {
    for (let tx = range.x0; tx <= range.x1; tx++) {
      const pos = tileToPx(state, tx, ty);
      const isFloor = state.grid[ty * state.width + tx] === FLOOR;
      if (isFloor) drawFloorTile(ctx, state, tx, ty, pos, T);
      else drawWallTile(ctx, state, tx, ty, pos, T);
    }
  }
  void pal;
}

function drawFloorTile(ctx, state, tx, ty, pos, T) {
  const pal = state.palette;
  ctx.fillStyle = (tx + ty) % 2 === 0 ? pal.floor : pal.floorAlt;
  ctx.fillRect(pos.x, pos.y, T + 1, T + 1);
  const h = tileHash(tx, ty, state.depth);
  if (h < 0.16) {
    // Fallen leaves / parchment scraps on the corridor floor.
    ctx.save();
    ctx.translate(pos.x + T * (0.25 + h * 3), pos.y + T * (0.3 + h * 2.4));
    ctx.rotate(h * 9);
    ctx.fillStyle = 'rgba(112,138,74,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (h > 0.93) {
    // A faint rune circle worn into the stone.
    ctx.save();
    ctx.strokeStyle = 'rgba(90,110,140,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(pos.x + T / 2, pos.y + T / 2, T * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pos.x + T / 2, pos.y + T / 2, T * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(90,70,40,0.10)';
  ctx.fillRect(pos.x, pos.y + T - 2, T + 1, 2);
  // Stone grout lines so corridors read as paved archive floor.
  ctx.strokeStyle = 'rgba(120,95,55,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pos.x + 0.5, pos.y + 0.5, T - 1, T - 1);
  if (h >= 0.46 && h < 0.56) {
    // A worn crimson reading rug underfoot.
    ctx.fillStyle = 'rgba(153,27,27,0.34)';
    ctx.fillRect(pos.x + 3, pos.y + 5, T - 6, T - 10);
    ctx.strokeStyle = 'rgba(255,209,102,0.65)';
    ctx.strokeRect(pos.x + 6, pos.y + 8, T - 12, T - 16);
  }
}

function drawWallTile(ctx, state, tx, ty, pos, T) {
  const pal = state.palette;
  ctx.fillStyle = pal.wall;
  ctx.fillRect(pos.x, pos.y, T + 1, T + 1);
  const floorBelow = ty + 1 < state.height && state.grid[(ty + 1) * state.width + tx] === FLOOR;
  const floorAbove = ty > 0 && state.grid[(ty - 1) * state.width + tx] === FLOOR;
  // Hedge top catches the lantern light; the face above a corridor is darkest.
  ctx.fillStyle = pal.wallTop;
  ctx.fillRect(pos.x, pos.y, T + 1, floorAbove ? 7 : 12);
  if (floorBelow) {
    ctx.fillStyle = pal.wallEdge;
    ctx.fillRect(pos.x, pos.y + T - 9, T + 1, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(pos.x, pos.y + T - 2, T + 1, 2);
  }
  // Moss tufts and occasional glowing spores, stable per tile.
  const h = tileHash(tx, ty, 31 + state.depth);
  ctx.fillStyle = 'rgba(120,220,160,0.34)';
  for (let i = 0; i < 2; i++) {
    const mx = pos.x + 6 + tileHash(tx, ty, i * 7 + 1) * (T - 12);
    const my = pos.y + 5 + tileHash(tx, ty, i * 13 + 2) * (T - 14);
    ctx.beginPath();
    ctx.arc(mx, my, 1.7 + h * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (h > 0.9) {
    ctx.save();
    ctx.fillStyle = pal.glow;
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(pos.x + T * 0.5, pos.y + T * 0.42, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (h >= 0.07 && h < 0.3) {
    // Book spines shelved inside the hedge — this is a library, after all.
    const spineCols = ['#b45309', '#0f766e', '#9d2449', '#1d4ed8', '#7c2d12'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = spineCols[Math.floor(tileHash(tx, ty, 50 + i) * spineCols.length)];
      const bw = 4.6 + tileHash(tx, ty, 60 + i) * 2.4;
      ctx.fillRect(pos.x + 4 + i * 8, pos.y + 9 + tileHash(tx, ty, 70 + i) * 3, bw, T - 18);
      ctx.fillStyle = 'rgba(255,233,168,0.85)';
      ctx.fillRect(pos.x + 4 + i * 8, pos.y + 13, bw, 1.8);
    }
  } else if (h >= 0.3 && h < 0.46) {
    // Night-blooming flowers dotted through the hedge tops.
    const petal = ['#fda4af', '#fde68a', '#c4b5fd'][Math.floor(h * 23) % 3];
    for (let i = 0; i < 3; i++) {
      const fx = pos.x + 7 + tileHash(tx, ty, 80 + i) * (T - 14);
      const fy = pos.y + 7 + tileHash(tx, ty, 90 + i) * (T - 16);
      ctx.fillStyle = petal;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + h * 7;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (h < 0.07) {
    // A carved rune stone set into the hedge.
    ctx.save();
    ctx.fillStyle = 'rgba(210,225,235,0.75)';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', pos.x + T / 2, pos.y + T * 0.66);
    ctx.restore();
  }
}

function drawTrailAndMarks(ctx, state) {
  const p = state.player;
  ctx.save();
  for (let i = 0; i < p.trail.length; i++) {
    const t = p.trail[i];
    const age = state.animT - t.at;
    if (age > 14) continue;
    const pos = tileToPx(state, t.x, t.y);
    ctx.globalAlpha = Math.max(0.08, 0.5 * (1 - age / 14)) * (0.4 + 0.6 * (i / Math.max(1, p.trail.length)));
    ctx.fillStyle = '#ffd98a';
    ctx.shadowColor = '#ffd98a';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const mark of state.tools.marks) {
    const pos = tileToPx(state, mark.x + 0.5, mark.y + 0.5);
    const pulse = 1 + Math.sin(state.animT * 4 + mark.x) * 0.14;
    ctx.strokeStyle = '#7bf1d3';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#7bf1d3';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 9 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d9fff2';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Warp gates: twin swirling portals, cyan and violet, labelled WARP so the
// shortcut reads at a glance. Rings spin opposite ways on each twin.
function drawWarpGates(ctx, state) {
  for (const gate of state.warpGates || []) {
    const pos = tileToPx(state, gate.x + 0.5, gate.y + 0.5);
    const cyan = gate.hue === 'cyan';
    const main = cyan ? '#22d3ee' : '#c084fc';
    const deep = cyan ? '#0e7490' : '#7e22ce';
    const spin = state.animT * (cyan ? 2.6 : -2.6) + gate.phase;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    const pool = ctx.createRadialGradient(0, 4, 2, 0, 4, 46);
    pool.addColorStop(0, cyan ? 'rgba(34,211,238,0.5)' : 'rgba(192,132,252,0.5)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 4, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = main;
    ctx.shadowBlur = 20;
    const heart = ctx.createRadialGradient(0, -2, 1, 0, -2, 24);
    heart.addColorStop(0, '#ffffff');
    heart.addColorStop(0.4, main);
    heart.addColorStop(1, deep);
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.ellipse(0, -2, 13.5, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -2, 5 + i * 4.2, 8 + i * 5.4, 0, spin + i * 2.1, spin + i * 2.1 + 2.4);
      ctx.stroke();
    }
    // Orbiting sparks.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const a = spin * 1.4 + i * (Math.PI / 2);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 18, -2 + Math.sin(a) * 24, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    roundRectPath(ctx, pos.x - 30, pos.y - 52, 60, 22, 7);
    ctx.fillStyle = cyan ? '#083344' : '#3b0764';
    ctx.fill();
    ctx.strokeStyle = main;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◎ WARP', pos.x, pos.y - 40);
    ctx.restore();
  }
}

function drawPickupsAndDoors(ctx, state) {
  for (const gem of state.gems) if (!gem.taken) drawStarGem(ctx, state, gem);
  for (const key of state.keys) if (!key.taken) drawKey(ctx, state, key);
  for (const door of state.doors) drawDoor(ctx, state, door);
}

function drawStarGem(ctx, state, gem) {
  const pos = tileToPx(state, gem.x + 0.5, gem.y + 0.5);
  const bob = Math.sin(state.animT * 3 + gem.phase) * 3;
  ctx.save();
  ctx.translate(pos.x, pos.y + bob);
  ctx.shadowColor = '#67e8f9';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#a5f3fc';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0891b2';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 2);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2, -4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, state, key) {
  const spec = KEY_COLORS.find((c) => c.id === key.color);
  const pos = tileToPx(state, key.x + 0.5, key.y + 0.5);
  const bob = Math.sin(state.animT * 3.4 + key.x * 1.7) * 3;
  ctx.save();
  ctx.translate(pos.x, pos.y + bob);
  ctx.rotate(-0.5 + Math.sin(state.animT * 2 + key.y) * 0.08);
  ctx.shadowColor = spec.main;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = spec.main;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(-7, 0, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(14, 0);
  ctx.moveTo(9, 0);
  ctx.lineTo(9, 6);
  ctx.moveTo(14, 0);
  ctx.lineTo(14, 7);
  ctx.stroke();
  ctx.fillStyle = spec.light;
  ctx.beginPath();
  ctx.arc(-9, -3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDoor(ctx, state, door) {
  const spec = KEY_COLORS.find((c) => c.id === door.color);
  const pos = tileToPx(state, door.x, door.y);
  const T = VIEW.tile;
  const open = door.open ? door.openAnim : 0;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // Stone frame.
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, T, T);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, T, 6);
  // Coloured bars slide apart as the door opens.
  const slide = open * T * 0.46;
  ctx.fillStyle = spec.dark;
  ctx.fillRect(3 - slide, 4, T / 2 - 3, T - 4);
  ctx.fillRect(T / 2 + slide, 4, T / 2 - 3, T - 4);
  ctx.fillStyle = spec.main;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(6 + i * 5 - slide, 6, 3, T - 8);
    ctx.fillRect(T - 9 - i * 5 + slide, 6, 3, T - 8);
  }
  ctx.fillRect(2 - slide, T * 0.42, T / 2 - 2, 5);
  ctx.fillRect(T / 2 + slide, T * 0.42, T / 2 - 2, 5);
  if (!door.open) {
    // Big round lock with a keyhole, readable at thumbnail size.
    ctx.shadowColor = spec.main;
    ctx.shadowBlur = 12;
    ctx.fillStyle = spec.main;
    ctx.beginPath();
    ctx.arc(T / 2, T / 2, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(T / 2, T / 2 - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(T / 2 - 1.8, T / 2 - 1, 3.6, 6.5);
  }
  ctx.restore();
}

function drawExitPortal(ctx, state) {
  const pos = tileToPx(state, state.exit.x + 0.5, state.exit.y + 0.5);
  const pulse = 1 + Math.sin(state.animT * 3.2) * 0.07;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // Light pool on the floor.
  const pool = ctx.createRadialGradient(0, 6, 2, 0, 6, 62);
  pool.addColorStop(0, 'rgba(167,243,201,0.55)');
  pool.addColorStop(1, 'rgba(167,243,201,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 6, 62, 0, Math.PI * 2);
  ctx.fill();
  // Stone arch.
  ctx.fillStyle = '#3f5a52';
  ctx.fillRect(-19, -26, 8, 44);
  ctx.fillRect(11, -26, 8, 44);
  ctx.beginPath();
  ctx.arc(0, -24, 19, Math.PI, 0);
  ctx.lineTo(19, -18);
  ctx.lineTo(-19, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5b8272';
  ctx.fillRect(-19, -26, 8, 5);
  ctx.fillRect(11, -26, 8, 5);
  // Swirling portal heart.
  ctx.scale(pulse, pulse);
  const heart = ctx.createRadialGradient(0, -4, 2, 0, -4, 26);
  heart.addColorStop(0, '#ffffff');
  heart.addColorStop(0.35, '#a7f3c9');
  heart.addColorStop(0.75, '#10b981');
  heart.addColorStop(1, 'rgba(6,95,70,0.15)');
  ctx.fillStyle = heart;
  ctx.shadowColor = '#34d399';
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.ellipse(0, -4, 13, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = state.animT * 2.2 + i * 2.1;
    ctx.beginPath();
    ctx.ellipse(0, -4, 6 + i * 3.4, 11 + i * 4.4, 0, a, a + 2.2);
    ctx.stroke();
  }
  ctx.restore();
  // EXIT plate above the arch — the way out, labelled in plain sight.
  ctx.save();
  const labelY = pos.y - 58 + Math.sin(state.animT * 3.2) * 2;
  roundRectPath(ctx, pos.x - 34, labelY - 14, 68, 26, 8);
  ctx.fillStyle = '#064e3b';
  ctx.fill();
  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#d1fae5';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', pos.x, labelY);
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const pos = tileToPx(state, p.x, p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.2 : Math.sin(state.animT * 2.4) * 1.2;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(1.18, 1.18);
  if (p.invuln > 0 && Math.floor(state.animT * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow + lantern pool.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -bob);
  // Cloak.
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(14, -12, 12, 14);
  ctx.quadraticCurveTo(6, 10, 0, 15);
  ctx.quadraticCurveTo(-6, 10, -12, 14);
  ctx.quadraticCurveTo(-14, -12, 0, -17);
  ctx.fill();
  ctx.fillStyle = '#115e59';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(14, -12, 12, 14);
  ctx.quadraticCurveTo(4, 8, 0, 12);
  ctx.closePath();
  ctx.fill();
  // Amber scarf.
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-8, -9, 16, 5);
  ctx.fillRect(p.face > 0 ? -12 : 7, -7, 5, 11 + Math.sin(state.animT * 6) * 1.6);
  // Hood and face.
  ctx.fillStyle = '#134e4a';
  ctx.beginPath();
  ctx.arc(0, -13, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(p.face * 1.6, -12, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(p.face * 3.4 - 2.4, -13, 1.35, 0, Math.PI * 2);
  ctx.arc(p.face * 3.4 + 2.6, -13, 1.35, 0, Math.PI * 2);
  ctx.fill();
  // The lantern, held out toward the dark.
  const lx = p.face * 15;
  const ly = 2 + Math.sin(state.animT * 5) * 1.4;
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(p.face * 7, -2);
  ctx.lineTo(lx, ly - 7);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#78350f';
  roundRectPath(ctx, lx - 5.5, ly - 7, 11, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRectPath(ctx, lx - 3.6, ly - 4.6, 7.2, 9.2, 2);
  ctx.fill();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(lx, ly, 2.4 + Math.sin(state.animT * 9) * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawSentry(ctx, state, s) {
  const pos = tileToPx(state, s.x, s.y);
  const hover = Math.sin(state.animT * 3 + s.phase) * 3;
  const frozen = s.stun > 0;
  ctx.save();
  ctx.translate(pos.x, pos.y + hover);
  if (s.boss) {
    // The Archivist looms half again as large, ringed in violet fire.
    const ringPulse = 1 + Math.sin(state.animT * 5) * 0.08;
    ctx.strokeStyle = frozen ? 'rgba(125,211,252,0.9)' : 'rgba(192,132,252,0.85)';
    ctx.lineWidth = 3;
    ctx.shadowColor = frozen ? '#7dd3fc' : '#a855f7';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(0, 4, 31 * ringPulse, 37 * ringPulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.scale(1.68, 1.68);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 17 - hover, 12, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tattered wraith cloak.
  const grad = ctx.createLinearGradient(0, -20, 0, 18);
  grad.addColorStop(0, frozen ? '#7dd3fc' : '#3b2d5e');
  grad.addColorStop(1, frozen ? 'rgba(56,130,190,0.75)' : 'rgba(20,14,40,0.92)');
  ctx.fillStyle = grad;
  ctx.shadowColor = frozen ? '#7dd3fc' : '#7c3aed';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(14, -16, 13, 6);
  for (let i = 0; i < 5; i++) {
    const x = 13 - i * 6.5;
    ctx.lineTo(x - 3, 16 + Math.sin(state.animT * 7 + s.phase + i) * 2.4);
    ctx.lineTo(x - 6.5, 7);
  }
  ctx.quadraticCurveTo(-14, -16, 0, -20);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Hood void and burning eyes.
  ctx.fillStyle = frozen ? '#e0f2fe' : '#0b0716';
  ctx.beginPath();
  ctx.arc(0, -11, 8.6, 0, Math.PI * 2);
  ctx.fill();
  const eye = frozen ? '#0369a1' : s.mode === 'chase' ? '#ff3355' : '#c084fc';
  ctx.fillStyle = eye;
  ctx.shadowColor = eye;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(s.face * 2 - 3.4, -11, 2, 0, Math.PI * 2);
  ctx.arc(s.face * 2 + 3.4, -11, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (s.mode === 'chase' && !frozen) {
    ctx.fillStyle = '#ff3355';
    ctx.font = '700 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -30 + Math.sin(state.animT * 8) * 2);
  }
  if (frozen) {
    ctx.strokeStyle = 'rgba(224,242,254,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -18); ctx.lineTo(-4, -6); ctx.lineTo(-11, 4);
    ctx.moveTo(11, -14); ctx.lineTo(5, -2); ctx.lineTo(12, 8);
    ctx.stroke();
  }
  if (s.boss) {
    // A crooked golden crown and a nameplate: no mistaking the boss.
    ctx.fillStyle = '#f59e0b';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(-9, -24);
    ctx.lineTo(-9, -32);
    ctx.lineTo(-4.5, -26.5);
    ctx.lineTo(0, -34);
    ctx.lineTo(4.5, -26.5);
    ctx.lineTo(9, -32);
    ctx.lineTo(9, -24);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ef476f';
    ctx.beginPath();
    ctx.arc(0, -27.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (s.boss) {
    ctx.save();
    roundRectPath(ctx, pos.x - 72, pos.y - 98 + hover, 144, 25, 8);
    ctx.fillStyle = 'rgba(46,8,64,0.94)';
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f3e8ff';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♛ THE ARCHIVIST', pos.x, pos.y - 85 + hover);
    ctx.restore();
  }
}

function drawFogAndLanternGlow(ctx, state) {
  const T = VIEW.tile;
  const range = visibleTileRange(state);
  const px = state.player.x;
  const py = state.player.y;
  ctx.save();
  for (let ty = range.y0; ty <= range.y1; ty++) {
    for (let tx = range.x0; tx <= range.x1; tx++) {
      const explored = state.explored[ty * state.width + tx];
      const dist = Math.hypot(tx + 0.5 - px, ty + 0.5 - py);
      let alpha;
      if (eclipseActive(state)) {
        // Eclipse: even charted corridors sink back into near-dark beyond
        // the shrunken lantern circle.
        alpha = clamp((dist - 3.4) / 4.6, 0, 1) * 0.76;
        if (!explored) alpha = Math.max(alpha, 0.94);
      } else if (!explored) alpha = 0.94;
      else alpha = clamp((dist - 5.2) / 6.5, 0, 1) * 0.62;
      if (state.tools.flareFx > 0) alpha *= 1 - state.tools.flareFx * 0.55;
      if (alpha <= 0.01) continue;
      const pos = tileToPx(state, tx, ty);
      ctx.fillStyle = `rgba(4,10,22,${alpha.toFixed(3)})`;
      ctx.fillRect(pos.x, pos.y, T + 1, T + 1);
    }
  }
  // Warm lantern light around the keeper.
  const center = tileToPx(state, px, py);
  const glowR = (eclipseActive(state) ? 152 : 215) + state.tools.flareFx * 190;
  const glow = ctx.createRadialGradient(center.x, center.y, 10, center.x, center.y, glowR);
  glow.addColorStop(0, 'rgba(255,205,110,0.30)');
  glow.addColorStop(0.55, 'rgba(255,180,90,0.10)');
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH);
  if (state.tools.flareFx > 0.02) {
    ctx.strokeStyle = `rgba(255,209,102,${(state.tools.flareFx * 0.8).toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(center.x, center.y, (1 - state.tools.flareFx) * 330 + 40, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Vignette.
  const vig = ctx.createRadialGradient(
    VIEW.mazeX + VIEW.mazeW / 2, VIEW.mazeY + VIEW.mazeH / 2, VIEW.mazeH * 0.42,
    VIEW.mazeX + VIEW.mazeW / 2, VIEW.mazeY + VIEW.mazeH / 2, VIEW.mazeW * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,6,14,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(VIEW.mazeX, VIEW.mazeY, VIEW.mazeW, VIEW.mazeH);
  // Eclipse moon hanging over the maze corner, with its countdown ring.
  if (state.eclipse && state.eclipse.phase !== 'calm') {
    const warn = state.eclipse.phase === 'warn';
    const mx = VIEW.mazeX + VIEW.mazeW - 62;
    const my = VIEW.mazeY + 62;
    ctx.fillStyle = 'rgba(10,8,36,0.82)';
    ctx.beginPath();
    ctx.arc(mx, my, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = warn ? '#fbbf24' : '#c4b5fd';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = warn ? '#fde68a' : '#e9d5ff';
    ctx.shadowColor = warn ? '#f59e0b' : '#a78bfa';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(mx - 4, my - 4, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10,8,36,0.95)';
    ctx.beginPath();
    ctx.arc(mx + 7, my - 10, 18, 0, Math.PI * 2);
    ctx.fill();
    roundRectPath(ctx, mx - 58, my + 40, 116, 25, 8);
    ctx.fillStyle = 'rgba(30,16,64,0.94)';
    ctx.fill();
    ctx.strokeStyle = warn ? '#fbbf24' : '#c4b5fd';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(warn ? '☾ ECLIPSE!' : `${Math.ceil(state.eclipse.timer)}s · gems ×2`, mx, my + 53);
  }
  ctx.restore();
}

function drawHoverTile(ctx, state) {
  if (!state.hoverTile || state.mode !== 'playing') return;
  const pos = tileToPx(state, state.hoverTile.x, state.hoverTile.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,233,168,0.85)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, pos.x + 2, pos.y + 2, VIEW.tile - 4, VIEW.tile - 4, 6);
  ctx.stroke();
  ctx.restore();
}

// A beacon arrow on the maze frame always points home to the EXIT portal,
// with the true walking distance in steps — the way out is worth finding.
function drawExitBeacon(ctx, state) {
  const exitPx = tileToPx(state, state.exit.x + 0.5, state.exit.y + 0.5);
  const inside = exitPx.x > VIEW.mazeX + 30 && exitPx.x < VIEW.mazeX + VIEW.mazeW - 30
    && exitPx.y > VIEW.mazeY + 30 && exitPx.y < VIEW.mazeY + VIEW.mazeH - 30;
  if (inside) return;
  const cx = VIEW.mazeX + VIEW.mazeW / 2;
  const cy = VIEW.mazeY + VIEW.mazeH / 2;
  const angle = Math.atan2(exitPx.y - cy, exitPx.x - cx);
  const bx = clamp(exitPx.x, VIEW.mazeX + 70, VIEW.mazeX + VIEW.mazeW - 70);
  const by = clamp(exitPx.y, VIEW.mazeY + 34, VIEW.mazeY + VIEW.mazeH - 34);
  ctx.save();
  ctx.translate(bx, by);
  roundRectPath(ctx, -64, -17, 128, 34, 10);
  ctx.fillStyle = 'rgba(6,60,45,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#a7f3c9';
  ctx.beginPath();
  ctx.moveTo(-46, -6);
  ctx.lineTo(-32, 0);
  ctx.lineTo(-46, 6);
  ctx.closePath();
  ctx.fill();
  ctx.rotate(-angle);
  ctx.fillStyle = '#d1fae5';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dist = state.exitDistance == null ? '?' : state.exitDistance;
  ctx.fillText(`EXIT · ${dist} steps`, 10, 1);
  ctx.restore();
}

function drawToast(ctx, state) {
  if (!state.message || state.animT > state.message.until) return;
  const text = state.message.text;
  ctx.save();
  ctx.font = '600 19px Georgia, serif';
  const w = Math.min(820, ctx.measureText(text).width + 44);
  const x = VIEW.mazeX + (VIEW.mazeW - w) / 2;
  const y = VIEW.mazeY + 14;
  roundRectPath(ctx, x, y, w, 40, 12);
  ctx.fillStyle = 'rgba(8,20,36,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffedb8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 21);
  ctx.restore();
}
