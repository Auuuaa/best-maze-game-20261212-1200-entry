// particles.js — lantern sparks, gem bursts, portal motes and the floating
// score words. Pure decoration, but decoration is how a finish lands.

export function spawnBurst(state, x, y, color, count = 16, speed = 2.6) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.7,
      life: 0,
      ttl: 0.45 + Math.random() * 0.55,
      size: 2 + Math.random() * 3.4,
      color,
      gravity: 3.2,
    });
  }
}

export function spawnMotes(state, x, y, color, count = 3) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 0.9,
      y: y + (Math.random() - 0.5) * 0.9,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.35 - Math.random() * 0.5,
      life: 0,
      ttl: 1.1 + Math.random() * 0.9,
      size: 1.6 + Math.random() * 2.2,
      color,
      gravity: -0.25,
    });
  }
}

export function spawnFloater(state, x, y, text, color = '#ffe9a8') {
  state.floaters.push({ x, y, text, color, life: 0, ttl: 1.25 });
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= 1 - 1.6 * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.ttl);
  for (const f of state.floaters) {
    f.life += dt;
    f.y -= dt * 0.85;
  }
  state.floaters = state.floaters.filter((f) => f.life < f.ttl);
}

export function drawParticles(ctx, state, toPx) {
  for (const p of state.particles) {
    const fade = 1 - p.life / p.ttl;
    const pos = toPx(p.x, p.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 17px Georgia, serif';
  for (const f of state.floaters) {
    const fade = 1 - f.life / f.ttl;
    const pos = toPx(f.x, f.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, fade * 1.6));
    ctx.fillStyle = f.color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(f.text, pos.x, pos.y);
  }
  ctx.restore();
}
