// EMBER CLASH — fighters.js
// The eight fighters of the Tournament of the Four Winds.
// Each fighter: six distinct moves (light, heavy, launcher, sweep,
// projectile, super) with their own reach / damage / frame data.
// Frame data is in frames at 60fps; the engine converts to seconds.
// No network, no imports — pure data + one state factory.

export const FLOOR_Y = 400;

// Move helper keeps the table compact and consistent.
// damage: hp lost on a clean hit. reach: px from the attacker's centre.
// startup/active/recovery: frames. stamina: cost to start the move.
// knockback: px/s pushed into the foe. launch: upward velocity (0 = none).
function mv(name, damage, reach, startup, active, recovery, stamina, knockback, launch, extra = {}) {
  return { name, damage, reach, startup, active, recovery, stamina, knockback, launch, ...extra };
}

export const FIGHTERS = [
  {
    id: 'kessa', name: 'Kessa Ember', title: 'Balanced Brawler',
    color: '#e8491d', accent: '#ffb347',
    speed: 265, jumpV: 790, weight: 1.0,
    desc: 'Balanced brawler. No weakness, no wasted motion — honest fire.',
    moves: {
      light: mv('Ember Jab', 5, 62, 4, 3, 7, 0, 90, 0),
      heavy: mv('Flame Cross', 11, 78, 10, 4, 15, 0, 240, 0),
      launcher: mv('Rising Cinder', 9, 66, 9, 4, 16, 0, 120, 620),
      sweep: mv('Ash Sweep', 8, 74, 11, 4, 18, 0, 200, 0),
      projectile: mv('Fireball', 8, 0, 12, 2, 20, 15, 150, 0, { projectileSpeed: 520 }),
      super: mv('Meltdown Rush', 26, 92, 14, 8, 26, 0, 480, 300),
    },
  },
  {
    id: 'rin', name: 'Rin Gale', title: 'Fast Rushdown',
    color: '#2fae7d', accent: '#b8ffe9',
    speed: 335, jumpV: 830, weight: 0.85,
    desc: 'Fast rushdown. Strikes first, strikes twice, never stands still.',
    moves: {
      light: mv('Gale Flick', 4, 56, 3, 2, 5, 0, 70, 0),
      heavy: mv('Cyclone Kick', 9, 72, 8, 4, 12, 0, 210, 0),
      launcher: mv('Updraft Kick', 8, 60, 7, 3, 13, 0, 100, 660),
      sweep: mv('Wind Trip', 7, 68, 9, 3, 14, 0, 180, 0),
      projectile: mv('Air Blade', 7, 0, 10, 2, 16, 15, 130, 0, { projectileSpeed: 620 }),
      super: mv('Tempest Dance', 24, 86, 11, 10, 22, 0, 420, 260),
    },
  },
  {
    id: 'bram', name: 'Bram Stone', title: 'Armoured Grappler',
    color: '#8a6d4b', accent: '#d9c39a',
    speed: 200, jumpV: 680, weight: 1.45,
    desc: 'Armoured grappler. Slow feet, stone fists — one clean hit ends rounds.',
    moves: {
      light: mv('Stone Jab', 6, 60, 6, 3, 10, 0, 110, 0),
      heavy: mv('Boulder Slam', 15, 82, 14, 5, 22, 0, 340, 0),
      launcher: mv('Tectonic Upper', 12, 64, 12, 4, 20, 0, 160, 580),
      sweep: mv('Quake Sweep', 10, 78, 13, 4, 22, 0, 240, 0),
      projectile: mv('Rock Shot', 10, 0, 16, 2, 26, 15, 220, 0, { projectileSpeed: 420 }),
      super: mv('Mountain Fall', 30, 96, 18, 8, 30, 0, 560, 420),
    },
  },
  {
    id: 'yuki', name: 'Yuki Frost', title: 'Long-Range Zoner',
    color: '#6fb7ff', accent: '#eaf6ff',
    speed: 240, jumpV: 750, weight: 0.9,
    desc: 'Long-range zoner. Keeps you at arm’s length, then freezes you solid.',
    moves: {
      light: mv('Frost Tap', 4, 68, 5, 3, 8, 0, 80, 0),
      heavy: mv('Icicle Lance', 10, 104, 12, 4, 18, 0, 220, 0),
      launcher: mv('Glacier Rise', 8, 70, 10, 4, 17, 0, 110, 600),
      sweep: mv('Snow Sweep', 7, 80, 11, 4, 17, 0, 180, 0),
      projectile: mv('Snowball', 8, 0, 11, 2, 18, 15, 140, 0, { projectileSpeed: 560 }),
      super: mv('Whiteout', 22, 120, 16, 6, 28, 0, 300, 200, { freeze: 1.6 }),
    },
  },
  {
    id: 'zia', name: 'Zia Volt', title: 'Tricky Mix-Ups',
    color: '#f2c531', accent: '#fff3b0',
    speed: 305, jumpV: 810, weight: 0.9,
    desc: 'Tricky mix-ups. Overhead, low, left, right — guess wrong and pay.',
    moves: {
      light: mv('Spark Jab', 4, 58, 4, 2, 6, 0, 80, 0),
      heavy: mv('Volt Arc', 10, 76, 9, 4, 14, 0, 230, 0),
      launcher: mv('Surge Upper', 9, 62, 8, 4, 15, 0, 110, 640),
      sweep: mv('Static Sweep', 8, 76, 10, 3, 16, 0, 190, 0),
      projectile: mv('Bolt Shot', 7, 0, 9, 2, 15, 15, 130, 0, { projectileSpeed: 680 }),
      super: mv('Storm Surge', 25, 90, 12, 9, 24, 0, 460, 320),
    },
  },
  {
    id: 'mira', name: 'Mira Tide', title: 'Spacing Duelist',
    color: '#3d7ea6', accent: '#9fd8ef',
    speed: 270, jumpV: 760, weight: 1.0,
    desc: 'Spacing duelist. Controls the exact distance where her blade wins.',
    moves: {
      light: mv('Tide Cut', 5, 72, 5, 3, 8, 0, 90, 0),
      heavy: mv('Wave Slash', 11, 96, 11, 4, 16, 0, 250, 0),
      launcher: mv('Rising Tide', 9, 74, 9, 4, 16, 0, 120, 610),
      sweep: mv('Undertow', 8, 82, 11, 4, 17, 0, 200, 0),
      projectile: mv('Water Jet', 8, 0, 12, 2, 19, 15, 150, 0, { projectileSpeed: 540 }),
      super: mv('High Tide', 27, 100, 15, 7, 26, 0, 500, 340),
    },
  },
  {
    id: 'kaito', name: 'Kaito Storm', title: 'Wind-Blade Duelist',
    color: '#8a5cf6', accent: '#d9ccff',
    speed: 290, jumpV: 800, weight: 0.95,
    desc: 'Wind-blade duelist. His sword arrives before you hear the storm.',
    moves: {
      light: mv('Gale Cut', 5, 66, 4, 3, 7, 0, 90, 0),
      heavy: mv('Storm Edge', 11, 84, 10, 4, 15, 0, 240, 0),
      launcher: mv('Skyward Slash', 9, 68, 9, 4, 16, 0, 120, 630),
      sweep: mv('Tempest Sweep', 8, 76, 11, 4, 18, 0, 200, 0),
      projectile: mv('Wind Shuriken', 8, 0, 11, 2, 19, 15, 150, 0, { projectileSpeed: 600 }),
      super: mv('Hurricane Blade', 26, 94, 14, 8, 26, 0, 480, 320),
    },
  },
  {
    id: 'luna', name: 'Luna Shade', title: 'Shadow Assassin',
    color: '#e84393', accent: '#ffc2dd',
    speed: 320, jumpV: 840, weight: 0.85,
    desc: 'Shadow assassin. You never see the strike — only the moon after.',
    moves: {
      light: mv('Shadow Jab', 4, 58, 3, 2, 6, 0, 80, 0),
      heavy: mv('Moon Slash', 10, 80, 9, 4, 14, 0, 230, 0),
      launcher: mv('Eclipse Rise', 9, 64, 8, 4, 15, 0, 110, 640),
      sweep: mv('Umbral Sweep', 8, 74, 10, 3, 16, 0, 190, 0),
      projectile: mv('Umbral Bolt', 7, 0, 10, 2, 16, 15, 130, 0, { projectileSpeed: 640 }),
      super: mv('Dark Moon', 25, 92, 13, 9, 24, 0, 460, 300),
    },
  },
];

export const FIGHTER_BY_ID = {};
for (const f of FIGHTERS) FIGHTER_BY_ID[f.id] = f;

// A live fighter in a match. x = centre, y = feet (floor is y = 400).
// facing: 1 = faces right, -1 = faces left.
export function makeFighterState(id, x, y, facing) {
  const def = FIGHTER_BY_ID[id];
  if (!def) throw new Error('unknown fighter: ' + id);
  return {
    id, def, x, y, vx: 0, vy: 0, facing: facing >= 0 ? 1 : -1,
    hp: 100, maxHp: 100, super: 0, stamina: 100,
    state: 'idle', stateT: 0, move: null, moveT: 0, hasHit: false,
    blocking: false, crouching: false, onGround: true,
    hitstun: 0, blockstun: 0, frozenT: 0,
    combo: 0, comboT: 0, wins: 0, dashT: 0, dashCd: 0, knockedDown: false,
  };
}
