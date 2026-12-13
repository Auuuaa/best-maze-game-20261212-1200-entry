// screens.js — title menu with difficulty choice and best runs, pause, the
// per-depth clear card, final victory with star rating and the fully charted
// map, and game over. Buttons register themselves for mouse clicks.

import { DIFFICULTIES, FINAL_DEPTH, MEDALS, VIEW, formatScore, formatTime } from './config.js';
import { drawHeart } from './hud.js';
import { drawMinimap } from './minimap.js';
import { drawPanel, roundRectPath } from './render.js';
import { tileHash } from './rng.js';

export function drawButton(ctx, state, id, x, y, w, h, label, options = {}) {
  const hover = state.hoverPoint
    && state.hoverPoint.x >= x && state.hoverPoint.x <= x + w
    && state.hoverPoint.y >= y && state.hoverPoint.y <= y + h;
  state.buttons.push({ id, x, y, w, h });
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 13);
  ctx.fillStyle = options.primary
    ? (hover ? '#0d9488' : '#0f766e')
    : options.selected ? 'rgba(15,80,80,0.95)' : hover ? 'rgba(30,58,84,0.95)' : 'rgba(14,32,52,0.92)';
  ctx.fill();
  ctx.strokeStyle = options.selected || options.primary ? '#ffd166' : 'rgba(150,210,225,0.55)';
  ctx.lineWidth = options.selected || options.primary ? 2.4 : 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${options.fontSize || 20}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 - (options.sub ? 10 : 0));
  if (options.sub) {
    ctx.fillStyle = '#bfe3ee';
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText(options.sub, x + w / 2, y + h / 2 + 17);
  }
  ctx.restore();
}

function drawMenuBackdropMaze(ctx, state) {
  const cell = Math.max(VIEW.width / state.width, VIEW.height / state.height);
  const ox = (VIEW.width - cell * state.width) / 2;
  const oy = (VIEW.height - cell * state.height) / 2;
  ctx.save();
  ctx.fillStyle = '#071426';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let ty = 0; ty < state.height; ty++) {
    for (let tx = 0; tx < state.width; tx++) {
      const floor = state.grid[ty * state.width + tx] === 0;
      ctx.fillStyle = floor ? 'rgba(216,201,163,0.5)' : state.palette.wall;
      ctx.fillRect(ox + tx * cell, oy + ty * cell, cell + 0.6, cell + 0.6);
      if (!floor && tileHash(tx, ty, 5) > 0.92) {
        ctx.fillStyle = 'rgba(123,241,211,0.8)';
        ctx.beginPath();
        ctx.arc(ox + (tx + 0.5) * cell, oy + (ty + 0.5) * cell, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const shade = ctx.createRadialGradient(640, 380, 120, 640, 400, 780);
  shade.addColorStop(0, 'rgba(4,12,24,0.42)');
  shade.addColorStop(1, 'rgba(3,8,18,0.9)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting fireflies over the hedge tops.
  for (let i = 0; i < 42; i++) {
    const fx = ((i * 173.3 + Math.sin(state.animT * 0.4 + i) * 36) % VIEW.width + VIEW.width) % VIEW.width;
    const fy = 60 + ((i * 97.7 + Math.cos(state.animT * 0.3 + i * 2) * 26) % 680 + 680) % 680;
    ctx.fillStyle = `rgba(255,220,140,${0.35 + 0.4 * Math.abs(Math.sin(state.animT * 1.6 + i))})`;
    ctx.shadowColor = '#ffd98a';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFeatureChips(ctx, chips) {
  const widths = chips.map((c) => (c.label.length > 14 ? 272 : 198));
  const total = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 14;
  let x = 640 - total / 2;
  ctx.save();
  ctx.textBaseline = 'middle';
  chips.forEach((chip, i) => {
    const w = widths[i];
    roundRectPath(ctx, x, 332, w, 36, 18);
    ctx.fillStyle = 'rgba(8,20,36,0.92)';
    ctx.fill();
    ctx.strokeStyle = chip.color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = chip.color;
    ctx.shadowColor = chip.color;
    ctx.shadowBlur = 9;
    ctx.font = '700 19px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(chip.icon, x + 16, 351);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15.5px Georgia, serif';
    ctx.fillText(chip.label, x + 44, 351);
    x += w + 14;
  });
  ctx.restore();
}

export function drawMenuScreen(ctx, state) {
  state.buttons = [];
  drawMenuBackdropMaze(ctx, state);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Lantern emblem.
  const lx = 640;
  const ly = 96 + Math.sin(state.animT * 2) * 4;
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#78350f';
  roundRectPath(ctx, lx - 17, ly - 22, 34, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRectPath(ctx, lx - 11, ly - 15, 22, 30, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(lx, ly - 27, 11, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#fff3cf';
  ctx.shadowColor = 'rgba(255,190,80,0.55)';
  ctx.shadowBlur = 26;
  ctx.font = '700 92px Georgia, serif';
  ctx.fillText('LUMENFALL', 640, 196);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a7f3c9';
  ctx.font = 'italic 27px Georgia, serif';
  ctx.fillText("The Lantern Keeper's Maze", 640, 252);
  ctx.fillStyle = '#d7e9f2';
  ctx.font = '18.5px Georgia, serif';
  ctx.fillText('Five depths of hedge-walled archive. Keys, star-gems, wraith sentries —', 640, 292);
  ctx.fillText('and one glowing EXIT portal, timed and counted, every run.', 640, 318);
  ctx.restore();

  // v2 feature chips: the new mechanics, named up front.
  const chips = [
    { icon: '◎', label: 'WARP GATES', color: '#22d3ee' },
    { icon: '☾', label: 'LANTERN ECLIPSE', color: '#c4b5fd' },
    { icon: '◆', label: 'GEM COMBO ×5', color: '#ffd166' },
    { icon: '♛', label: 'BOSS: THE ARCHIVIST', color: '#f59e0b' },
  ];
  drawFeatureChips(ctx, chips);

  // Difficulty cards.
  const keys = Object.keys(DIFFICULTIES);
  keys.forEach((key, i) => {
    const diff = DIFFICULTIES[key];
    drawButton(ctx, state, `difficulty:${key}`, 262 + i * 258, 382, 238, 70, diff.label, {
      sub: diff.blurb, selected: state.difficultyKey === key, fontSize: 23,
    });
  });
  drawButton(ctx, state, 'start', 470, 464, 340, 64, '▶  ENTER THE ARCHIVE', { primary: true, fontSize: 24 });

  // How to play + best runs, two columns.
  drawPanel(ctx, 150, 548, 560, 196, 'rgba(8,20,36,0.9)');
  drawPanel(ctx, 738, 548, 392, 196, 'rgba(8,20,36,0.9)');
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText('HOW TO PLAY', 176, 578);
  ctx.fillStyle = '#e6f2f7';
  ctx.font = '17px Georgia, serif';
  const lines = [
    'Move — WASD / arrows, or click a tile',
    'SHIFT dash · F flare · Q frost bell · E mark',
    '◎ Warp gates teleport across the maze.',
    '◆ Chain gems fast for COMBO ×5; ☾ eclipses',
    'darken the maze but gems pay double. P pauses.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 176, 610 + i * 27));
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText('BEST RUNS', 764, 578);
  ctx.font = '16.5px Georgia, serif';
  if (!state.bestRuns.length) {
    ctx.fillStyle = '#b9d2de';
    ctx.fillText('No finished runs yet —', 764, 612);
    ctx.fillText('the archive awaits its keeper.', 764, 638);
    ctx.fillText(`Seed ${state.seed} · depth 1 of ${FINAL_DEPTH}`, 764, 676);
  } else {
    state.bestRuns.slice(0, 4).forEach((run, i) => {
      ctx.fillStyle = '#e6f2f7';
      ctx.fillText(
        `${i + 1}. ${formatScore(run.score)} pts · ${formatTime(run.time)} · depth ${run.depth} · ${run.difficulty}`,
        764, 610 + i * 30);
    });
  }
  ctx.restore();
}

function dimBehind(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,8,18,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
}

function statRows(ctx, rows, x, y, w) {
  ctx.save();
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], i) => {
    const ry = y + i * 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc6d8';
    ctx.font = '600 17px Georgia, serif';
    ctx.fillText(label, x, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px Georgia, serif';
    ctx.fillText(value, x + w, ry);
    ctx.strokeStyle = 'rgba(140,200,220,0.18)';
    ctx.beginPath();
    ctx.moveTo(x, ry + 18);
    ctx.lineTo(x + w, ry + 18);
    ctx.stroke();
  });
  ctx.restore();
  return y + rows.length * 38;
}

export function drawPauseScreen(ctx, state) {
  state.buttons = [];
  dimBehind(ctx);
  drawPanel(ctx, 365, 130, 550, 540, 'rgba(8,20,36,0.97)');
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3cf';
  ctx.font = '700 46px Georgia, serif';
  ctx.fillText('PAUSED', 640, 182);
  ctx.fillStyle = '#bfe3ee';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('The lantern waits, patient as moss.', 640, 222);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText('HOW TO PLAY', 405, 258);
  ctx.fillStyle = '#e6f2f7';
  ctx.font = '16.5px Georgia, serif';
  const help = [
    'WASD / arrows / click tile — move · SHIFT — dash',
    'F — lantern flare (reveal + stun) · Q — frost bell',
    'E — breadcrumb mark · R — restart depth · M — mute',
    '◎ Warp gates: step in, arrive at the twin gate.',
    '◆ Gem combo: chain gems within 6s for up to ×5.',
    '☾ Lantern Eclipse: darkness, faster wraiths, gems ×2.',
    '♛ Depth 5: THE ARCHIVIST boss guards the EXIT.',
  ];
  help.forEach((line, i) => ctx.fillText(line, 405, 288 + i * 27));
  ctx.restore();
  drawButton(ctx, state, 'resume', 520, 486, 240, 50, 'RESUME', { primary: true });
  drawButton(ctx, state, 'restart', 405, 548, 235, 50, 'RESTART DEPTH');
  drawButton(ctx, state, 'menu', 655, 548, 235, 50, 'TITLE MENU');
}

export function drawDepthClearScreen(ctx, state) {
  state.buttons = [];
  dimBehind(ctx);
  const c = state.clearStats || {};
  drawPanel(ctx, 390, 150, 500, 500, 'rgba(8,24,34,0.96)', 'rgba(110,231,183,0.6)');
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#a7f3c9';
  ctx.shadowColor = '#34d399';
  ctx.shadowBlur = 18;
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText(`DEPTH ${c.depth} CLEARED!`, 640, 208);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#d7e9f2';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(c.nextName ? `Below waits ${c.nextName}…` : 'The archive heart is near…', 640, 250);
  ctx.restore();
  statRows(ctx, [
    ['Time', `${formatTime(c.time || 0)}  (par ${formatTime(c.par || 0)})`],
    ['Steps counted', String(c.steps || 0)],
    ['Star-gems · best combo', `${c.gemsGot || 0}/${c.gemsTotal || 0} · ×${Math.min(5, Math.max(1, c.comboBest || 1))}`],
    ['Medals earned', `${(c.medals || []).length}/6`],
    ['Time bonus', `+${formatScore(c.bonus || 0)}`],
    ['Score so far', formatScore(state.score)],
  ], 450, 288, 380);
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < state.maxHearts; i++) {
    drawHeart(ctx, 640 - (state.maxHearts - 1) * 17 + i * 34, 532, 13, i < state.hearts);
  }
  ctx.restore();
  drawButton(ctx, state, 'next', 490, 562, 300, 62, `DESCEND TO DEPTH ${(c.depth || 1) + 1} ▼`, { primary: true, fontSize: 21 });
}

export function drawVictoryScreen(ctx, state) {
  state.buttons = [];
  dimBehind(ctx);
  const c = state.clearStats || {};
  drawPanel(ctx, 140, 84, 1000, 644, 'rgba(8,26,34,0.97)', 'rgba(255,209,102,0.65)');
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(255,190,80,0.7)';
  ctx.shadowBlur = 24;
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText('★ THE ARCHIVE IS LIT ★', 640, 156);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a7f3c9';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('All five depths charted — the lantern keeper walks out into dawn.', 640, 202);
  // Star rating.
  const stars = c.stars || 1;
  ctx.font = '700 44px Georgia, serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? '#ffd166' : 'rgba(130,155,170,0.4)';
    if (i < stars) {
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 16;
    } else ctx.shadowBlur = 0;
    ctx.fillText('★', 640 + (i - 1) * 58, 248);
  }
  ctx.shadowBlur = 0;
  ctx.restore();
  statRows(ctx, [
    ['Final score', formatScore(state.score)],
    ['Total time', formatTime(state.runTime)],
    ['Total steps', String(state.totalSteps)],
    ['Star-gems · best combo', `${state.totalGems} · ×${Math.min(5, Math.max(1, state.combo.best))}`],
    ['Warps · eclipses survived', `${state.warpsUsed} · ${state.eclipse.survived}`],
    ['Times caught', String(state.catches)],
    ['Difficulty · seed', `${state.diff.label} · ${state.seed}`],
  ], 196, 304, 400);
  drawMedalsRow(ctx, state, 196, 592);
  // The fully charted final map, proof of the whole journey.
  ctx.save();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE HEART OF THE ARCHIVE — fully charted', 656, 292);
  ctx.restore();
  drawMinimap(ctx, state, 656, 304, 400);
  drawButton(ctx, state, 'again', 236, 636, 300, 62, '↻  NEW RUN', { primary: true, fontSize: 22 });
  drawButton(ctx, state, 'menu', 656, 636, 300, 62, 'TITLE MENU');
}

// The six run medals, lit gold when earned, ghosted with their hint absent.
function drawMedalsRow(ctx, state, x, y) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`MEDALS  ${state.medals.length}/6`, x, y - 24);
  MEDALS.forEach((medal, i) => {
    const earned = state.medals.includes(medal.id);
    const cx = x + 30 + i * 66;
    ctx.beginPath();
    ctx.arc(cx, y + 6, 24, 0, Math.PI * 2);
    ctx.fillStyle = earned ? 'rgba(120,80,4,0.95)' : 'rgba(16,30,48,0.9)';
    ctx.fill();
    ctx.strokeStyle = earned ? '#ffd166' : 'rgba(120,150,170,0.4)';
    ctx.lineWidth = earned ? 2.4 : 1.2;
    if (earned) {
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = earned ? '#ffe9a8' : 'rgba(150,175,195,0.55)';
    ctx.font = '700 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(medal.icon, cx, y + 7);
  });
  ctx.restore();
}

export function drawGameOverScreen(ctx, state) {
  state.buttons = [];
  dimBehind(ctx);
  drawPanel(ctx, 390, 170, 500, 460, 'rgba(26,10,22,0.97)', 'rgba(251,113,133,0.55)');
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fda4af';
  ctx.shadowColor = '#fb7185';
  ctx.shadowBlur = 18;
  ctx.font = '700 50px Georgia, serif';
  ctx.fillText('THE LANTERN FADES', 640, 232);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8d7de';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(`The wraiths keep depth ${state.depth}. This time.`, 640, 278);
  ctx.restore();
  statRows(ctx, [
    ['Score', formatScore(state.score)],
    ['Depth reached', `${state.depth}/${FINAL_DEPTH} · ${state.depthName}`],
    ['Time survived', formatTime(state.runTime)],
    ['Steps counted', String(state.totalSteps)],
    ['Star-gems', String(state.totalGems)],
  ], 450, 330, 380);
  drawButton(ctx, state, 'again', 490, 540, 300, 62, '↻  TRY AGAIN', { primary: true, fontSize: 22 });
}
