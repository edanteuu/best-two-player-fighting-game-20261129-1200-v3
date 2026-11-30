// screens.js — title, mode select, fighter/stage select, results, feats, help.
// All screens are 1280x480, drawn in code. Click helpers share geometry with
// the draw functions so a click lands exactly on the button that is drawn.
import { FIGHTERS } from './fighters.js';
import { STAGES } from './stages.js';
import { drawFighter } from './render.js';

const W = 1280, H = 480;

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
function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
function bg(ctx, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function hover(ctx, mouse, r, fill, border) {
  const hot = mouse && inRect(mouse.x, mouse.y, r);
  ctx.fillStyle = hot ? fill : 'rgba(255,255,255,0.06)';
  rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
  ctx.strokeStyle = hot ? (border || '#ffd23f') : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = hot ? 3 : 1.5; rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
  return hot;
}
function moveName(mv) { return typeof mv === 'string' ? mv : (mv && mv.name) || ''; }
function fighterList() { return Array.isArray(FIGHTERS) ? FIGHTERS : Object.values(FIGHTERS); }
function stageList() { return Array.isArray(STAGES) ? STAGES : Object.values(STAGES); }

// ---------- geometry (shared by draw + click) ----------
export const MODE_CARDS = [
  { x: 40, y: 150, w: 290, h: 150 },
  { x: 350, y: 150, w: 290, h: 150 },
  { x: 660, y: 150, w: 290, h: 150 },
  { x: 970, y: 150, w: 290, h: 150 },
];
export const DIFF_BTNS = [
  { x: 362, y: 318, w: 84, h: 40 },
  { x: 458, y: 318, w: 84, h: 40 },
  { x: 554, y: 318, w: 84, h: 40 },
];
export const FIGHTER_CARDS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: 10 + i * 158, y: 118, w: 150, h: 300 }));
export const STAGE_CARDS = [0, 1, 2, 3, 4, 5].map(i => ({ x: 8 + i * 211, y: 150, w: 200, h: 190 }));
export const TITLE_BTN = { x: 490, y: 330, w: 300, h: 64 };
export const RESULTS_BTNS = {
  rematch: { x: 290, y: 380, w: 200, h: 56 },
  title: { x: 540, y: 380, w: 200, h: 56 },
  feats: { x: 790, y: 380, w: 200, h: 56 },
};
export const FEATS_BACK = { x: 540, y: 410, w: 200, h: 48 };

// ---------- title ----------
export function drawTitle(ctx, t, mouse) {
  bg(ctx, '#1a0a12', '#2b0f1e');
  // ember particles drifting up
  for (let i = 0; i < 26; i++) {
    const ex = (i * 97 + t * 12) % 1280;
    const ey = 480 - ((i * 61 + t * (26 + i % 4 * 8)) % 480);
    ctx.fillStyle = 'rgba(255,' + (120 + i % 3 * 40) + ',40,' + (0.25 + (i % 5) * 0.1) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'EMBER CLASH', 640, 130, 84, '#ffd23f');
  text(ctx, 'Tournament of the Four Winds', 640, 195, 28, '#ffb08a');
  text(ctx, 'A 2-player fighting game  ·  8 fighters  ·  6 stages  ·  4 modes', 640, 240, 18, '#dddddd');
  const pulse = 0.65 + 0.35 * Math.sin(t * 4);
  hover(ctx, mouse, TITLE_BTN, 'rgba(255,210,63,0.25)', '#ffd23f');
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK TO START', 640, 362, 26, '#ffd23f');
  ctx.globalAlpha = 1;
  text(ctx, 'or press Enter  ·  H for controls', 640, 420, 15, '#aaaaaa');
}
export function clickTitle(x, y) { return inRect(x, y, TITLE_BTN) ? 'start' : null; }

// ---------- mode select ----------
const MODES = [
  { id: 'versus', name: 'VERSUS', desc: 'Local 2-player', sub: 'One keyboard, two fighters' },
  { id: 'cpu', name: 'VS CPU', desc: 'Fight the AI', sub: 'Easy / Normal / Hard' },
  { id: 'arcade', name: 'ARCADE LADDER', desc: 'Beat 7 rivals', sub: 'Become Ember Champion' },
  { id: 'training', name: 'TRAINING', desc: 'Patient dummy', sub: 'Live frame data' },
];
export function drawModeSelect(ctx, t, mouse, difficulty) {
  bg(ctx, '#0e1420', '#1c2438');
  text(ctx, 'CHOOSE A MODE', 640, 70, 44, '#ffffff');
  text(ctx, 'Click a card, then pick your fighter', 640, 112, 17, '#bbbbbb');
  MODES.forEach((md, i) => {
    const r = MODE_CARDS[i];
    hover(ctx, mouse, r, 'rgba(255,210,63,0.14)', '#ffd23f');
    text(ctx, md.name, r.x + r.w / 2, r.y + 42, 26, '#ffd23f');
    text(ctx, md.desc, r.x + r.w / 2, r.y + 82, 18, '#ffffff');
    text(ctx, md.sub, r.x + r.w / 2, r.y + 112, 14, '#aaaaaa');
  });
  if (difficulty !== undefined && difficulty !== null) {
    text(ctx, 'CPU DIFFICULTY', 495, 308, 13, '#bbbbbb', 'left');
    const labels = ['Easy', 'Normal', 'Hard'];
    const vals = ['easy', 'normal', 'hard'];
    DIFF_BTNS.forEach((r, i) => {
      const sel = difficulty === vals[i];
      ctx.fillStyle = sel ? '#ffd23f' : 'rgba(255,255,255,0.08)';
      rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = sel ? 3 : 1.5; rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.stroke();
      text(ctx, labels[i], r.x + r.w / 2, r.y + 21, 17, sel ? '#1a1a22' : '#ffffff');
    });
  }
  text(ctx, 'Esc — back to title', 640, 440, 15, '#888888');
}
export function clickMode(x, y) {
  for (let i = 0; i < DIFF_BTNS.length; i++) {
    if (inRect(x, y, DIFF_BTNS[i])) {
      return { action: 'difficulty', difficulty: ['easy', 'normal', 'hard'][i] };
    }
  }
  for (let i = 0; i < MODE_CARDS.length; i++) {
    if (inRect(x, y, MODE_CARDS[i])) return { action: 'mode', mode: MODES[i].id };
  }
  return null;
}

// ---------- fighter select ----------
export function drawFighterSelect(ctx, t, mouse, sel) {
  bg(ctx, '#120e1e', '#241a33');
  const who = sel.choosing === 1 ? 'PLAYER 1 — CHOOSE YOUR FIGHTER' : 'PLAYER 2 — CHOOSE YOUR FIGHTER';
  text(ctx, who, 640, 48, 32, sel.choosing === 1 ? '#7ec8ff' : '#ff9a9a');
  text(ctx, 'P1 pick: blue border  ·  P2 pick: red border  ·  click a card', 640, 84, 15, '#bbbbbb');
  const list = fighterList();
  list.forEach((f, i) => {
    const r = FIGHTER_CARDS[i];
    const hot = mouse && inRect(mouse.x, mouse.y, r);
    ctx.fillStyle = hot ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)';
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.lineWidth = 3;
    if (sel.p1 === i) { ctx.strokeStyle = '#4aa8ff'; rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke(); }
    if (sel.p2 === i) { ctx.strokeStyle = '#ff4a4a'; rr(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 12); ctx.stroke(); }
    if (sel.p1 !== i && sel.p2 !== i) { ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke(); }
    // colour swatch header
    ctx.fillStyle = f.color || '#888888'; rr(ctx, r.x + 6, r.y + 6, r.w - 12, 54, 8); ctx.fill();
    text(ctx, f.name.toUpperCase(), r.x + r.w / 2, r.y + 34, 18, '#ffffff');
    text(ctx, f.title || '', r.x + r.w / 2, r.y + 70, 13, '#ffcf9a');
    // mini fighter sprite (feet below the title line, head clear of it)
    // drawn slightly smaller than in a fight so it fits the card
    const fake = { id: f.id, def: f, x: r.x + r.w / 2, y: r.y + 204, facing: 1, state: 'idle', move: null, moveT: 0, crouching: false, blocking: false };
    ctx.save();
    ctx.translate(0, 0);
    drawFighter(ctx, fake, t, 0.95);
    ctx.restore();
    // move list (6 lines, kept inside the card)
    const mv = f.moves || {};
    const names = [mv.light, mv.heavy, mv.launcher, mv.sweep, mv.projectile, mv.super].map(moveName);
    const labels = ['Light', 'Heavy', 'Launcher', 'Sweep', 'Special', 'Super'];
    names.forEach((n, k) => {
      text(ctx, labels[k] + ': ' + n, r.x + r.w / 2, r.y + 222 + k * 14, 11, '#dddddd');
    });
    // P1/P2 pick badges as filled pills at the header's top corners,
    // above the name text so they never cover it (cards are narrower now)
    if (sel.p1 === i) {
      ctx.fillStyle = '#4aa8ff'; rr(ctx, r.x + 6, r.y + 4, 26, 18, 6); ctx.fill();
      text(ctx, 'P1', r.x + 19, r.y + 13, 11, '#ffffff');
    }
    if (sel.p2 === i) {
      ctx.fillStyle = '#ff4a4a'; rr(ctx, r.x + r.w - 32, r.y + 4, 26, 18, 6); ctx.fill();
      text(ctx, 'P2', r.x + r.w - 19, r.y + 13, 11, '#ffffff');
    }
  });
  text(ctx, 'Click a card to pick  ·  Esc to go back', 640, 448, 14, '#888888');
}
export function clickFighter(x, y) {
  for (let i = 0; i < FIGHTER_CARDS.length; i++) if (inRect(x, y, FIGHTER_CARDS[i])) return i;
  return null;
}

// ---------- stage select ----------
export function drawStageSelect(ctx, t, mouse, selStage) {
  bg(ctx, '#0e1a16', '#1d2f28');
  text(ctx, 'CHOOSE YOUR STAGE', 640, 70, 40, '#ffffff');
  text(ctx, 'Every stage has a live hazard — watch for the warning!', 640, 110, 16, '#bbbbbb');
  const list = stageList();
  list.forEach((s, i) => {
    const r = STAGE_CARDS[i];
    const hot = mouse && inRect(mouse.x, mouse.y, r);
    const sel = selStage === i;
    ctx.fillStyle = hot || sel ? 'rgba(255,210,63,0.16)' : 'rgba(255,255,255,0.05)';
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1.5; rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
    const p = s.palette || {};
    ctx.fillStyle = p.accent || '#888888'; rr(ctx, r.x + 6, r.y + 6, r.w - 12, 8, 4); ctx.fill();
    text(ctx, s.name.toUpperCase(), r.x + r.w / 2, r.y + 46, 19, '#ffffff');
    text(ctx, s.sub || '', r.x + r.w / 2, r.y + 74, 13, '#ffcf9a');
    const hz = s.hazard ? s.hazard.desc : '';
    wrapText(ctx, 'Hazard: ' + hz, r.x + 14, r.y + 104, r.w - 28, 15, '#dddddd', 19);
  });
  text(ctx, 'Click a stage to fight there  ·  Esc to go back', 640, 400, 15, '#888888');
}
function wrapText(ctx, s, x, y, maxW, size, color, lh) {
  const words = String(s).split(' ');
  let line = '', yy = y;
  ctx.font = 'bold ' + size + 'px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillStyle = color; ctx.fillText(line, x + maxW / 2, yy); line = wd; yy += lh; }
    else line = test;
  }
  if (line) { ctx.fillStyle = color; ctx.fillText(line, x + maxW / 2, yy); }
}
export function clickStage(x, y) {
  for (let i = 0; i < STAGE_CARDS.length; i++) if (inRect(x, y, STAGE_CARDS[i])) return i;
  return null;
}

// ---------- results ----------
export function drawResults(ctx, t, data) {
  bg(ctx, '#160a1a', '#2a1230');
  const win = data.winnerName || 'Player 1';
  text(ctx, win.toUpperCase() + ' WINS', 640, 90, 52, '#ffd23f');
  text(ctx, (data.mode || 'versus').toUpperCase() + '  ·  ' + (data.wins1 || 0) + ' — ' + (data.wins2 || 0), 640, 150, 22, '#ffffff');
  if (data.ladderProgress) text(ctx, 'Ladder: ' + data.ladderProgress, 640, 188, 18, '#9fe8c9');
  if (data.mode === 'arcade' && (data.wins1 || 0) >= (data.ladderTotal || 5)) text(ctx, 'EMBER CHAMPION!', 640, 222, 30, '#ff9a3c');
  const btns = [
    { r: RESULTS_BTNS.rematch, label: 'REMATCH' },
    { r: RESULTS_BTNS.title, label: 'TITLE' },
    { r: RESULTS_BTNS.feats, label: 'FEATS' },
  ];
  btns.forEach(b => {
    hover(ctx, null, b.r, 'rgba(255,210,63,0.2)', '#ffd23f');
    text(ctx, b.label, b.r.x + b.r.w / 2, b.r.y + 29, 20, '#ffffff');
  });
  text(ctx, 'Click a button or press Enter for rematch', 640, 350, 14, '#aaaaaa');
}
export function clickResults(x, y) {
  if (inRect(x, y, RESULTS_BTNS.rematch)) return 'rematch';
  if (inRect(x, y, RESULTS_BTNS.title)) return 'title';
  if (inRect(x, y, RESULTS_BTNS.feats)) return 'feats';
  return null;
}

// ---------- feats ----------
export function drawFeats(ctx, t, feats) {
  bg(ctx, '#0e1420', '#1c2438');
  text(ctx, 'FEATS', 640, 52, 40, '#ffd23f');
  const unlocked = (feats || []).filter(f => f.unlocked).length;
  text(ctx, unlocked + ' of ' + (feats || []).length + ' unlocked', 640, 92, 16, '#bbbbbb');
  const list = feats || [];
  const cols = 4, rows = Math.ceil(list.length / cols);
  list.forEach((f, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x = 20 + c * 315, y = 120 + r * 34;
    ctx.fillStyle = f.unlocked ? 'rgba(255,210,63,0.14)' : 'rgba(255,255,255,0.04)';
    rr(ctx, x, y, 300, 28, 6); ctx.fill();
    text(ctx, (f.unlocked ? '★ ' : '☆ ') + f.name, x + 12, y + 15, 14, f.unlocked ? '#ffd23f' : '#888888', 'left');
  });
  hover(ctx, null, FEATS_BACK, 'rgba(255,210,63,0.2)', '#ffd23f');
  text(ctx, 'BACK', FEATS_BACK.x + 100, FEATS_BACK.y + 25, 18, '#ffffff');
  text(ctx, 'Click BACK or press Esc', 640, 396, 13, '#888888');
}
export function clickFeats(x, y) { return inRect(x, y, FEATS_BACK) ? 'back' : null; }

// ---------- help ----------
export function drawHelp(ctx, t) {
  ctx.fillStyle = 'rgba(8,8,14,0.92)'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; rr(ctx, 190, 30, 900, 420, 14); ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 66, 34, '#ffd23f');
  text(ctx, 'PLAYER 1', 420, 116, 22, '#7ec8ff');
  text(ctx, 'PLAYER 2', 860, 116, 22, '#ff9a9a');
  const p1 = ['Move: A / D', 'Jump: W', 'Block: S', 'Light: F', 'Heavy: G', 'Special: H', 'Sweep: V', 'Launcher: B', 'Throw: T', 'Dash: Left Shift'];
  const p2 = ['Move: ← / →', 'Jump: ↑', 'Block: ↓', 'Light: , (comma)', 'Heavy: . (period)', 'Special: / (slash)', 'Sweep: M', 'Launcher: N', 'Throw: ; (semicolon)', 'Dash: Right Shift'];
  p1.forEach((s, i) => text(ctx, s, 420, 146 + i * 24, 16, '#ffffff'));
  p2.forEach((s, i) => text(ctx, s, 860, 146 + i * 24, 16, '#ffffff'));
  text(ctx, 'Special fires your projectile — with a full SUPER meter it fires your SUPER instead.', 640, 398, 15, '#ffcf9a');
  text(ctx, 'P pauses  ·  H closes this list  ·  Esc returns to the title', 640, 424, 15, '#bbbbbb');
}

// ---------- training panel ----------
export function drawTrainingPanel(ctx, lastMove) {
  ctx.fillStyle = 'rgba(10,10,16,0.85)'; rr(ctx, 940, 150, 320, 130, 10); ctx.fill();
  ctx.strokeStyle = '#2fd6a8'; ctx.lineWidth = 2; rr(ctx, 940, 150, 320, 130, 10); ctx.stroke();
  text(ctx, 'FRAME DATA', 1100, 168, 16, '#2fd6a8');
  if (!lastMove) {
    text(ctx, 'Land a hit to see frame data', 1100, 215, 15, '#ffffff');
    return;
  }
  text(ctx, lastMove.name || 'Move', 1100, 192, 18, '#ffffff');
  const d = lastMove;
  text(ctx, 'Startup ' + d.startup + '  ·  Active ' + d.active + '  ·  Recovery ' + d.recovery, 1100, 218, 14, '#dddddd');
  text(ctx, 'Reach ' + d.reach + '  ·  Damage ' + d.damage, 1100, 242, 14, '#dddddd');
}
