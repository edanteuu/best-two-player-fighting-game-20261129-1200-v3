// shots.js — deterministic staged scenes for screenshots.
// buildShotScene(name) returns a scene object the app adopts directly.
// Scenes are built by creating a real match and then setting fields on it
// (hp, positions, states, floaters) — no simulation, no engine stepping,
// so they render identically every time through drawMatch / drawFighterSelect.
import { createMatch } from './engine.js';

function setFighter(f, patch) { Object.assign(f, patch); }

function fightScene() {
  const m = createMatch('kaito', 'luna', 'peak', { mode: 'versus' });
  m.phase = 'fight'; m.phaseT = 1.2; m.timer = 47;
  setFighter(m.p1, { x: 520, y: 400, facing: 1, hp: 62, super: 55, stamina: 80, state: 'attack', move: m.p1.def.moves.light, moveT: 0.12, combo: 3, comboT: 0.8 });
  setFighter(m.p2, { x: 700, y: 400, facing: -1, hp: 48, super: 30, stamina: 64, state: 'hitstun', hitstun: 0.3, combo: 0 });
  m.floaters = [{ x: 700, y: 240, text: 'COUNTER! 24', color: '#ffd23f', t: 0.1, life: 1 }];
  m.shake = 0; m.hitstop = 0;
  return { screen: 'fight', match: m };
}

function superScene() {
  const m = createMatch('yuki', 'bram', 'shrine', { mode: 'versus' });
  m.phase = 'fight'; m.phaseT = 2.0; m.timer = 38;
  setFighter(m.p1, { x: 480, y: 400, facing: 1, hp: 74, super: 0, stamina: 70, state: 'attack', move: m.p1.def.moves.super, moveT: 0.3, combo: 1 });
  setFighter(m.p2, { x: 760, y: 400, facing: -1, hp: 31, super: 45, stamina: 50, state: 'frozen', frozenT: 2.0, combo: 0 });
  m.floaters = [{ x: 640, y: 250, text: 'WHITEOUT!', color: '#bfe8ff', t: 0.1, life: 1.4 }];
  m.shake = 0; m.hitstop = 0;
  return { screen: 'fight', match: m };
}

function koScene() {
  const m = createMatch('kaito', 'luna', 'peak', { mode: 'versus' });
  m.phase = 'roundEnd'; m.phaseT = 0.6; m.timer = 32; m.roundWinner = 1;
  m.p1.wins = 1; m.p2.wins = 0;
  setFighter(m.p1, { x: 500, y: 400, facing: 1, hp: 58, super: 80, stamina: 90, state: 'win', combo: 0 });
  setFighter(m.p2, { x: 760, y: 400, facing: -1, hp: 0, super: 20, stamina: 40, state: 'ko', combo: 0 });
  m.floaters = [];
  m.shake = 0; m.hitstop = 0;
  return { screen: 'fight', match: m };
}

export function buildShotScene(name) {
  if (name === 'fight') return fightScene();
  if (name === 'super') return superScene();
  if (name === 'select') return { screen: 'fighter', selectState: { p1: 6, p2: 7, choosing: 2 } };
  if (name === 'ko') return koScene();
  return null;
}
