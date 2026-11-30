// EMBER CLASH — main.js
// The app: screen state machine, main loop, feats, shot scenes.
// Screens: title -> mode -> fighter -> stage -> fight -> results -> feats,
// plus a help overlay (H, outside fights / while paused). No network.
// Imports follow the shared contract: fighters / stages / engine /
// render / screens / input / shots / audio, each one job per file.

import { FIGHTERS, FIGHTER_BY_ID } from './fighters.js';
import { STAGES } from './stages.js';
import { createMatch, stepMatch, createAI, moveFrameData } from './engine.js';
import { drawMatch } from './render.js';
import {
  drawTitle, drawModeSelect, drawFighterSelect, drawStageSelect,
  drawResults, drawFeats, drawHelp, drawTrainingPanel,
  clickTitle, clickMode, clickFighter, clickStage, clickResults, clickFeats,
} from './screens.js';
import { createInput } from './input.js';
import { buildShotScene } from './shots.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const input = createInput(canvas);

const MODES = ['versus', 'cpu', 'arcade', 'training'];
const DIFFS = ['easy', 'normal', 'hard'];
const LADDER_RIVALS = ['rin', 'bram', 'yuki', 'zia', 'mira', 'kaito', 'luna'];
const LADDER_DIFFS = ['easy', 'easy', 'normal', 'normal', 'hard', 'hard', 'hard'];
const FEAT_KEY = 'ember-clash-feats';

// ---- key maps (DESIGN controls) -------------------------------------------
const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', down: 'KeyS', jump: 'KeyW',
  light: 'KeyF', heavy: 'KeyG', projectile: 'KeyH', super: 'KeyH',
  launcher: 'KeyB', sweep: 'KeyV', dash: 'ShiftLeft', block: 'KeyS', throw: 'KeyT',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', jump: 'ArrowUp',
  light: 'Comma', heavy: 'Period', projectile: 'Slash', super: 'Slash',
  launcher: 'KeyN', sweep: 'KeyM', dash: 'ShiftRight', block: 'ArrowDown', throw: 'Semicolon',
};
const INPUT_FIELDS = ['left', 'right', 'down', 'jump', 'block', 'light', 'heavy', 'launcher', 'sweep', 'projectile', 'super', 'dash', 'throw'];

// ---- state ------------------------------------------------------------------
let screen = 'title';
let prevScreen = 'title';
let mode = 'versus';
let modeCursor = 0;
let modeStep = 'mode'; // 'mode' | 'difficulty'
let difficulty = 'normal';
let diffCursor = 1;
let selFighter = { p1: 0, p2: 1, choosing: 1 };
let selStage = { stage: 0 };
let match = null;
let aiFn = null;
let aiDiff = 'normal';
let paused = false;
let helpOpen = false;
let resultsData = null;
let matchEndAt = -1;
let winsStreak = 0;
let trainingHitsTotal = 0;
let trainingHitsMatch = 0;
let lastMove = null;
let lastMoveAt = 0;
let ladder = { index: 0, wins: 0 };
let toasts = [];
let shotMode = false;
let t = 0;
let lastTs = 0;
let comboCount = 0;
let comboAttacker = null;
let comboAt = 0;
let maxComboThisMatch = 0;
let lastHitById = {};
let lastFreeze = null;
const prevDown = {};

// The engine's events name the fighter by id (e.by / e.target) and a move
// by its display name (e.move); map a move name back to its move key.
function moveKeyFromName(fighterId, name) {
  const def = FIGHTER_BY_ID[fighterId];
  if (!def || !name) return null;
  const moves = def.moves || {};
  for (const key of Object.keys(moves)) {
    if (moves[key] && moves[key].name === name) return key;
  }
  return null;
}

// ---- feats: 13 fixed + one per fighter + one per stage (27 total) --------
function buildFeatDefs() {
  const fixed = [
    { id: 'first-win', name: 'First Blood', desc: 'Win your first match.' },
    { id: 'perfect-round', name: 'Untouched', desc: 'Win a round with full health.' },
    { id: 'combo-5', name: 'Five Alive', desc: 'Land a 5-hit combo.' },
    { id: 'combo-10', name: 'Tenfold', desc: 'Land a 10-hit combo.' },
    { id: 'super-ko', name: 'Super Finish', desc: 'Knock out a rival with a super.' },
    { id: 'freeze-ko', name: 'Deep Freeze', desc: 'Knock out a rival while they are frozen.' },
    { id: 'ladder-champion', name: 'Ember Champion', desc: 'Beat all 7 rivals in the Arcade Ladder.' },
    { id: 'counter-ko', name: 'Read Like a Book', desc: 'Knock out a rival with a counter hit.' },
    { id: 'timeout-win', name: 'On the Clock', desc: 'Win a round on time.' },
    { id: 'training-20', name: 'Dojo Regular', desc: 'Land 20 hits in Training.' },
    { id: 'win-streak-3', name: 'Hat Trick', desc: 'Win 3 matches in a row.' },
    { id: 'flawless-match', name: 'Flawless', desc: 'Win a match 2-0 without dropping a round.' },
    { id: 'comeback-win', name: 'Ember Heart', desc: 'Win a round with 25 health or less left.' },
  ];
  const list = fixed.slice();
  for (const f of FIGHTERS) {
    list.push({ id: 'win-' + f.id, name: 'Master of ' + f.name, desc: 'Win a match as ' + f.name + '.' });
  }
  for (const s of STAGES) {
    list.push({ id: 'stage-' + s.id, name: 'Lord of ' + s.name, desc: 'Win a match on ' + s.name + '.' });
  }
  return list;
}
const FEATS = buildFeatDefs();

function loadFeats() {
  const unlocked = new Set();
  try {
    const raw = window.localStorage.getItem(FEAT_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) for (const id of arr) unlocked.add(String(id));
    }
  } catch (e) { /* file:// or blocked storage must not throw */ }
  for (const f of FEATS) f.unlocked = unlocked.has(f.id);
  return unlocked;
}
let unlockedFeats = loadFeats();

function saveFeats() {
  try {
    window.localStorage.setItem(FEAT_KEY, JSON.stringify(Array.from(unlockedFeats)));
  } catch (e) { /* storage unavailable: feats live for this session only */ }
}

function unlockFeat(id) {
  const def = FEATS.find((f) => f.id === id);
  if (!def || def.unlocked) return;
  def.unlocked = true;
  unlockedFeats.add(id);
  saveFeats();
  toasts.push({ text: 'FEAT UNLOCKED: ' + def.name, until: t + 2.5 });
  audio.sfx('feat');
}

function toast(text) {
  toasts.push({ text, until: t + 2.5 });
}

// ---- input helpers ------------------------------------------------------------
function pressed(code) {
  if (typeof input.wasPressed === 'function') return input.wasPressed(code);
  const down = typeof input.isDown === 'function' ? input.isDown(code) : false;
  const was = !!prevDown[code];
  prevDown[code] = down;
  return down && !was;
}

function buildPlayerInput(which) {
  const keys = which === 1 ? P1_KEYS : P2_KEYS;
  const src = which === 1 ? input.p1 : input.p2;
  const out = {};
  for (const f of INPUT_FIELDS) {
    if (typeof input.isDown === 'function') out[f] = !!input.isDown(keys[f]);
    else out[f] = !!(src && src[f]);
  }
  // H / Slash is the special: super when the meter is full, else projectile.
  // The engine fires the super instead of a projectile on a full meter.
  out.projectile = out.projectile || out.super;
  return out;
}

function blankInput() {
  const out = {};
  for (const f of INPUT_FIELDS) out[f] = false;
  return out;
}

function clickPoint() {
  if (typeof input.consumeClick === 'function') {
    try { return input.consumeClick(); } catch (e) { return null; }
  }
  return null;
}

// Normalise what the screens.js click helpers return: a string action, an
// index, or an object carrying one of those.
function clickValue(v) {
  if (v === null || v === undefined || v === false) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return v;
  if (typeof v === 'object') {
    return v.action || v.screen || v.mode || v.id || v.index || v.fighter || v.stage || null;
  }
  return null;
}

function fighterIndexFrom(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const i = FIGHTERS.findIndex((f) => f.id === v);
    if (i >= 0) return i;
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? -1 : n;
  }
  return -1;
}

function stageIndexFrom(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const i = STAGES.findIndex((s) => s.id === v);
    if (i >= 0) return i;
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? -1 : n;
  }
  return -1;
}

// ---- match flow -----------------------------------------------------------------
function startMatch(p1Id, p2Id, stageId, opts) {
  const o = opts || {};
  match = createMatch(p1Id, p2Id, stageId, o);
  aiDiff = o.difficulty || difficulty || 'normal';
  aiFn = null;
  if (mode === 'cpu' || mode === 'arcade') aiFn = createAI(aiDiff);
  if (mode === 'training') aiFn = null; // dummy: all-false input below
  screen = 'fight';
  paused = false;
  helpOpen = false;
  resultsData = null;
  matchEndAt = -1;
  trainingHitsMatch = 0;
  lastMove = null;
  lastHitById = {};
  lastFreeze = null;
  comboCount = 0;
  comboAttacker = null;
  maxComboThisMatch = 0;
  audio.music(stageId);
}

function currentRivalId() {
  return LADDER_RIVALS[Math.min(ladder.index, LADDER_RIVALS.length - 1)];
}

function startArcadeMatch() {
  difficulty = LADDER_DIFFS[Math.min(ladder.index, LADDER_DIFFS.length - 1)];
  const stageId = STAGES[ladder.index % STAGES.length].id;
  const p1Id = FIGHTERS[selFighter.p1].id;
  startMatch(p1Id, currentRivalId(), stageId, { mode: 'arcade', difficulty });
}

function beginFight() {
  const p1Id = FIGHTERS[selFighter.p1].id;
  const stageId = STAGES[selStage.stage].id;
  if (mode === 'arcade') { startArcadeMatch(); return; }
  let p2Id = FIGHTERS[selFighter.p2].id;
  if (mode === 'cpu' || mode === 'training') {
    p2Id = FIGHTERS[selFighter.p2].id;
  }
  const opts = { mode, difficulty };
  if (mode === 'training') opts.mode = 'training';
  startMatch(p1Id, p2Id, stageId, opts);
}

function sideFromId(id) {
  if (!match) return 0;
  if (id === 1 || id === 'p1') return 1;
  if (id === 2 || id === 'p2') return 2;
  if (typeof id === 'string') {
    if (match.p1 && id === match.p1.id) return 1;
    if (match.p2 && id === match.p2.id) return 2;
  }
  if (id && typeof id === 'object') {
    if (id === match.p1) return 1;
    if (id === match.p2) return 2;
    if (id.id) return sideFromId(id.id);
  }
  return 0;
}

function sideOf(e) {
  const a = e.by != null ? e.by : e.attacker;
  return sideFromId(a);
}

function fighterOfSide(side) {
  if (!match) return null;
  return side === 1 ? match.p1 : match.p2;
}

function recordHit(e, side) {
  if (mode === 'training' && side === 1) {
    trainingHitsMatch += 1;
    trainingHitsTotal += 1;
    if (trainingHitsTotal >= 20) unlockFeat('training-20');
  }
}

function handleEvent(e) {
  if (!e || typeof e !== 'object') return;
  const type = String(e.type || '');
  const side = sideOf(e);
  const attacker = fighterOfSide(side);

  if (type === 'hit') {
    recordHit(e, side || 1);
    audio.sfx(e.counter ? 'counter' : 'hit');
    if (attacker) {
      const key = moveKeyFromName(attacker.id, e.move);
      lastHitById[attacker.id] = { key, counter: !!e.counter, name: e.move || key, t };
      let frames = null;
      if (key) {
        try { frames = moveFrameData(attacker.id, key); } catch (err) { frames = null; }
      }
      lastMove = {
        moveKey: key, fighter: attacker.id,
        fighterName: attacker.def ? attacker.def.name : attacker.id,
        damage: e.damage != null ? e.damage : (frames ? frames.damage : null),
        startup: frames ? frames.startup : null, active: frames ? frames.active : null,
        recovery: frames ? frames.recovery : null, reach: frames ? frames.reach : null,
        name: e.move || key || 'Move',
      };
      lastMoveAt = t;
    }
  } else if (type === 'block') {
    audio.sfx('block');
  } else if (type === 'combo') {
    const c = e.count || 0;
    if (c > maxComboThisMatch) maxComboThisMatch = c;
    if (c >= 5) unlockFeat('combo-5');
    if (c >= 10) unlockFeat('combo-10');
  } else if (type === 'feat') {
    if (e.feat === 'perfect') unlockFeat('perfect-round');
    if (e.feat === 'combo5') unlockFeat('combo-5');
  } else if (type === 'ko') {
    audio.sfx('ko');
    if (e.by && e.by !== 'hazard' && e.target) {
      const lh = lastHitById[e.by];
      if (lh && lh.key === 'super') unlockFeat('super-ko');
      if (lh && lh.counter) unlockFeat('counter-ko');
      if (lastFreeze && lastFreeze.target === e.target && t - lastFreeze.t < 6) unlockFeat('freeze-ko');
    }
  } else if (type === 'freeze') {
    audio.sfx('freeze');
    lastFreeze = { target: e.target, t };
  } else if (type === 'hazard') {
    audio.sfx('hazard');
  } else if (type === 'super') {
    audio.sfx('super');
  } else if (type === 'projectile') {
    audio.sfx('projectile');
  } else if (type === 'dash') {
    audio.sfx('dash');
  } else if (type === 'jump') {
    audio.sfx('jump');
  } else if (type === 'round') {
    if (e.phase === 'fight') { audio.sfx('round'); return; }
    if (e.winner !== undefined) {
      if (e.reason === 'timeout') unlockFeat('timeout-win');
      checkRoundFeats();
    }
  } else if (type === 'counter') {
    audio.sfx('counter');
  }
}

function roundWinnerSide() {
  if (!match) return 0;
  return sideFromId(match.roundWinner);
}

function checkRoundFeats() {
  const side = roundWinnerSide();
  if (!side || !match) return;
  const winner = fighterOfSide(side);
  if (!winner) return;
  const maxHp = winner.maxHp || 100;
  if (winner.hp >= maxHp) unlockFeat('perfect-round');
  if (winner.hp <= 25) unlockFeat('comeback-win');
  if (match.timer != null && match.timer <= 0) unlockFeat('timeout-win');
}

function matchWinnerSide() {
  if (!match) return 0;
  return sideFromId(match.winner);
}

function roundsWon(fighter) {
  if (!fighter) return 0;
  if (typeof fighter.wins === 'number') return fighter.wins;
  if (typeof fighter.roundsWon === 'number') return fighter.roundsWon;
  return 0;
}

function finishMatch() {
  const side = matchWinnerSide();
  if (!side || !match) { showResults(0); return; }
  const winner = fighterOfSide(side);
  const loser = fighterOfSide(side === 1 ? 2 : 1);
  const playerWon = mode === 'versus' ? side === 1 : side === 1;
  // The engine's m.stage IS the stage definition (with .id).
  const stageDef = (match.stage && match.stage.id)
    ? match.stage
    : (STAGES[selStage.stage] || STAGES[0]);

  if (playerWon) {
    winsStreak += 1;
    if (winsStreak >= 3) unlockFeat('win-streak-3');
    unlockFeat('first-win');
    if (winner) unlockFeat('win-' + winner.id);
    if (stageDef) unlockFeat('stage-' + stageDef.id);
    if (loser && roundsWon(loser) === 0 && roundsWon(winner) >= 2) unlockFeat('flawless-match');
  } else {
    winsStreak = 0;
  }

  let champion = false;
  if (mode === 'arcade') {
    if (playerWon) {
      ladder.wins += 1;
      ladder.index += 1;
      if (ladder.wins >= LADDER_RIVALS.length) {
        champion = true;
        unlockFeat('ladder-champion');
      }
    } else {
      ladder.index = 0;
      ladder.wins = 0;
    }
  }

  audio.sfx('win');
  audio.music(null);
  showResults(side, { champion });
}

function showResults(side, extra) {
  const winner = fighterOfSide(side);
  const loser = fighterOfSide(side === 1 ? 2 : 1);
  const nameOf = (f) => (f && f.def ? f.def.name : (f && f.id ? (FIGHTER_BY_ID[f.id] || {}).name || f.id : '—'));
  resultsData = {
    winner: side,
    winnerName: side ? nameOf(winner) : 'Draw',
    winnerId: winner ? winner.id : null,
    loserName: loser ? nameOf(loser) : null,
    mode,
    // drawResults shows wins1 — wins2 as the score, and EMBER CHAMPION
    // when arcade wins1 reaches 5: in arcade, wins1 is the ladder count.
    wins1: mode === 'arcade' ? ladder.wins : (match ? match.p1.wins : 0),
    wins2: mode === 'arcade' ? 0 : (match ? match.p2.wins : 0),
    ladderProgress: mode === 'arcade' ? (ladder.wins + ' / ' + LADDER_RIVALS.length + ' rivals beaten') : null,
    champion: !!(extra && extra.champion),
    ladderWins: ladder.wins,
    ladderTotal: LADDER_RIVALS.length,
    ladderDone: mode === 'arcade' && ladder.wins >= LADDER_RIVALS.length,
    ladderLost: mode === 'arcade' && side === 2,
    playerWon: mode === 'versus' ? side === 1 : side === 1,
    stageName: (STAGES[selStage.stage] || {}).name || '',
    text: (extra && extra.champion) ? 'EMBER CHAMPION' : (side ? nameOf(winner) + ' wins!' : 'Draw'),
  };
  screen = 'results';
  matchEndAt = -1;
}

function drainEvents() {
  if (!match || !Array.isArray(match.events)) return;
  const evs = match.events.slice();
  match.events.length = 0;
  for (const e of evs) handleEvent(e);
}

// ---- per-screen updates ----------------------------------------------------------
function updateTitle() {
  const c = clickPoint();
  if (c) {
    const v = clickValue(clickTitle(c.x, c.y));
    if (v !== null) { audio.ensure(); audio.sfx('select'); screen = 'mode'; return; }
  }
  if (pressed('Enter') || pressed('Space')) { audio.ensure(); audio.sfx('select'); screen = 'mode'; }
}

function updateMode() {
  const c = clickPoint();
  if (c) {
    // clickMode returns {action:'difficulty', difficulty} for the three
    // difficulty buttons and {action:'mode', mode} for a mode card.
    const raw = clickMode(c.x, c.y);
    if (raw && raw.action === 'difficulty') {
      difficulty = raw.difficulty;
      audio.ensure();
      audio.sfx('select');
      if (modeStep === 'difficulty') {
        modeStep = 'mode';
        screen = 'fighter';
        selFighter.choosing = 1;
      }
      return;
    }
    if (raw && raw.action === 'mode') { pickMode(raw.mode); return; }
  }
  if (modeStep === 'difficulty') {
    if (pressed('ArrowLeft') || pressed('KeyA')) { diffCursor = (diffCursor + DIFFS.length - 1) % DIFFS.length; audio.sfx('select'); }
    if (pressed('ArrowRight') || pressed('KeyD')) { diffCursor = (diffCursor + 1) % DIFFS.length; audio.sfx('select'); }
    if (pressed('Digit1')) { difficulty = 'easy'; modeStep = 'mode'; audio.sfx('select'); screen = 'fighter'; selFighter.choosing = 1; }
    if (pressed('Digit2')) { difficulty = 'normal'; modeStep = 'mode'; audio.sfx('select'); screen = 'fighter'; selFighter.choosing = 1; }
    if (pressed('Digit3')) { difficulty = 'hard'; modeStep = 'mode'; audio.sfx('select'); screen = 'fighter'; selFighter.choosing = 1; }
    if (pressed('Enter')) { difficulty = DIFFS[diffCursor]; modeStep = 'mode'; audio.sfx('select'); screen = 'fighter'; selFighter.choosing = 1; }
    if (pressed('Escape')) { modeStep = 'mode'; }
    return;
  }
  if (pressed('ArrowLeft') || pressed('ArrowUp') || pressed('KeyA')) { modeCursor = (modeCursor + MODES.length - 1) % MODES.length; audio.sfx('select'); }
  if (pressed('ArrowRight') || pressed('ArrowDown') || pressed('KeyD')) { modeCursor = (modeCursor + 1) % MODES.length; audio.sfx('select'); }
  if (pressed('Digit1')) pickMode('versus');
  if (pressed('Digit2')) pickMode('cpu');
  if (pressed('Digit3')) pickMode('arcade');
  if (pressed('Digit4')) pickMode('training');
  if (pressed('Enter')) pickMode(MODES[modeCursor]);
}

function pickMode(m) {
  mode = m;
  modeCursor = MODES.indexOf(m);
  audio.ensure();
  audio.sfx('select');
  if (m === 'cpu') {
    modeStep = 'difficulty';
    diffCursor = DIFFS.indexOf(difficulty);
    if (diffCursor < 0) diffCursor = 1;
    return;
  }
  modeStep = 'mode';
  if (m === 'arcade') { ladder = { index: 0, wins: 0 }; }
  screen = 'fighter';
  selFighter = { p1: 0, p2: 1, choosing: 1 };
}

function confirmFighterPick() {
  if (selFighter.choosing === 1) {
    selFighter.choosing = 2;
    audio.sfx('select');
    return;
  }
  // P2 / CPU pick confirmed: in cpu/arcade/training a random rival is fine
  // if the player just hits Enter; clicking a card picks it directly.
  if (mode !== 'versus' && selFighter.p2 === selFighter.p1) {
    let r = Math.floor(Math.random() * FIGHTERS.length);
    if (r === selFighter.p1) r = (r + 1) % FIGHTERS.length;
    selFighter.p2 = r;
  }
  audio.sfx('select');
  screen = 'stage';
}

function updateFighter() {
  const c = clickPoint();
  if (c) {
    const v = clickValue(clickFighter(c.x, c.y));
    if (v !== null) {
      const idx = fighterIndexFrom(v);
      if (idx >= 0 && idx < FIGHTERS.length) {
        if (selFighter.choosing === 1) { selFighter.p1 = idx; confirmFighterPick(); }
        else { selFighter.p2 = idx; confirmFighterPick(); }
        return;
      }
      if (v === 'confirm' || v === 'next' || v === 'done') { confirmFighterPick(); return; }
    }
  }
  const choosing = selFighter.choosing;
  const key = choosing === 1 ? 'p1' : 'p2';
  if (pressed('ArrowLeft') || pressed('KeyA')) {
    selFighter[key] = (selFighter[key] + FIGHTERS.length - 1) % FIGHTERS.length;
    audio.sfx('select');
  }
  if (pressed('ArrowRight') || pressed('KeyD')) {
    selFighter[key] = (selFighter[key] + 1) % FIGHTERS.length;
    audio.sfx('select');
  }
  if (pressed('Enter')) confirmFighterPick();
}

function updateStage() {
  const c = clickPoint();
  if (c) {
    const v = clickValue(clickStage(c.x, c.y));
    if (v !== null) {
      const idx = stageIndexFrom(v);
      if (idx >= 0 && idx < STAGES.length) {
        selStage.stage = idx;
        audio.sfx('select');
        beginFight();
        return;
      }
      if (v === 'confirm' || v === 'next' || v === 'fight') { audio.sfx('select'); beginFight(); return; }
    }
  }
  if (pressed('ArrowLeft') || pressed('KeyA')) { selStage.stage = (selStage.stage + STAGES.length - 1) % STAGES.length; audio.sfx('select'); }
  if (pressed('ArrowRight') || pressed('KeyD')) { selStage.stage = (selStage.stage + 1) % STAGES.length; audio.sfx('select'); }
  if (pressed('Digit1')) { selStage.stage = 0; beginFight(); }
  if (pressed('Digit2')) { selStage.stage = 1; beginFight(); }
  if (pressed('Digit3')) { selStage.stage = 2; beginFight(); }
  if (pressed('Digit4')) { selStage.stage = 3; beginFight(); }
  if (pressed('Digit5')) { selStage.stage = 4; beginFight(); }
  if (pressed('Digit6')) { selStage.stage = 5; beginFight(); }
  if (pressed('Enter')) { audio.sfx('select'); beginFight(); }
}

function updateFight(dt) {
  if (!match) { screen = 'title'; return; }
  if (paused) return;
  let in1 = buildPlayerInput(1);
  let in2;
  if (mode === 'versus') {
    in2 = buildPlayerInput(2);
  } else if (mode === 'training') {
    in2 = blankInput(); // patient dummy
  } else if (aiFn) {
    try {
      in2 = aiFn(match, match.p2, match.p1, dt) || blankInput();
    } catch (e) {
      in2 = blankInput();
    }
  } else {
    in2 = blankInput();
  }
  // Freeze the dummy's meter display: training dummy never attacks.
  stepMatch(match, Math.min(dt, 1 / 30), in1, in2);
  drainEvents();
  if (match.phase === 'roundEnd') checkRoundFeats();
  if (match.phase === 'matchEnd') {
    if (matchEndAt < 0) matchEndAt = t;
    if (t - matchEndAt >= 1.5) finishMatch();
  } else {
    matchEndAt = -1;
  }
}

function updateResults() {
  const c = clickPoint();
  if (c) {
    const v = clickValue(clickResults(c.x, c.y));
    if (v !== null) { resultsAction(v); return; }
  }
  if (pressed('Digit1') || pressed('Enter') || pressed('KeyR')) resultsAction('rematch');
  if (pressed('Digit2') || pressed('KeyT')) resultsAction('title');
  if (pressed('Digit3') || pressed('KeyF')) resultsAction('feats');
}

function resultsAction(v) {
  const a = String(v || '').toLowerCase();
  audio.sfx('select');
  if (a.indexOf('rematch') >= 0 || a === 'again' || a === 'retry') {
    if (mode === 'arcade' && resultsData && resultsData.champion) { ladder = { index: 0, wins: 0 }; screen = 'fighter'; selFighter.choosing = 1; return; }
    if (mode === 'arcade' && resultsData && resultsData.playerWon && !resultsData.ladderDone) {
      startArcadeMatch();
      return;
    }
    if (mode === 'arcade' && resultsData && !resultsData.playerWon) { ladder = { index: 0, wins: 0 }; screen = 'fighter'; selFighter.choosing = 1; return; }
    beginFight();
    return;
  }
  if (a.indexOf('feat') >= 0) { prevScreen = 'results'; screen = 'feats'; return; }
  // title / back / anything else returns to the title screen.
  goTitle();
}

function updateFeats() {
  const c = clickPoint();
  if (c) {
    const v = clickValue(clickFeats(c.x, c.y));
    if (v !== null) { audio.sfx('select'); screen = prevScreen || 'title'; return; }
  }
  if (pressed('Enter') || pressed('Escape') || pressed('KeyF')) { screen = prevScreen || 'title'; }
}

function goTitle() {
  match = null;
  aiFn = null;
  paused = false;
  helpOpen = false;
  resultsData = null;
  matchEndAt = -1;
  ladder = { index: 0, wins: 0 };
  modeStep = 'mode';
  audio.music(null);
  screen = 'title';
}

// ---- global keys -------------------------------------------------------------------
function handleGlobalKeys() {
  if (pressed('Escape')) {
    if (helpOpen) { helpOpen = false; return; }
    if (screen === 'feats') { screen = prevScreen || 'title'; return; }
    if (screen !== 'title') goTitle();
    return;
  }
  if (screen === 'fight' && pressed('KeyP')) {
    paused = !paused;
    audio.sfx('select');
    return;
  }
  // H is P1's special during a live fight; elsewhere it opens the move list.
  if (pressed('KeyH') && (screen !== 'fight' || paused)) {
    helpOpen = !helpOpen;
    audio.sfx('select');
  }
  // U toggles mute. (M used to do this, but M is also P2's sweep key —
  // every P2 sweep muted the game. U is free.)
  if (pressed('KeyU')) {
    audio.setMuted(!audio.muted);
    toast(audio.muted ? 'Sound off (U to unmute)' : 'Sound on');
  }
}

// ---- drawing -------------------------------------------------------------------------
function drawToasts() {
  toasts = toasts.filter((x) => x.until > t);
  let y = 66;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px sans-serif';
  for (const toastItem of toasts) {
    const w = ctx.measureText(toastItem.text).width + 28;
    ctx.fillStyle = 'rgba(10,10,16,0.82)';
    ctx.fillRect((1280 - w) / 2, y - 22, w, 30);
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.strokeRect((1280 - w) / 2, y - 22, w, 30);
    ctx.fillStyle = '#ffd27f';
    ctx.fillText(toastItem.text, 640, y);
    y += 38;
  }
  ctx.restore();
}

function drawPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(8,8,14,0.62)';
  ctx.fillRect(0, 0, 1280, 480);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('PAUSED', 640, 220);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffd27f';
  ctx.fillText('P to resume  ·  H for the move list  ·  Esc for the title screen', 640, 262);
  ctx.restore();
}

function draw() {
  try {
    ctx.save();
    switch (screen) {
      case 'title': drawTitle(ctx, t, input.mouse); break;
      case 'mode': drawModeSelect(ctx, t, input.mouse, difficulty); break;
      case 'fighter': drawFighterSelect(ctx, t, input.mouse, selFighter); break;
      case 'stage': drawStageSelect(ctx, t, input.mouse, selStage.stage); break;
      case 'fight':
        if (match) drawMatch(ctx, match, t);
        if (mode === 'training' && lastMove && t - lastMoveAt < 6) drawTrainingPanel(ctx, lastMove);
        drawToasts();
        if (paused) drawPaused();
        break;
      case 'results': drawResults(ctx, t, resultsData || {}); break;
      case 'feats': drawFeats(ctx, t, FEATS); break;
      default: drawTitle(ctx, t, input.mouse); break;
    }
    if (helpOpen && screen !== 'fight') drawHelp(ctx, t);
    else if (helpOpen && screen === 'fight' && paused) drawHelp(ctx, t);
    ctx.restore();
  } catch (e) {
    // Never leave a black screen: fall back to a plain title card.
    try {
      ctx.restore();
      ctx.fillStyle = '#160b08';
      ctx.fillRect(0, 0, 1280, 480);
      ctx.fillStyle = '#ffb347';
      ctx.textAlign = 'center';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText('EMBER CLASH', 640, 220);
      ctx.fillStyle = '#ffffff';
      ctx.font = '20px sans-serif';
      ctx.fillText('Tournament of the Four Winds — press Enter', 640, 268);
    } catch (err) { /* nothing left to draw with */ }
  }
}

// ---- shot scenes -----------------------------------------------------------------------
function applyShot() {
  let name = null;
  try {
    name = new URLSearchParams(window.location.search).get('shot');
  } catch (e) { name = null; }
  if (!name) return;
  let scene = null;
  try { scene = buildShotScene(name); } catch (e) { scene = null; }
  if (!scene) return; // unknown shot name: ignore, show the title
  shotMode = true;
  if (scene.screen) screen = scene.screen;
  if (scene.match) {
    match = scene.match;
    if (scene.match.stage) {
      const st = scene.match.stage;
      const idx = STAGES.findIndex((s) => s.id === (st.id || st));
      if (idx >= 0) selStage.stage = idx;
    }
  }
  if (scene.selectState) {
    if (typeof scene.selectState === 'object') {
      if (scene.selectState.p1 != null) selFighter.p1 = scene.selectState.p1;
      if (scene.selectState.p2 != null) selFighter.p2 = scene.selectState.p2;
      if (scene.selectState.choosing != null) selFighter.choosing = scene.selectState.choosing;
      if (scene.selectState.stage != null) selStage.stage = scene.selectState.stage;
    }
  }
  if (scene.mode) mode = scene.mode;
}

// ---- main loop ---------------------------------------------------------------------------
function update(dt) {
  switch (screen) {
    case 'title': updateTitle(); break;
    case 'mode': updateMode(); break;
    case 'fighter': updateFighter(); break;
    case 'stage': updateStage(); break;
    case 'fight': updateFight(dt); break;
    case 'results': updateResults(); break;
    case 'feats': updateFeats(); break;
    default: break;
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  const now = typeof ts === 'number' ? ts : 0;
  let dt = lastTs ? (now - lastTs) / 1000 : 0.016;
  if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
  if (dt > 0.033) dt = 0.033;
  lastTs = now;
  t += dt;
  try { if (typeof input.update === 'function') input.update(); } catch (e) { /* input must not kill the loop */ }
  handleGlobalKeys();
  if (!shotMode) update(dt);
  draw();
}

// Audio starts on a real gesture, never on load.
window.addEventListener('keydown', () => { audio.ensure(); }, { passive: true });
canvas.addEventListener('pointerdown', () => { audio.ensure(); }, { passive: true });

applyShot();
requestAnimationFrame(frame);
