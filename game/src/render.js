// render.js — drawing fighters, stages, HUD, particles for EMBER CLASH.
// All art is drawn in code. No network, no external assets.
import { FLOOR_Y } from './stages.js';

const W = 1280, H = 480;

// ---------- small helpers ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'center', font = 'bold') {
  ctx.fillStyle = color;
  ctx.font = font + ' ' + size + 'px Arial, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
// Deterministic pseudo-random from a seed (stable per frame for shake).
function prand(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---------- stage background ----------
export function drawStageBackground(ctx, stageState, t) {
  const def = stageState.def, p = def.palette, id = def.id;
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, p.skyTop); sky.addColorStop(1, p.skyBottom);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FLOOR_Y + 4);
  // sun / moon glow
  const gx = id === 'market' ? 1050 : 180, gy = id === 'shrine' ? 70 : 80;
  const glow = ctx.createRadialGradient(gx, gy, 8, gx, gy, 120);
  glow.addColorStop(0, 'rgba(255,240,200,0.9)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow; ctx.fillRect(gx - 130, gy - 130, 260, 260);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(gx, gy, 34, 0, Math.PI * 2); ctx.fill();

  // distant decor, per stage
  ctx.fillStyle = p.decor;
  if (id === 'foundry') {
    for (let i = 0; i < 4; i++) { // chimneys with smoke
      const x = 90 + i * 300;
      ctx.fillRect(x, 150, 46, 250);
      ctx.fillRect(x - 8, 138, 62, 16);
      ctx.fillStyle = 'rgba(200,200,200,0.35)';
      for (let s = 0; s < 3; s++) {
        const sy = 120 - ((t * 22 + s * 40 + i * 17) % 120);
        ctx.beginPath(); ctx.arc(x + 23 + Math.sin(t + s) * 8, sy, 12 + s * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = p.decor;
    }
    ctx.fillStyle = '#ff7a1a'; // furnace glow windows
    for (let i = 0; i < 3; i++) ctx.fillRect(240 + i * 380, 300, 60, 46);
    ctx.fillStyle = '#ff5a1a'; // glowing lava pools on the floor
    for (let i = 0; i < 2; i++) {
      const lx = 300 + i * 560;
      ctx.beginPath(); ctx.ellipse(lx, FLOOR_Y - 4, 70, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.ellipse(lx, FLOOR_Y - 4, 40, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5a1a';
    }
    ctx.fillStyle = '#1a0d06'; // hanging chains
    for (let i = 0; i < 3; i++) {
      const cx = 180 + i * 460;
      ctx.fillRect(cx, 60, 6, 90);
      ctx.fillRect(cx - 4, 148, 14, 10);
    }
  } else if (id === 'peak') { // storm mountain: jagged peaks, clouds, lightning flash
    ctx.fillStyle = '#241a3e';
    ctx.beginPath(); ctx.moveTo(0, 400); ctx.lineTo(180, 120); ctx.lineTo(360, 400); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(420, 400); ctx.lineTo(640, 60); ctx.lineTo(860, 400); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(920, 400); ctx.lineTo(1120, 140); ctx.lineTo(1280, 400); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8d5ff'; // snow caps
    ctx.beginPath(); ctx.moveTo(640, 60); ctx.lineTo(596, 130); ctx.lineTo(684, 130); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(180, 120); ctx.lineTo(146, 176); ctx.lineTo(214, 176); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(40,30,70,0.9)'; // storm clouds
    for (let i = 0; i < 5; i++) {
      const cx = ((t * 10 + i * 300) % 1500) - 110;
      ctx.beginPath(); ctx.ellipse(cx, 56 + (i % 3) * 22, 90, 20, 0, 0, Math.PI * 2); ctx.fill();
    }
    const flash = ((t * 0.45) % 3) < 0.14; // periodic lightning flash
    if (flash) {
      ctx.fillStyle = 'rgba(220,200,255,0.22)';
      ctx.fillRect(0, 0, W, FLOOR_Y);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(640, 0); ctx.lineTo(620, 90); ctx.lineTo(650, 110); ctx.lineTo(630, 200); ctx.stroke();
    }
  } else if (id === 'cliffs') {
    ctx.beginPath(); ctx.moveTo(0, 400); ctx.lineTo(220, 190); ctx.lineTo(430, 400); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(820, 400); ctx.lineTo(1060, 150); ctx.lineTo(1280, 400); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; // drifting clouds
    for (let i = 0; i < 4; i++) {
      const cx = ((t * 14 + i * 340) % 1400) - 60;
      ctx.beginPath(); ctx.ellipse(cx, 70 + i * 26, 70, 18, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'garden') {
    for (let i = 0; i < 5; i++) { // stone lanterns
      const x = 80 + i * 260;
      ctx.fillRect(x - 6, 300, 12, 100); ctx.fillRect(x - 26, 280, 52, 20); ctx.fillRect(x - 18, 258, 36, 22);
    }
    ctx.fillStyle = '#3f7a4a'; // trees
    for (let i = 0; i < 3; i++) {
      const x = 200 + i * 430;
      ctx.beginPath(); ctx.arc(x, 250, 60, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.decor; ctx.fillRect(x - 8, 300, 16, 100); ctx.fillStyle = '#3f7a4a';
    }
  } else if (id === 'shrine') {
    ctx.fillStyle = '#b8455a'; // shrine gate
    ctx.fillRect(520, 130, 18, 270); ctx.fillRect(740, 130, 18, 270);
    ctx.fillRect(480, 108, 320, 22); ctx.fillRect(510, 150, 260, 14);
    ctx.fillStyle = '#ffffff'; // snow caps
    ctx.fillRect(480, 100, 320, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i++) { // falling snow
      const sx = (i * 137 + t * (12 + i % 5 * 4)) % 1280;
      const sy = (i * 89 + t * (20 + i % 3 * 8)) % 400;
      ctx.fillRect(sx, sy, 3, 3);
    }
  } else { // market (and any unknown stage falls back to market decor)
    ctx.fillStyle = '#7a4a2b'; // market stalls
    for (let i = 0; i < 3; i++) {
      const x = 120 + i * 420;
      ctx.fillRect(x, 260, 150, 140);
      ctx.fillStyle = i === 1 ? '#e84a5f' : '#f2a541';
      ctx.beginPath(); ctx.moveTo(x - 14, 262); ctx.lineTo(x + 75, 210); ctx.lineTo(x + 164, 262); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a4a2b';
    }
    ctx.fillStyle = 'rgba(120,200,255,0.5)'; // water shimmer
    for (let i = 0; i < 6; i++) ctx.fillRect(60 + i * 200, 360 + (i % 2) * 14, 90, 4);
  }

  // ground
  const g = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
  g.addColorStop(0, p.groundTop); g.addColorStop(1, p.ground);
  ctx.fillStyle = g; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = p.accent; ctx.fillRect(0, FLOOR_Y, W, 4);
  if (stageState.slippery || id === 'shrine') { // icy sheen
    ctx.fillStyle = 'rgba(200,230,255,0.25)'; ctx.fillRect(0, FLOOR_Y + 6, W, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 8; i++) ctx.fillRect(90 + i * 150, FLOOR_Y + 26, 60, 3);
  }
}

// ---------- hazards ----------
function drawHazards(ctx, stageState, t) {
  const zones = stageState.zones || [];
  const kind = stageState.def.hazard && stageState.def.hazard.kind;
  for (const z of zones) {
    const cx = z.x + z.w / 2;
    if (z.state === 'warn') {
      const flash = 0.45 + 0.4 * Math.sin(t * 14);
      ctx.fillStyle = 'rgba(255,60,40,' + flash + ')';
      ctx.fillRect(z.x, FLOOR_Y - 6, z.w, 6);
      ctx.strokeStyle = 'rgba(255,220,60,' + (0.6 + 0.4 * Math.sin(t * 14)) + ')';
      ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.strokeRect(z.x + 2, FLOOR_Y - 90, z.w - 4, 90); ctx.setLineDash([]);
      text(ctx, '!', cx, FLOOR_Y - 104, 30, '#ffd23f');
    } else if (z.state === 'active') {
      if (kind === 'lava') {
        const grad = ctx.createLinearGradient(0, FLOOR_Y - 150, 0, FLOOR_Y);
        grad.addColorStop(0, '#ffe14d'); grad.addColorStop(0.5, '#ff7a1a'); grad.addColorStop(1, '#e83a10');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(z.x, FLOOR_Y);
        for (let i = 0; i <= 6; i++) {
          const px = z.x + (z.w / 6) * i;
          const py = FLOOR_Y - 110 - Math.sin(t * 9 + i * 1.7) * 22 - (i % 2) * 18;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(z.x + z.w, FLOOR_Y); ctx.closePath(); ctx.fill();
      } else if (kind === 'boulder') {
        const by = z.y !== undefined ? z.y : FLOOR_Y - 60 - Math.max(0, 1 - z.t) * 200;
        ctx.fillStyle = '#6b6258';
        ctx.beginPath(); ctx.arc(cx, by, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a8074';
        ctx.beginPath(); ctx.arc(cx - 10, by - 10, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,60,40,0.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx, by - 46); ctx.lineTo(cx, by + 46); ctx.stroke();
      } else if (kind === 'wind') {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const wy = 120 + i * 52;
          const off = ((t * 320 + i * 90) % 1320) - 20;
          ctx.beginPath(); ctx.moveTo(off, wy);
          ctx.lineTo(off + 90, wy); ctx.moveTo(off + 70, wy - 10); ctx.lineTo(off + 90, wy); ctx.lineTo(off + 70, wy + 10);
          ctx.stroke();
        }
      } else if (kind === 'wave') {
        ctx.fillStyle = 'rgba(40,140,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(z.x, FLOOR_Y + 4);
        for (let i = 0; i <= 8; i++) {
          ctx.lineTo(z.x + (z.w / 8) * i, FLOOR_Y - 26 - Math.sin(t * 8 + i) * 12);
        }
        ctx.lineTo(z.x + z.w, FLOOR_Y + 76); ctx.lineTo(z.x, FLOOR_Y + 76); ctx.closePath(); ctx.fill();
      } else if (kind === 'bolt') {
        // jagged lightning bolt from the sky to the floor + glow
        ctx.fillStyle = 'rgba(200,170,255,0.35)';
        ctx.beginPath(); ctx.ellipse(cx, FLOOR_Y - 4, z.w / 2 + 24, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        ctx.beginPath();
        let bx = cx + (prand(Math.floor(t * 12)) - 0.5) * 30;
        ctx.moveTo(bx, 0);
        for (let yy = 40; yy <= FLOOR_Y; yy += 55) {
          bx += (prand(yy + Math.floor(t * 12)) - 0.5) * 70;
          ctx.lineTo(bx, yy);
        }
        ctx.stroke();
        ctx.strokeStyle = '#b78cff'; ctx.lineWidth = 2;
        ctx.beginPath();
        bx = cx;
        ctx.moveTo(bx, 0);
        for (let yy = 40; yy <= FLOOR_Y; yy += 55) {
          bx += (prand(yy + 3 + Math.floor(t * 12)) - 0.5) * 70;
          ctx.lineTo(bx, yy);
        }
        ctx.stroke();
      }
    }
  }
}

// ---------- fighters ----------
function fighterDims(f) {
  const wide = f.id === 'bram' ? 66 : f.id === 'yuki' ? 46 : 52;
  const tall = f.id === 'yuki' ? 118 : f.id === 'bram' ? 104 : 112;
  return { w: wide, h: tall };
}

export function drawFighter(ctx, f, t, scale = 1.28) {
  const def = f.def, d = fighterDims(f);
  const fx = f.x, fy = f.y;
  const dir = f.facing >= 0 ? 1 : -1;
  // shadow (scaled to the bigger sprite)
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(fx, FLOOR_Y + 6, 44, 7, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);
  const st = f.state;
  if (st === 'down' || st === 'ko') { // lying flat
    ctx.rotate(dir * Math.PI / 2 * 0.92);
    ctx.translate(0, -d.h * 0.32);
  } else {
    if (st === 'hitstun') ctx.rotate(-dir * 0.22);
    if (st === 'jump') ctx.rotate(dir * 0.08);
  }
  const crouch = f.crouching && st !== 'down' && st !== 'ko';
  const bob = st === 'idle' ? Math.sin(t * 3 + fx * 0.01) * 2 : 0;
  const sy = crouch ? 0.72 : 1;
  ctx.scale(1, sy);
  const h = d.h + bob * 0.2, w = d.w;
  const top = -h;
  const lunge = st === 'attack' ? Math.sin(Math.min(1, (f.moveT || 0) * 4)) * 14 : 0;
  ctx.translate(dir * lunge, bob);

  const body = def.color, dark = shade(body, -40), accent = def.accent || '#ffffff';
  // legs
  ctx.strokeStyle = dark; ctx.lineWidth = 9; ctx.lineCap = 'round';
  const walkSwing = st === 'walk' ? Math.sin(t * 10) * 12 : 0;
  const jumpTuck = st === 'jump' ? 14 : 0;
  ctx.beginPath(); ctx.moveTo(-6, -46); ctx.lineTo(-14 - walkSwing, -jumpTuck); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -46); ctx.lineTo(14 + walkSwing, -jumpTuck); ctx.stroke();
  // torso
  ctx.fillStyle = body;
  if (f.id === 'bram') { rr(ctx, -w / 2, top + 26, w, 52, 12); ctx.fill(); }
  else if (f.id === 'yuki') { // robe
    ctx.beginPath(); ctx.moveTo(-w / 2 + 4, top + 24); ctx.lineTo(w / 2 - 4, top + 24);
    ctx.lineTo(w / 2 + 6, -44); ctx.lineTo(-w / 2 - 6, -44); ctx.closePath(); ctx.fill();
  } else { rr(ctx, -w / 2 + 6, top + 24, w - 12, 54, 10); ctx.fill(); }
  // belt / sash
  ctx.fillStyle = accent; ctx.fillRect(-w / 2 + 4, -52, w - 8, 7);
  // arms — pose by state / move. The move kind is found by reference
  // equality against the fighter def's move table (the engine stores the
  // move def object itself on f.move); the name regexes are a fallback.
  const mv = f.def.moves || {};
  let moveKey = '';
  if (f.move) {
    if (f.move === mv.light) moveKey = 'light';
    else if (f.move === mv.heavy) moveKey = 'heavy';
    else if (f.move === mv.launcher) moveKey = 'launcher';
    else if (f.move === mv.sweep) moveKey = 'sweep';
    else if (f.move === mv.projectile) moveKey = 'projectile';
    else if (f.move === mv.super) moveKey = 'super';
    else if (typeof f.move === 'string') moveKey = f.move;
    else if (f.move.name) {
      const n = f.move.name;
      if (/sweep/i.test(n)) moveKey = 'sweep';
      else if (/launch/i.test(n)) moveKey = 'launcher';
      else if (/ball|shot|blade|jet|bolt|project/i.test(n)) moveKey = 'projectile';
      else if (/rush|dance|fall|whiteout|surge|tide/i.test(n)) moveKey = 'super';
      else if (/heavy|cross|slam/i.test(n)) moveKey = 'heavy';
      else moveKey = 'light';
    }
  }
  ctx.strokeStyle = body; ctx.lineWidth = 8;
  const armY = top + 38;
  if (st === 'throw') { // grab: both arms reach forward to seize the foe
    ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 40, armY - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, armY + 6); ctx.lineTo(dir * 38, armY + 10); ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(dir * 44, armY - 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(dir * 42, armY + 10, 6, 0, Math.PI * 2); ctx.fill();
  } else if (st === 'block' || f.blocking) { // guard up in front
    ctx.beginPath(); ctx.moveTo(-4, armY); ctx.lineTo(dir * 26, armY - 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, armY + 4); ctx.lineTo(dir * 24, armY + 12); ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(dir * 26, armY - 2, 16, -1.2, 1.2); ctx.stroke();
  } else if (st === 'attack') {
    if (moveKey === 'sweep') {
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(dir * 44, -8); ctx.stroke(); // low leg sweep
    } else if (moveKey === 'launcher') {
      ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 10, armY - 46); ctx.stroke(); // uppercut
    } else if (moveKey === 'projectile') {
      ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 40, armY - 4); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(dir * 52, armY - 4, 10, 0, Math.PI * 2); ctx.fill();
    } else if (moveKey === 'super') {
      ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 16, armY - 50); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 30, armY + 6); ctx.stroke();
    } else { // light / heavy punch
      const reach = moveKey === 'heavy' ? 46 : 36;
      ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * reach, armY - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, armY + 6); ctx.lineTo(dir * 18, armY + 16); ctx.stroke();
    }
  } else if (st === 'hitstun') {
    ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(-dir * 22, armY - 18); ctx.stroke();
  } else if (st === 'win') {
    ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 8, armY - 52); ctx.stroke(); // raised fist
    ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(-dir * 20, armY + 10); ctx.stroke();
  } else { // idle / walk / jump guard
    ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * 20, armY + 2 + Math.sin(t * 3) * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, armY + 4); ctx.lineTo(dir * 14, armY + 18); ctx.stroke();
  }
  // head
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(dir * 4, top + 12, 13, 0, Math.PI * 2); ctx.fill();
  // eyes
  ctx.fillStyle = '#222';
  ctx.fillRect(dir * 4 + dir * 4 - 2, top + 9, 3, 4);
  // fighter-specific hair / accents
  if (f.id === 'kessa') { // flame hair
    ctx.fillStyle = '#ff5a1a';
    ctx.beginPath(); ctx.moveTo(dir * 4 - 12, top + 8);
    ctx.lineTo(dir * 4 - 4, top - 16); ctx.lineTo(dir * 4 + 2, top - 4);
    ctx.lineTo(dir * 4 + 8, top - 18); ctx.lineTo(dir * 4 + 14, top + 4); ctx.closePath(); ctx.fill();
  } else if (f.id === 'rin') { // scarf flowing back
    ctx.fillStyle = '#0fd6c0';
    ctx.beginPath(); ctx.moveTo(-dir * 6, top + 22);
    ctx.lineTo(-dir * 46 - Math.sin(t * 6) * 6, top + 16 + Math.sin(t * 5) * 4);
    ctx.lineTo(-dir * 44, top + 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#123a3a'; ctx.beginPath(); ctx.arc(dir * 4, top + 10, 14, Math.PI, Math.PI * 2); ctx.fill();
  } else if (f.id === 'bram') { // stone pauldrons + beard
    ctx.fillStyle = '#8a8074';
    ctx.beginPath(); ctx.arc(-w / 2 + 4, top + 30, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w / 2 - 4, top + 30, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c9a8'; ctx.fillRect(dir * 4 - 4, top + 20, 12, 10);
  } else if (f.id === 'yuki') { // hood + snowflake pin
    ctx.fillStyle = '#e8f2ff';
    ctx.beginPath(); ctx.arc(dir * 4, top + 10, 16, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillStyle = '#7ec8ff'; ctx.beginPath(); ctx.arc(dir * 4 - 10, top + 34, 4, 0, Math.PI * 2); ctx.fill();
  } else if (f.id === 'zia') { // spiky hair + sparks
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(dir * 4 - 10 + i * 9, top + 6);
      ctx.lineTo(dir * 4 - 6 + i * 9, top - 14 - (i % 2) * 6); ctx.lineTo(dir * 4 - 2 + i * 9, top + 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(dir * 30 + Math.sin(t * 8) * 4, top + 40, 3, 0, Math.PI * 2); ctx.fill();
  } else if (f.id === 'mira') { // wave hair + trident mark
    ctx.fillStyle = '#2fd6a8';
    ctx.beginPath(); ctx.arc(dir * 4, top + 8, 14, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(dir * 4 - 14, top + 8);
    ctx.quadraticCurveTo(dir * 4 - 22, top + 26, dir * 4 - 10, top + 30);
    ctx.lineTo(dir * 4 - 4, top + 12); ctx.closePath(); ctx.fill();
  } else if (f.id === 'kaito') { // storm headband + wind sash
    ctx.fillStyle = '#d9ccff';
    ctx.fillRect(dir * 4 - 12, top + 2, 26, 5);
    ctx.beginPath(); ctx.moveTo(-dir * 8, top + 4);
    ctx.lineTo(-dir * 40 - Math.sin(t * 7) * 5, top - 2 + Math.sin(t * 6) * 3);
    ctx.lineTo(-dir * 38, top + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5cf6';
    ctx.beginPath(); ctx.arc(dir * 4, top + 10, 13, Math.PI, Math.PI * 2); ctx.fill();
  } else if (f.id === 'luna') { // dark hood + crescent pin
    ctx.fillStyle = '#2b1030';
    ctx.beginPath(); ctx.arc(dir * 4, top + 10, 16, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    ctx.strokeStyle = '#ffc2dd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dir * 4 - 8, top + 34, 6, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#e84393';
    ctx.beginPath(); ctx.arc(dir * 4 + 10, top + 2, 3, 0, Math.PI * 2); ctx.fill();
  }
  // super aura
  if (st === 'attack' && moveKey === 'super') {
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 12);
    ctx.beginPath(); ctx.arc(0, -h / 2, 62 + Math.sin(t * 8) * 5, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // frozen: blue tint + ice crystals
  if (st === 'frozen') {
    ctx.fillStyle = 'rgba(140,210,255,0.55)';
    rr(ctx, -w / 2 - 4, top - 8, w + 8, h + 8, 12); ctx.fill();
    ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ix = -w / 2 + 8 + i * 18, iy = top + 20 + i * 22;
      ctx.beginPath(); ctx.moveTo(ix - 7, iy); ctx.lineTo(ix + 7, iy);
      ctx.moveTo(ix, iy - 7); ctx.lineTo(ix, iy + 7); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- projectiles ----------
function drawProjectiles(ctx, m, t) {
  const list = m.projectiles || [];
  for (const pr of list) {
    const col = pr.color || (pr.owner === 2 ? '#ff5a5a' : '#ffd23f');
    const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, 26);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pr.x, pr.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(pr.x, pr.y, 10 + Math.sin(t * 16) * 2, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- HUD ----------
function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back || '#1a1a22'; rr(ctx, x, y, w, h, 4); ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 0) { ctx.fillStyle = fill; rr(ctx, x + 2, y + 2, fw, h - 4, 3); ctx.fill(); }
}
function drawHUD(ctx, m, t) {
  const p1 = m.p1, p2 = m.p2;
  // P1 (left) health
  text(ctx, (p1.def ? p1.def.name : 'P1').toUpperCase(), 24, 26, 20, '#ffffff', 'left');
  text(ctx, 'P1', 24, 52, 13, '#7ec8ff', 'left');
  bar(ctx, 24, 60, 500, 22, p1.hp / (p1.maxHp || 100), p1.hp > 30 ? '#ffcf3f' : '#ff3b30');
  // P1 super + stamina
  text(ctx, 'SUPER', 24, 96, 11, '#c9a7ff', 'left');
  bar(ctx, 70, 90, 300, 10, (p1.super || 0) / 100, p1.super >= 100 ? '#b26bff' : '#7a4fd0');
  if (p1.super >= 100) text(ctx, 'READY!', 380, 96, 12, '#e6ccff', 'left');
  text(ctx, 'STAMINA', 24, 114, 11, '#9fe8c9', 'left');
  bar(ctx, 70, 108, 300, 6, (p1.stamina === undefined ? 100 : p1.stamina) / 100, '#2fd6a8');
  // P2 (right) health — bar drains right-to-left
  const name2 = (p2.def ? p2.def.name : 'P2').toUpperCase();
  text(ctx, name2, 1256, 26, 20, '#ffffff', 'right');
  text(ctx, 'P2', 1256, 52, 13, '#ff9a9a', 'right');
  const frac2 = p2.hp / (p2.maxHp || 100);
  ctx.fillStyle = '#1a1a22'; rr(ctx, 756, 60, 500, 22, 4); ctx.fill();
  const fw2 = Math.max(0, Math.min(1, frac2)) * 496;
  if (fw2 > 0) { ctx.fillStyle = p2.hp > 30 ? '#ffcf3f' : '#ff3b30'; rr(ctx, 1256 - 2 - fw2, 62, fw2, 18, 3); ctx.fill(); }
  text(ctx, 'SUPER', 1256, 96, 11, '#c9a7ff', 'right');
  bar(ctx, 910, 90, 300, 10, (p2.super || 0) / 100, p2.super >= 100 ? '#b26bff' : '#7a4fd0');
  if (p2.super >= 100) text(ctx, 'READY!', 900, 96, 12, '#e6ccff', 'right');
  text(ctx, 'STAMINA', 1256, 114, 11, '#9fe8c9', 'right');
  bar(ctx, 910, 108, 300, 6, (p2.stamina === undefined ? 100 : p2.stamina) / 100, '#2fd6a8');
  // timer centre
  ctx.fillStyle = 'rgba(10,10,16,0.85)'; rr(ctx, 590, 44, 100, 56, 8); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; rr(ctx, 590, 44, 100, 56, 8); ctx.stroke();
  text(ctx, String(Math.max(0, Math.ceil(m.timer || 0))), 640, 73, 34, '#ffffff');
  // round-win pips
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = (p1.wins || 0) > i ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(600 + i * 18, 112, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = (p2.wins || 0) > i ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(680 - i * 18, 112, 7, 0, Math.PI * 2); ctx.fill();
  }
  // combo counters
  if ((p1.combo || 0) >= 2) {
    text(ctx, p1.combo + ' HITS!', 200, 160, 30, '#ffd23f');
    text(ctx, 'COMBO', 200, 188, 13, '#ffffff');
  }
  if ((p2.combo || 0) >= 2) {
    text(ctx, p2.combo + ' HITS!', 1080, 160, 30, '#ffd23f');
    text(ctx, 'COMBO', 1080, 188, 13, '#ffffff');
  }
  // stage + mode line
  const stageName = m.stage && m.stage.name ? m.stage.name : (m.stageState && m.stageState.def ? m.stageState.def.name : '');
  text(ctx, stageName + (m.mode ? '  ·  ' + m.mode.toUpperCase() : ''), 640, 140, 13, 'rgba(255,255,255,0.65)');
}

// ---------- floaters ----------
function drawFloaters(ctx, m) {
  for (const fl of m.floaters || []) {
    const a = Math.max(0, 1 - (fl.t || 0) / (fl.life || 1));
    ctx.globalAlpha = a;
    text(ctx, fl.text, fl.x, fl.y - (fl.t || 0) * 34, 26, fl.color || '#ffffff');
    ctx.globalAlpha = 1;
  }
}

// ---------- banners ----------
function banner(ctx, big, small, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 150, W, 110);
  text(ctx, big, 640, 195, 64, color || '#ffd23f');
  if (small) text(ctx, small, 640, 240, 22, '#ffffff');
}

// ---------- main fight draw ----------
export function drawMatch(ctx, m, t) {
  ctx.save();
  if (m.shake > 0.2) {
    const s = Math.min(10, m.shake);
    ctx.translate((prand(t * 60) - 0.5) * s, (prand(t * 60 + 7) - 0.5) * s);
  }
  drawStageBackground(ctx, m.stageState, t);
  drawHazards(ctx, m.stageState, t);
  drawProjectiles(ctx, m, t);
  drawFighter(ctx, m.p2, t);
  drawFighter(ctx, m.p1, t);
  drawFloaters(ctx, m);
  ctx.restore();
  drawHUD(ctx, m, t);

  if (m.phase === 'intro') {
    if ((m.phaseT || 0) < 0.9) banner(ctx, 'ROUND ' + (m.round || 1), 'Get ready…');
    else banner(ctx, 'FIGHT!', '', '#ff5a3c');
  } else if (m.phase === 'roundEnd') {
    const w = m.roundWinner === 1 ? m.p1 : m.roundWinner === 2 ? m.p2 : null;
    const ko = (m.p1.hp <= 0 || m.p2.hp <= 0);
    banner(ctx, ko ? 'K.O.!' : 'TIME UP!', w ? (w.def ? w.def.name : 'Player ' + m.roundWinner) + ' takes the round' : 'Draw round', '#ff3b30');
  } else if (m.phase === 'matchEnd') {
    const w = m.winner === 1 ? m.p1 : m.winner === 2 ? m.p2 : null;
    const wName = w && w.def ? w.def.name.toUpperCase() : 'PLAYER ' + m.winner;
    const champ = m.mode === 'arcade' && m.winner === 1;
    banner(ctx, wName + ' WINS!', champ ? 'EMBER CHAMPION' : 'P' + m.winner + ' WINS THE MATCH', '#ffd23f');
  }
  // paused hint
  if (m.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', 640, 220, 48, '#ffffff');
    text(ctx, 'P to resume  ·  H for move list  ·  Esc for title', 640, 268, 18, '#cccccc');
  }
}
