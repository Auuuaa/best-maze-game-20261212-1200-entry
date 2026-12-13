// hud.js — the run, timed and counted, always on screen: top bar with depth,
// timer, steps, score and hearts; side panel with the filling map, objective,
// keys, gems, stamina and the four tools with their cooldowns; bottom hints.

import { FINAL_DEPTH, KEY_COLORS, TOOLS, VIEW, formatScore, formatTime } from './config.js';
import { drawMinimap } from './minimap.js';
import { drawPanel, roundRectPath } from './render.js';

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawBottomHint(ctx, state);
  drawComboPill(ctx, state);
}

// Gem-combo flame pill pinned inside the maze corner while a chain is live,
// with the chain timer draining so the next gem feels urgent.
function drawComboPill(ctx, state) {
  if (!state.combo || state.combo.count < 2 || state.mode !== 'playing') return;
  const mul = Math.min(5, state.combo.count);
  ctx.save();
  const x = VIEW.mazeX + 16;
  const y = VIEW.mazeY + 64;
  roundRectPath(ctx, x, y, 196, 52, 13);
  ctx.fillStyle = 'rgba(64,32,2,0.94)';
  ctx.fill();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ff8c00';
  ctx.shadowBlur = 14;
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`◆ COMBO ×${mul}`, x + 14, y + 20);
  ctx.shadowBlur = 0;
  roundRectPath(ctx, x + 14, y + 38, 168, 7, 3.5);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  roundRectPath(ctx, x + 14, y + 38, 168 * Math.max(0, state.combo.timer / 6), 7, 3.5);
  ctx.fillStyle = '#ffb703';
  ctx.fill();
  ctx.restore();
}

function drawTopBar(ctx, state) {
  drawPanel(ctx, VIEW.mazeX, 14, VIEW.mazeW + 20 + VIEW.sideW, 56);
  ctx.save();
  ctx.textBaseline = 'middle';
  // Lantern mark + title.
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(52, 42, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3cf';
  ctx.font = '700 27px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('LUMENFALL', 70, 36);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillText(`Depth ${state.depth}/${FINAL_DEPTH} · ${state.depthName}`, 71, 58);

  const stats = [
    { label: 'TIME', value: formatTime(state.time), color: '#ffffff' },
    { label: 'STEPS', value: String(state.steps), color: '#ffffff' },
    { label: 'SCORE', value: formatScore(state.score), color: '#ffe9a8' },
    { label: 'GEMS', value: `${state.gemsGot}/${state.gemsTotal}`, color: '#a5f3fc' },
  ];
  let x = 470;
  for (const stat of stats) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fb6c9';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText(stat.label, x, 28);
    ctx.fillStyle = stat.color;
    ctx.font = '700 27px Georgia, serif';
    ctx.fillText(stat.value, x, 52);
    x += stat.label === 'SCORE' ? 168 : 132;
  }
  // Hearts, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fb6c9';
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText('HEARTS', 1232, 28);
  for (let i = 0; i < state.maxHearts; i++) {
    drawHeart(ctx, 1216 - i * 30, 52, 11, i < state.hearts);
  }
  ctx.restore();
}

export function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 11, size / 11);
  ctx.fillStyle = filled ? '#fb7185' : 'rgba(120,140,160,0.35)';
  if (filled) {
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-13, -3, -8, -13, 0, -6);
  ctx.bezierCurveTo(8, -13, 13, -3, 0, 8);
  ctx.fill();
  ctx.restore();
}

function drawSidePanel(ctx, state) {
  const x = VIEW.sideX;
  const w = VIEW.sideW;
  drawPanel(ctx, x, VIEW.mazeY, w, VIEW.mazeH);
  let y = VIEW.mazeY + 16;
  y += drawMinimap(ctx, state, x + 16, y, w - 32) + 12;

  ctx.save();
  ctx.textBaseline = 'middle';
  // Objective line: what the keeper is doing right now.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('OBJECTIVE', x + 16, y);
  y += 22;
  ctx.fillStyle = '#e6f2f7';
  ctx.font = '16.5px Georgia, serif';
  for (const line of objectiveLines(state)) {
    ctx.fillText(line, x + 16, y);
    y += 21;
  }
  y += 6;
  drawKeyAndGemRow(ctx, state, x + 16, y, w - 32);
  y += 52;
  drawStaminaBar(ctx, state, x + 16, y, w - 32);
  y += 44;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('TOOLS — change the route', x + 16, y);
  y += 14;
  y += drawToolGrid(ctx, state, x + 16, y, w - 32) + 10;
  ctx.fillStyle = '#8fb6c9';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`Seed ${state.seed} · ${state.diff.label} · par ${formatTime(state.par)}`, x + 16, y + 8);
  const eclipseNote = state.eclipse && state.eclipse.phase === 'eclipse'
    ? `☾ ECLIPSE ${Math.ceil(state.eclipse.timer)}s — gems ×2!`
    : state.eclipse && state.eclipse.phase === 'warn'
      ? '☾ Eclipse coming…'
      : `★ Medals ${state.medals.length}/6 · ◎ warps ${state.warpsUsed}`;
  ctx.fillStyle = state.eclipse && state.eclipse.phase !== 'calm' ? '#e9d5ff' : '#8fb6c9';
  ctx.fillText(eclipseNote, x + 16, y + 29);
  ctx.restore();
}

function objectiveLines(state) {
  const held = KEY_COLORS.filter((c) => (state.keysHeld[c.id] || 0) > 0);
  const locked = state.doors.filter((d) => !d.open);
  if (held.length) {
    return [`Open the ${held[0].label} door`, 'then reach the EXIT portal.'];
  }
  if (locked.length) {
    const need = KEY_COLORS.find((c) => c.id === locked[0].color);
    const dist = state.exitDistance == null ? '—' : state.exitDistance;
    return [`Find the ${need.label} key,`, `reach EXIT (${dist} steps away).`];
  }
  const dist = state.exitDistance == null ? '—' : state.exitDistance;
  return ['All doors open — run for', `the EXIT portal (${dist} steps).`];
}

function drawKeyAndGemRow(ctx, state, x, y, w) {
  ctx.save();
  ctx.textBaseline = 'middle';
  let cx = x;
  for (const spec of KEY_COLORS) {
    const heldCount = state.keysHeld[spec.id] || 0;
    const exists = state.doors.some((d) => d.color === spec.id);
    if (!exists) continue;
    roundRectPath(ctx, cx, y, 62, 38, 9);
    ctx.fillStyle = heldCount ? 'rgba(60,44,8,0.9)' : 'rgba(16,30,48,0.9)';
    ctx.fill();
    ctx.strokeStyle = spec.main;
    ctx.lineWidth = heldCount ? 2.2 : 1.2;
    ctx.stroke();
    ctx.strokeStyle = spec.main;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 16, y + 19, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 21, y + 19);
    ctx.lineTo(cx + 34, y + 19);
    ctx.moveTo(cx + 30, y + 19);
    ctx.lineTo(cx + 30, y + 25);
    ctx.stroke();
    ctx.fillStyle = heldCount ? '#ffffff' : '#7d99ad';
    ctx.font = '700 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`×${heldCount}`, cx + 38, y + 20);
    cx += 70;
  }
  // Gem tally at the right of the row.
  ctx.fillStyle = '#a5f3fc';
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  const gx = x + w - 52;
  ctx.moveTo(gx, y + 7);
  ctx.lineTo(gx + 8, y + 19);
  ctx.lineTo(gx, y + 31);
  ctx.lineTo(gx - 8, y + 19);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`${state.gemsGot}/${state.gemsTotal}`, gx + 13, y + 20);
  ctx.restore();
}

function drawStaminaBar(ctx, state, x, y, w) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8fb6c9';
  ctx.font = '700 12.5px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAMINA — hold SHIFT to dash', x, y);
  roundRectPath(ctx, x, y + 10, w, 13, 6);
  ctx.fillStyle = 'rgba(20,40,60,0.95)';
  ctx.fill();
  const fill = Math.max(0, Math.min(1, state.player.stamina));
  if (fill > 0.01) {
    roundRectPath(ctx, x + 1.5, y + 11.5, (w - 3) * fill, 10, 5);
    ctx.fillStyle = state.player.dashing ? '#ffd166' : '#7bf1d3';
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(140,200,220,0.4)';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, x, y + 10, w, 13, 6);
  ctx.stroke();
  ctx.restore();
}

function drawToolGrid(ctx, state, x, y, w) {
  const tools = [
    { id: 'flare', icon: '☀', color: '#ffd166', cd: state.tools.flareCd, max: TOOLS.flare.cooldown },
    { id: 'freeze', icon: '❄', color: '#bfe9ff', cd: state.tools.freezeCd, max: TOOLS.freeze.cooldown },
    { id: 'mark', icon: '◎', color: '#7bf1d3', cd: 0, max: 1 },
    { id: 'dash', icon: '»', color: '#ffb3d9', cd: 0, max: 1 },
  ];
  const cellW = (w - 10) / 2;
  const cellH = 62;
  ctx.save();
  tools.forEach((tool, i) => {
    const cx = x + (i % 2) * (cellW + 10);
    const cy = y + Math.floor(i / 2) * (cellH + 10);
    const ready = tool.cd <= 0;
    roundRectPath(ctx, cx, cy, cellW, cellH, 11);
    ctx.fillStyle = ready ? 'rgba(18,38,58,0.95)' : 'rgba(10,20,34,0.95)';
    ctx.fill();
    ctx.strokeStyle = ready ? tool.color : 'rgba(120,150,170,0.35)';
    ctx.lineWidth = ready ? 2 : 1.2;
    ctx.stroke();
    if (!ready) {
      const share = tool.cd / tool.max;
      ctx.save();
      roundRectPath(ctx, cx, cy, cellW, cellH, 11);
      ctx.clip();
      ctx.fillStyle = 'rgba(90,140,180,0.28)';
      ctx.fillRect(cx, cy + cellH * (1 - share), cellW, cellH * share);
      ctx.restore();
    }
    ctx.fillStyle = ready ? tool.color : '#7d99ad';
    ctx.font = '700 25px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tool.icon, cx + 10, cy + 24);
    ctx.fillStyle = ready ? '#ffffff' : '#93aebf';
    ctx.font = '700 14.5px Georgia, serif';
    ctx.fillText(TOOLS[tool.id].label, cx + 42, cy + 19);
    ctx.fillStyle = '#8fb6c9';
    ctx.font = '11.5px Georgia, serif';
    ctx.fillText(ready ? `[${TOOLS[tool.id].key}] ${TOOLS[tool.id].hint}` : `ready in ${tool.cd.toFixed(0)}s`, cx + 40, cy + 40);
  });
  ctx.restore();
  return cellH * 2 + 10;
}

function drawBottomHint(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,22,38,0.85)';
  roundRectPath(ctx, VIEW.mazeX, VIEW.bottomY, VIEW.mazeW + 20 + VIEW.sideW, 42, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,220,0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#cfe6ef';
  ctx.font = '16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tutorial = state.animT < state.tutorialUntil;
  ctx.fillText(
    tutorial
      ? 'WASD / click tile to walk · SHIFT dash · F flare · Q frost bell · E mark · ◎ warp gates teleport · chain gems for COMBO ×5'
      : 'WASD / click tile — move · SHIFT dash · F flare · Q frost bell · E mark · ◎ warp · ☾ eclipse = gems ×2 · P pause · R restart · M mute',
    VIEW.width / 2, VIEW.bottomY + 22);
  ctx.restore();
}
