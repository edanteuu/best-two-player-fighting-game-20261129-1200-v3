// EMBER CLASH — stages.js
// The six stages of the Tournament of the Four Winds.
// Every hazard is telegraphed: a zone appears in state 'warn' first,
// then flips to 'active' before it can hurt or push anyone, so a good
// player can dodge. The renderer draws st.zones directly.
// No network, no imports — pure data + hazard stepping.
// Seeded RNG lives on the stage state so headless tests repeat.

export const FLOOR_Y = 400;
export const ARENA_LEFT = 40;
export const ARENA_RIGHT = 1240;

export const STAGES = [
  {
    id: 'foundry', name: 'Ember Foundry', sub: 'Lava bursts erupt from the floor',
    palette: { skyTop: '#2b0f08', skyBottom: '#7a2a12', ground: '#3a1c10', groundTop: '#8a4a22', accent: '#ff7a2f', decor: '#ffb347' },
    hazard: { kind: 'lava', desc: 'Lava bursts erupt from the floor — step out of the glowing warning zone.' },
  },
  {
    id: 'cliffs', name: 'Gale Cliffs', sub: 'Wind gusts push fighters sideways',
    palette: { skyTop: '#0e2a3a', skyBottom: '#7fb8c9', ground: '#4a3d2e', groundTop: '#8a7a5c', accent: '#7fe0c3', decor: '#eaf6ff' },
    hazard: { kind: 'wind', desc: 'Wind gusts sweep the cliff — lean against the gust or ride it.' },
  },
  {
    id: 'garden', name: 'Stone Garden', sub: 'Boulders fall from above',
    palette: { skyTop: '#1d2b1a', skyBottom: '#6a8a5a', ground: '#3d3a2e', groundTop: '#7a7260', accent: '#c9b458', decor: '#d9c39a' },
    hazard: { kind: 'boulder', desc: 'Boulders fall from above — the warning shadow marks where one lands.' },
  },
  {
    id: 'shrine', name: 'Frost Shrine', sub: 'Frozen, slippery floor',
    palette: { skyTop: '#0f2233', skyBottom: '#9fc8e8', ground: '#2e4a5e', groundTop: '#bcd9ea', accent: '#6fb7ff', decor: '#eaf6ff' },
    hazard: { kind: 'ice', desc: 'Frozen floor — low friction, so every step slides a little further.' },
  },
  {
    id: 'market', name: 'Tide Market', sub: 'Waves drag fighters across the floor',
    palette: { skyTop: '#12303a', skyBottom: '#3d7ea6', ground: '#274b3d', groundTop: '#5a8a72', accent: '#4fc3e8', decor: '#ffd27f' },
    hazard: { kind: 'wave', desc: 'Waves wash across the market — they drag both fighters sideways.' },
  },
  {
    id: 'peak', name: 'Thunder Peak', sub: 'Lightning strikes the arena',
    palette: { skyTop: '#1a1030', skyBottom: '#5b4a8a', ground: '#2e2a3a', groundTop: '#6a6390', accent: '#b78cff', decor: '#e8d5ff' },
    hazard: { kind: 'bolt', desc: 'Lightning strikes the arena — the warning flash marks where it lands.' },
  },
];

export const STAGE_BY_ID = {};
for (const s of STAGES) STAGE_BY_ID[s.id] = s;

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Tiny mulberry32, seeded per stage so hazard timing repeats in tests.
function nextRand(st) {
  st.rng = (st.rng + 0x6d2b79f5) >>> 0;
  let t = st.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createStageState(stageId) {
  const def = STAGE_BY_ID[stageId] || STAGES[0];
  return {
    def, t: 0, zones: [],
    slippery: def.hazard.kind === 'ice',
    spawnT: 1.6, rng: hashSeed(def.id) ^ 0x9e3779b9,
  };
}

function overlap(f, z) {
  // Fighter body is ~44px wide around x; zone is [x, x+w].
  return f.x + 22 > z.x && f.x - 22 < z.x + z.w;
}

function damageFighter(m, f, amount, label) {
  if (f.hp <= 0 || m.phase !== 'fight') return;
  f.hp = Math.max(0, f.hp - amount);
  m.floaters.push({ x: f.x, y: f.y - 130, text: '-' + amount + ' ' + label, color: '#ffcf5e', t: 0, life: 0.9 });
  m.events.push({ type: 'hazard', kind: m.stageState.def.hazard.kind, target: f.id, damage: amount });
  if (f.hp <= 0) m.events.push({ type: 'ko', by: 'hazard' });
}

// One hazard tick. m is the match: fighters m.p1/m.p2, m.events,
// m.floaters, m.shake. dt is seconds.
export function stepStage(st, m, dt) {
  st.t += dt;
  const kind = st.def.hazard.kind;
  if (kind === 'ice') { st.slippery = true; return; }

  st.spawnT -= dt;
  // Spawn a new telegraphed zone every ~2.4–3.6s, at most two live.
  if (st.spawnT <= 0 && st.zones.length < 2) {
    const w = kind === 'wind' || kind === 'wave' ? 320 + nextRand(st) * 220 : 90 + nextRand(st) * 70;
    const x = ARENA_LEFT + 40 + nextRand(st) * (ARENA_RIGHT - ARENA_LEFT - 80 - w);
    const dir = nextRand(st) < 0.5 ? -1 : 1;
    st.zones.push({ kind, x, w, state: 'warn', t: 0, dir, warnTime: 0.85, activeTime: kind === 'boulder' ? 0.25 : 0.55 });
    st.spawnT = 2.4 + nextRand(st) * 1.2;
  }

  for (const z of st.zones) {
    z.t += dt;
    if (z.state === 'warn' && z.t >= z.warnTime) { z.state = 'active'; z.t = 0; }
  }

  for (const f of [m.p1, m.p2]) {
    if (!f || f.hp <= 0) continue;
    for (const z of st.zones) {
      if (z.state !== 'active' || !overlap(f, z)) continue;
      if (kind === 'lava') {
        if (!z.hit || !z.hit.has(f.id)) {
          (z.hit || (z.hit = new Set())).add(f.id);
          f.vy = -320; f.onGround = false; f.x += (f.x < z.x + z.w / 2 ? -1 : 1) * 26;
          damageFighter(m, f, 8, 'LAVA');
          m.shake = Math.max(m.shake, 5);
        }
      } else if (kind === 'boulder') {
        if (!z.hit || !z.hit.has(f.id)) {
          (z.hit || (z.hit = new Set())).add(f.id);
          f.vx += (f.x < z.x + z.w / 2 ? -260 : 260);
          damageFighter(m, f, 10, 'BOULDER');
          m.shake = Math.max(m.shake, 7);
        }
      } else if (kind === 'bolt') {
        if (!z.hit || !z.hit.has(f.id)) {
          (z.hit || (z.hit = new Set())).add(f.id);
          f.vy = -300; f.onGround = false;
          f.vx += (f.x < z.x + z.w / 2 ? -180 : 180);
          damageFighter(m, f, 12, 'BOLT');
          m.shake = Math.max(m.shake, 8);
        }
      } else if (kind === 'wind') {
        f.vx += z.dir * 340 * dt;
        f.x += z.dir * 55 * dt;
      } else if (kind === 'wave') {
        f.vx += z.dir * 300 * dt;
        f.x += z.dir * 70 * dt;
      }
    }
  }

  st.zones = st.zones.filter((z) => {
    if (z.state === 'warn') return true;
    return z.t < z.activeTime;
  });
}
