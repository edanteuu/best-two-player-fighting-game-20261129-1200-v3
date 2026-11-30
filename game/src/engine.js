// EMBER CLASH — engine.js
// Combat: hitboxes, rounds, timer, AI, hazards, projectiles.
// Canvas 1280x480, floor y = 400, arena x 40..1240.
// Fighter x = centre, y = feet. Frame data is in frames at 60fps.
// Determinism: one seeded mulberry32 RNG lives on the match (m.rng,
// seeded from opts.seed, default 12345); AI decisions and hazard timing
// in stages.js use their own seeded streams. No unseeded randomness here.
// No network, no imports beyond the sibling data modules.

import { FIGHTER_BY_ID, makeFighterState } from './fighters.js';
import { STAGE_BY_ID, createStageState, stepStage, FLOOR_Y } from './stages.js';

export const GRAVITY = 2400;
const BODY_W = 44;
const BODY_H = 110;
const ROUND_TIME = 60;
const INTRO_T = 1.2;
const ROUND_END_T = 2.2;

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptyInput() {
  return { left: false, right: false, down: false, jump: false, block: false, light: false, heavy: false, launcher: false, sweep: false, projectile: false, super: false, dash: false, throw: false };
}
// Throws are engine-level, not in a fighter's move table: an unblockable
// close-range grab that knocks the foe down. Same stats for every fighter.
export const THROW_DATA = { name: 'Throw', startup: 6, active: 2, recovery: 18, reach: 75, damage: 12 };
function pressed(now, prev, key) { return !!now[key] && !prev[key]; }
function frames(f) { return f / 60; }

export function moveFrameData(fighterId, moveKey) {
  const def = FIGHTER_BY_ID[fighterId];
  if (!def) throw new Error('unknown fighter: ' + fighterId);
  const m = def.moves[moveKey];
  if (!m) throw new Error('unknown move: ' + moveKey);
  return { startup: m.startup, active: m.active, recovery: m.recovery, reach: m.reach, damage: m.damage };
}

export function createMatch(p1Id, p2Id, stageId, opts = {}) {
  const mode = opts.mode || 'versus';
  const difficulty = opts.difficulty || 'normal';
  const seed = opts.seed === undefined ? 12345 : opts.seed;
  const stage = STAGE_BY_ID[stageId] || STAGE_BY_ID.foundry;
  const m = {
    mode, difficulty, seed,
    p1: makeFighterState(p1Id, 380, FLOOR_Y, 1),
    p2: makeFighterState(p2Id, 900, FLOOR_Y, -1),
    stage, stageState: createStageState(stage.id),
    timer: ROUND_TIME, round: 1,
    phase: 'intro', phaseT: 0, roundWinner: null, winner: null,
    events: [], floaters: [], shake: 0, hitstop: 0, slowmo: 0,
    projectiles: [], rngState: seed >>> 0,
    prev1: emptyInput(), prev2: emptyInput(),
  };
  m.rng = makeRng(seed);
  return m;
}

function resetRound(m) {
  const keepWins1 = m.p1.wins, keepWins2 = m.p2.wins;
  m.p1 = makeFighterState(m.p1.id, 380, FLOOR_Y, 1);
  m.p2 = makeFighterState(m.p2.id, 900, FLOOR_Y, -1);
  m.p1.wins = keepWins1; m.p2.wins = keepWins2;
  m.projectiles = [];
  m.stageState = createStageState(m.stage.id);
  m.timer = ROUND_TIME;
  m.phase = 'intro'; m.phaseT = 0; m.roundWinner = null;
  m.hitstop = 0; m.slowmo = 0;
}

function endRound(m, winnerF, reason) {
  if (m.phase !== 'fight') return;
  m.phase = 'roundEnd'; m.phaseT = 0;
  m.roundWinner = winnerF ? winnerF.id : null;
  if (winnerF) {
    winnerF.wins += 1;
    m.events.push({ type: 'round', winner: winnerF.id, round: m.round, reason });
    if (winnerF.hp === 100) m.events.push({ type: 'feat', feat: 'perfect' });
  } else {
    m.events.push({ type: 'round', winner: null, round: m.round, reason: 'draw' });
  }
  m.projectiles = [];
}

function applyHit(m, att, foe, move, isProjectile) {
  // Blocking: foe holds block, faces the attacker, stays grounded.
  // Sweeps beat block (low, unblockable); everything else chips.
  const foeFacingAtt = (foe.x - att.x) * foe.facing < 0 || Math.abs(foe.x - att.x) < 10;
  const isSweep = move === att.def.moves.sweep;
  if (foe.blocking && foe.onGround && foeFacingAtt && !isSweep && foe.frozenT <= 0 && foe.hitstun <= 0) {
    const chip = Math.max(1, Math.ceil(move.damage * 0.2));
    foe.hp = Math.max(0, foe.hp - chip);
    foe.blockstun = 0.18;
    foe.vx = att.facing * 160;
    att.super = Math.min(100, att.super + 2);
    m.floaters.push({ x: foe.x, y: foe.y - 135, text: 'BLOCK', color: '#9fd8ef', t: 0, life: 0.7 });
    m.events.push({ type: 'block', by: att.id, target: foe.id, chip });
    m.hitstop = Math.max(m.hitstop, 0.04);
    m.shake = Math.max(m.shake, 2);
    return 'blocked';
  }

  const counter = foe.state === 'attack' && foe.move && foe.moveT < frames(foe.move.startup + foe.move.active);
  let damage = move.damage;
  if (counter) damage = Math.round(damage * 1.25);
  foe.hp = Math.max(0, foe.hp - damage);
  att.super = Math.min(100, att.super + damage * 0.9 + 4);
  foe.super = Math.min(100, foe.super + damage * 0.45);

  // Combo: a hit landing while the previous combo is still live extends it.
  if (att.comboT > 0) att.combo += 1; else att.combo = 1;
  att.comboT = 1.4;
  if (att.combo >= 2) m.events.push({ type: 'combo', by: att.id, count: att.combo });

  const w = foe.def.weight || 1;
  foe.vx = (att.facing * move.knockback) / w;
  if (move.launch) { foe.vy = -move.launch; foe.onGround = false; }
  else if (!foe.onGround) { foe.vy = Math.min(foe.vy, -170); }

  if (isSweep) {
    foe.knockedDown = true; foe.state = 'knockedDown'; foe.stateT = 0;
    foe.hitstun = 0; foe.vy = 0; foe.onGround = true;
  } else {
    foe.hitstun = Math.min(0.5, 0.3 + damage * 0.008);
    foe.state = 'hitstun';
  }
  if (move.freeze) {
    foe.frozenT = move.freeze;
    m.events.push({ type: 'freeze', by: att.id, target: foe.id, duration: move.freeze });
    m.floaters.push({ x: foe.x, y: foe.y - 160, text: 'FROZEN!', color: '#bfe9ff', t: 0, life: 1.0 });
  }
  m.floaters.push({ x: foe.x, y: foe.y - 130, text: '' + damage, color: counter ? '#ffd23f' : '#ffffff', t: 0, life: 0.9 });
  if (counter) {
    m.events.push({ type: 'counter', by: att.id, target: foe.id, damage });
    m.floaters.push({ x: foe.x, y: foe.y - 160, text: 'COUNTER!', color: '#ffd23f', t: 0, life: 0.9 });
  }
  m.events.push({ type: 'hit', by: att.id, target: foe.id, damage, move: move.name, counter, projectile: !!isProjectile });
  m.hitstop = Math.max(m.hitstop, move === att.def.moves.super ? 0.12 : 0.07);
  m.shake = Math.max(m.shake, move === att.def.moves.super ? 9 : 4);
  return counter ? 'counter' : 'hit';
}

function startMove(m, att, moveKey) {
  const move = att.def.moves[moveKey];
  if (!move || att.state === 'attack') return false;
  if (moveKey === 'super') {
    if (att.super < 100) return false;
    att.super = 0;
    m.events.push({ type: 'super', by: att.id, move: move.name });
    m.floaters.push({ x: att.x, y: att.y - 160, text: move.name.toUpperCase() + '!', color: att.def.accent, t: 0, life: 1.1 });
    m.shake = Math.max(m.shake, 6);
  } else if (moveKey === 'projectile') {
    if (att.super >= 100) return startMove(m, att, 'super');
    if (att.stamina < move.stamina) return false;
    att.stamina -= move.stamina;
  } else if (att.stamina < (move.stamina || 0)) {
    return false;
  } else {
    att.stamina -= move.stamina || 0;
  }
  att.state = 'attack'; att.stateT = 0; att.move = move; att.moveT = 0; att.hasHit = false;
  att.blocking = false;
  return true;
}

function tryMeleeHit(m, att, foe) {
  if (att.hasHit || !att.move) return;
  const move = att.move;
  if (move === att.def.moves.projectile) return; // projectiles spawn instead
  const dx = (foe.x - att.x) * att.facing;
  const verticalOk = Math.abs(foe.y - att.y) < 160;
  if (dx > -30 && dx < move.reach + 24 && verticalOk && foe.hp > 0) {
    att.hasHit = true;
    applyHit(m, att, foe, move, false);
  }
}

function spawnProjectile(m, att) {
  const move = att.def.moves.projectile;
  m.projectiles.push({
    x: att.x + att.facing * 40, y: att.y - 72,
    vx: att.facing * (move.projectileSpeed || 520),
    owner: att.id, damage: move.damage, move, ownerF: att,
  });
}

function tryThrow(m, att, foe) {
  // Unblockable grab: only at close range, both fighters grounded.
  // On a hit the foe is thrown down; on a whiff the attacker is briefly
  // exposed (the 'throw' state below). Throws never hit a frozen or
  // already-down foe.
  att.state = 'throw'; att.stateT = 0;
  const dx = Math.abs(foe.x - att.x);
  if (foe.hp <= 0 || foe.frozenT > 0 || foe.knockedDown || !foe.onGround || !att.onGround || dx > THROW_DATA.reach) {
    return false;
  }
  foe.hp = Math.max(0, foe.hp - THROW_DATA.damage);
  att.super = Math.min(100, att.super + 8);
  foe.vx = att.facing * 260;
  foe.vy = -180; foe.onGround = false;
  foe.knockedDown = true; foe.state = 'knockedDown'; foe.stateT = 0;
  foe.hitstun = 0;
  m.floaters.push({ x: foe.x, y: foe.y - 140, text: 'THROW!', color: '#ff9a3c', t: 0, life: 0.9 });
  m.floaters.push({ x: foe.x, y: foe.y - 110, text: '-' + THROW_DATA.damage, color: '#ffffff', t: 0, life: 0.9 });
  m.events.push({ type: 'throw', by: att.id, target: foe.id, damage: THROW_DATA.damage });
  m.events.push({ type: 'hit', by: att.id, target: foe.id, damage: THROW_DATA.damage, move: 'Throw', counter: false, projectile: false });
  m.hitstop = Math.max(m.hitstop, 0.08);
  m.shake = Math.max(m.shake, 5);
  return true;
}

function updateFighter(m, f, foe, input, prev, dt) {
  // Frozen: locked in place, timer ticks down.
  if (f.frozenT > 0) {
    f.frozenT -= dt;
    f.vx *= 0.8;
    f.x += f.vx * dt;
    if (f.frozenT <= 0) { f.state = 'idle'; }
    return;
  }
  if (f.knockedDown) {
    f.stateT += dt;
    f.vx *= 0.86;
    f.x += f.vx * dt;
    if (f.stateT >= 0.9) { f.knockedDown = false; f.state = 'idle'; f.stateT = 0; }
    return;
  }
  if (f.state === 'throw') {
    // Grab animation: brief recovery whether the throw hit or whiffed.
    f.stateT += dt;
    if (f.stateT >= 0.3) { f.state = 'idle'; f.stateT = 0; }
    return;
  }
  if (f.hitstun > 0) {
    f.hitstun -= dt;
    f.x += f.vx * dt;
    f.vx *= 0.88;
    if (!f.onGround) { f.vy += GRAVITY * dt; f.y += f.vy * dt; if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; } }
    if (f.hitstun <= 0 && f.state === 'hitstun') f.state = 'idle';
    return;
  }
  if (f.blockstun > 0) {
    f.blockstun -= dt;
    f.x += f.vx * dt; f.vx *= 0.88;
    if (f.blockstun <= 0) f.state = 'idle';
    return;
  }

  // Attacking: advance the move, check the active window once.
  if (f.state === 'attack' && f.move) {
    f.moveT += dt;
    const mv = f.move;
    const total = frames(mv.startup + mv.active + mv.recovery);
    if (!f.hasHit && mv === f.def.moves.projectile && f.moveT >= frames(mv.startup) && f.moveT < frames(mv.startup + mv.active)) {
      spawnProjectile(m, f);
      f.hasHit = true;
    } else if (f.moveT >= frames(mv.startup) && f.moveT < frames(mv.startup + mv.active)) {
      tryMeleeHit(m, f, foe);
    }
    // Slight forward drift on heavy / super.
    if (mv === f.def.moves.heavy || mv === f.def.moves.super) f.x += f.facing * 26 * dt;
    if (f.moveT >= total) { f.state = 'idle'; f.move = null; f.moveT = 0; }
    // Gravity still applies if launched mid-attack (rare).
    if (!f.onGround) { f.vy += GRAVITY * dt; f.y += f.vy * dt; if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; } }
    f.x = Math.max(40, Math.min(1240, f.x));
    return;
  }

  // Timers.
  if (f.dashCd > 0) f.dashCd -= dt;
  if (f.comboT > 0) { f.comboT -= dt; if (f.comboT <= 0) f.combo = 0; }
  f.stamina = Math.min(100, f.stamina + 12 * dt);

  // Facing follows the foe on the ground.
  if (f.onGround) f.facing = foe.x >= f.x ? 1 : -1;

  // Dash (edge, costs stamina, brief burst).
  if (pressed(input, prev, 'dash') && f.dashCd <= 0 && f.stamina >= 20 && f.onGround) {
    f.stamina -= 20;
    f.dashT = 0.18; f.dashCd = 0.55;
    const dir = input.left ? -1 : input.right ? 1 : f.facing;
    f.vx = dir * 660;
    f.state = 'dash'; f.stateT = 0;
  }
  if (f.dashT > 0) {
    f.dashT -= dt;
    f.x += f.vx * dt;
    if (f.dashT <= 0) f.state = 'idle';
    f.x = Math.max(40, Math.min(1240, f.x));
    return;
  }

  // Block / crouch.
  f.blocking = !!input.block && f.onGround;
  f.crouching = !!input.down && f.onGround;
  if (f.blocking) { f.state = 'block'; f.vx *= 0.8; }
  else if (f.crouching) { f.state = 'crouch'; f.vx *= 0.8; }
  else f.state = 'idle';

  // Jump (edge).
  if (pressed(input, prev, 'jump') && f.onGround && !f.blocking) {
    f.vy = -f.def.jumpV; f.onGround = false; f.state = 'jump';
  }

  // Attacks (edges, ground only, not while blocking/crouching).
  if (f.onGround && !f.blocking) {
    if (pressed(input, prev, 'throw')) tryThrow(m, f, foe);
    else if (pressed(input, prev, 'super')) startMove(m, f, 'super');
    else if (pressed(input, prev, 'projectile')) startMove(m, f, 'projectile');
    else if (pressed(input, prev, 'light')) startMove(m, f, 'light');
    else if (pressed(input, prev, 'heavy')) startMove(m, f, 'heavy');
    else if (pressed(input, prev, 'launcher')) startMove(m, f, 'launcher');
    else if (pressed(input, prev, 'sweep')) startMove(m, f, 'sweep');
  }

  // Walk.
  const slippery = m.stageState && m.stageState.slippery;
  let dir = 0;
  if (input.left) dir -= 1;
  if (input.right) dir += 1;
  if (f.state === 'attack') dir = 0;
  const target = dir * f.def.speed;
  const rate = slippery ? 5 : 16;
  f.vx += (target - f.vx) * Math.min(1, rate * dt);
  if (dir !== 0 && f.onGround && !f.blocking) f.state = 'walk';
  f.x += f.vx * dt;

  // Gravity / landing.
  if (!f.onGround) {
    f.vy += GRAVITY * dt; f.y += f.vy * dt;
    if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; if (f.state === 'jump') f.state = 'idle'; }
  }
  f.x = Math.max(40, Math.min(1240, f.x));
}

function updateProjectiles(m, dt) {
  const keep = [];
  for (const p of m.projectiles) {
    p.x += p.vx * dt;
    if (p.x < 0 || p.x > 1280) continue;
    const foe = p.owner === m.p1.id ? m.p2 : m.p1;
    // Clash: two opposing projectiles cancel each other.
    let clashed = false;
    for (const q of m.projectiles) {
      if (q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < 36 && Math.abs(q.y - p.y) < 40) { clashed = true; break; }
    }
    if (clashed) {
      m.events.push({ type: 'hit', by: p.owner, clash: true, damage: 0 });
      m.floaters.push({ x: p.x, y: p.y, text: 'CLASH!', color: '#9fd8ef', t: 0, life: 0.7 });
      continue;
    }
    if (foe.hp > 0 && Math.abs(p.x - foe.x) < 34 && p.y > foe.y - 125 && p.y < foe.y + 5) {
      applyHit(m, p.ownerF, foe, p.move, true);
      continue;
    }
    keep.push(p);
  }
  // Remove clashed partners too: any pair closer than 36px both go.
  m.projectiles = keep.filter((p) => !keep.some((q) => q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < 36 && Math.abs(q.y - p.y) < 40));
}

function dummyInput(m, me, foe) {
  const input = emptyInput();
  // Training dummy: stands, occasionally blocks when the foe attacks close.
  const foeAttacking = foe.state === 'attack';
  const dist = Math.abs(foe.x - me.x);
  if (foeAttacking && dist < 160 && m.rng() < 0.5) input.block = true;
  if (foe.x < me.x) input.left = false;
  return input;
}

export function stepMatch(m, dt, in1, in2) {
  const input1 = in1 || emptyInput();
  const input2 = in2 || emptyInput();
  dt = Math.max(0.001, Math.min(0.05, dt));

  // Age floaters, decay shake.
  for (const fl of m.floaters) fl.t += dt;
  m.floaters = m.floaters.filter((fl) => fl.t < fl.life);
  if (m.shake > 0) m.shake = Math.max(0, m.shake - 30 * dt);

  if (m.phase === 'matchEnd') return;

  // Hitstop: freeze the fighters, keep ticking the stop itself down.
  if (m.hitstop > 0) {
    m.hitstop -= dt;
    return;
  }

  // KO slow-motion scales the fight, not the clock.
  let edt = dt;
  if (m.slowmo > 0) { m.slowmo -= dt; edt = dt * 0.35; }

  if (m.phase === 'intro') {
    m.phaseT += dt;
    if (m.phaseT >= INTRO_T) { m.phase = 'fight'; m.phaseT = 0; m.events.push({ type: 'round', round: m.round, phase: 'fight' }); }
    return;
  }

  if (m.phase === 'roundEnd') {
    m.phaseT += dt;
    if (m.phaseT >= ROUND_END_T) {
      if (m.p1.wins >= 2 || m.p2.wins >= 2) {
        m.phase = 'matchEnd';
        m.winner = m.p1.wins >= 2 ? m.p1.id : m.p2.id;
        m.events.push({ type: 'match', winner: m.winner });
      } else {
        m.round += 1;
        resetRound(m);
      }
    }
    return;
  }

  // --- phase 'fight' ---
  m.timer -= edt;
  if (m.mode === 'training' && m.timer <= 0) {
    m.timer = ROUND_TIME; // training never ends on the clock
  } else if (m.timer <= 0) {
    m.timer = 0;
    if (m.p1.hp > m.p2.hp) endRound(m, m.p1, 'timeout');
    else if (m.p2.hp > m.p1.hp) endRound(m, m.p2, 'timeout');
    else endRound(m, null, 'timeout');
    return;
  }

  const eff2 = m.mode === 'training' ? dummyInput(m, m.p2, m.p1) : input2;
  stepStage(m.stageState, m, edt);
  updateFighter(m, m.p1, m.p2, input1, m.prev1, edt);
  updateFighter(m, m.p2, m.p1, eff2, m.prev2, edt);
  updateProjectiles(m, edt);
  m.prev1 = { ...input1 };
  m.prev2 = { ...eff2 };

  // KO check (hazards can also KO — hp may already be 0).
  if (m.p1.hp <= 0 || m.p2.hp <= 0) {
    if (m.p1.hp <= 0 && m.p2.hp <= 0) {
      m.events.push({ type: 'ko', by: null, draw: true });
      endRound(m, null, 'ko');
    } else {
      const win = m.p1.hp <= 0 ? m.p2 : m.p1;
      const loser = m.p1.hp <= 0 ? m.p1 : m.p2;
      m.events.push({ type: 'ko', by: win.id, target: loser.id });
      if (win.combo >= 5) m.events.push({ type: 'feat', feat: 'combo5' });
      m.slowmo = 0.9;
      m.shake = Math.max(m.shake, 10);
      endRound(m, win, 'ko');
    }
  }
}

// --- AI -----------------------------------------------------------------
// createAI(difficulty) -> (m, me, foe, dt) => input.
// A decision is taken every reaction interval; between decisions the AI
// holds a stance (walk toward / block / idle) and fires one-frame pulses
// for attacks, so the engine's edge detection sees clean presses.
// Easy is slow and rarely blocks; Normal mixes launcher/sweep/super;
// Hard does it all faster and more often. Always beatable: it never
// reads the player's held buttons, only public match state.

export function createAI(difficulty = 'normal') {
  const cfg = {
    easy: { react: 0.55, block: 0.08, attack: 0.3, jumpProj: 0.25, punish: 0.25, mix: 0.1 },
    normal: { react: 0.3, block: 0.25, attack: 0.55, jumpProj: 0.55, punish: 0.55, mix: 0.35 },
    hard: { react: 0.16, block: 0.42, attack: 0.75, jumpProj: 0.8, punish: 0.8, mix: 0.55 },
  }[difficulty] || { react: 0.3, block: 0.25, attack: 0.55, jumpProj: 0.55, punish: 0.55, mix: 0.35 };

  let t = 0;
  let nextAt = 0.25;
  let dir = 0; // -1 / 0 / 1 held stance
  let blocking = false;
  let pulse = null; // one-frame attack key, e.g. 'light'

  return function ai(m, me, foe, dt) {
    const input = emptyInput();
    t += dt || 0.016;

    if (pulse) {
      input[pulse] = true;
      if (dir) { if (dir < 0) input.left = true; else input.right = true; }
      pulse = null;
      return input;
    }
    if (t < nextAt) {
      if (blocking) input.block = true;
      if (dir < 0) input.left = true;
      if (dir > 0) input.right = true;
      return input;
    }

    // New decision.
    nextAt = t + cfg.react * (0.7 + m.rng() * 0.6);
    dir = 0; blocking = false;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const foeAttacking = foe.state === 'attack';
    const foeRecovering = foe.state === 'attack' && foe.move && foe.moveT > ((foe.move.startup + foe.move.active) / 60);
    const incoming = m.projectiles.find((p) => p.owner === foe.id && Math.abs(p.x - me.x) < 220 && Math.sign(p.vx) === Math.sign(me.x - p.x));
    const mySuper = me.def.moves.super;

    // Jump an incoming projectile.
    if (incoming && me.onGround && m.rng() < cfg.jumpProj) {
      input.jump = true;
      dir = toward;
      return input;
    }
    // Block a close attack.
    if (foeAttacking && dist < 170 && m.rng() < cfg.block) {
      blocking = true; input.block = true;
      return input;
    }
    // Super when the meter is full and the foe is in super reach.
    if (me.super >= 100 && dist < mySuper.reach + 30) {
      pulse = 'super';
      input.super = true;
      return input;
    }
    // Punish a whiffed / recovering foe.
    if (foeRecovering && dist < 110 && m.rng() < cfg.punish) {
      pulse = m.rng() < 0.5 ? 'heavy' : 'launcher';
      input[pulse] = true; pulse = null;
      return input;
    }
    // Throw a blocking foe at close range (throws beat block).
    if (dist < 75 && m.rng() < 0.18) {
      input.throw = true;
      return input;
    }
    // In range: attack, mixing launcher / sweep / projectile.
    const inLight = dist < me.def.moves.light.reach + 30;
    const inHeavy = dist < me.def.moves.heavy.reach + 30;
    if ((inLight || inHeavy) && m.rng() < cfg.attack) {
      const roll = m.rng();
      let key = 'light';
      if (roll < cfg.mix * 0.4) key = 'launcher';
      else if (roll < cfg.mix * 0.8) key = 'sweep';
      else if (roll < cfg.mix) key = 'heavy';
      else if (inHeavy && roll < 0.6) key = 'heavy';
      pulse = null;
      input[key] = true;
      return input;
    }
    // Mid-range: throw a projectile sometimes (costs stamina).
    if (dist > 180 && dist < 520 && me.stamina >= 20 && m.rng() < cfg.attack * 0.5) {
      input.projectile = true;
      return input;
    }
    // Otherwise walk toward the foe (or hold ground when very close).
    if (dist > 95) dir = toward;
    else if (m.rng() < 0.15) dir = -toward; // occasional step back
    if (dir < 0) input.left = true;
    if (dir > 0) input.right = true;
    return input;
  };
}
