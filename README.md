[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/edanteuu/best-two-player-fighting-game-20261129-1200-v3/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/edanteuu/best-two-player-fighting-game-20261129-1200-v3/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# EMBER CLASH: Tournament of the Four Winds

A complete, original two-player fighting game that runs offline in a desktop
browser from static files. Two fighters share one screen, trade blows with
moves of different reach and recovery, and the round ends with a winner.
All art is drawn in code, all sounds are synthesised with WebAudio — no
audio files, no network, no build step.

## Fighters (8)

Every fighter has six distinct moves: light, heavy, launcher (pops the foe
up for a juggle), sweep (knocks down, beats block), projectile (costs
stamina), and super (needs a full super meter).

- **Kessa Ember** — balanced brawler. Super: Meltdown Rush.
- **Rin Gale** — fast rushdown. Super: Tempest Dance.
- **Bram Stone** — armoured grappler. Super: Mountain Fall.
- **Yuki Frost** — long-range zoner. Super: Whiteout (freezes the foe).
- **Zia Volt** — tricky mix-ups. Super: Storm Surge.
- **Mira Tide** — spacing duelist. Super: High Tide.
- **Kaito Storm** — wind-blade duelist. Super: Hurricane Blade.
- **Luna Shade** — shadow assassin. Super: Dark Moon.

## Stages (6)

Every stage has a live, telegraphed hazard or ground rule — a visible
warning appears before it strikes, so a good player can dodge.

- **Ember Foundry** — lava bursts erupt from the floor.
- **Gale Cliffs** — wind gusts push fighters sideways.
- **Stone Garden** — boulders fall from above.
- **Frost Shrine** — frozen, slippery floor (reduced friction).
- **Tide Market** — waves drag fighters across the floor.
- **Thunder Peak** — lightning strikes the arena.

## Modes (4)

- **Versus** — local 2-player, two players on one keyboard.
- **VS CPU** — Easy / Normal / Hard. The CPU blocks, jumps projectiles,
  punishes openings, and mixes launcher, sweep, and super.
- **Arcade Ladder** — beat 7 rivals in a row (Rin, Bram, Yuki, Zia, Mira,
  Kaito, Luna) to become Ember Champion.
- **Training** — a patient dummy with live frame data (startup / active /
  recovery / reach) for every move you land.

## Combat systems

Health 100, super meter (fills as you fight; a full meter fires the super
instead of a projectile), stamina (dash and projectiles cost it). Blocking
with chip damage, crouch-block, dash, jump, throws (unblockable close-range
grabs that knock the foe down — P1: T, P2: semicolon), counter hits (+25%),
combos with a live counter, juggles, knockdowns, a freeze effect,
projectile clashes, a 60-second round timer, best-of-3 rounds, hitstop,
screen shake, KO slow-motion, floating damage numbers, and 27 feats tracked
across play (first win, perfect round, 5- and 10-hit combos, super KO,
freeze KO, ladder champion, a win as each fighter, a win on each stage,
and more). Feats persist in local storage and pop up as toasts mid-fight.

## Controls

- **Player 1:** move A/D, jump W, block S, light F, heavy G, special H,
  sweep V, launcher B, throw T, dash Shift.
- **Player 2:** move Left/Right, jump Up, block Down, light Comma,
  heavy Period, special Slash, sweep M, launcher N, throw Semicolon,
  dash Shift.
- **P** pauses, **H** shows the move list (outside fights, or while
  paused), **Esc** returns to the title screen, **U** mutes. Every menu
  is clickable with the mouse too; Enter advances, arrows move selection.

## How to play

Open the game, pick a mode, pick your fighter (then your rival's fighter),
pick a stage, and fight. Win 2 rounds to take the match. In Arcade, each
win moves you to the next rival; lose once and the ladder resets.

## How to hand it in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` into the output directory and writes `dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

For local play-testing:

```sh
node serve.ts
```

then open `http://localhost:8000/game/index.html` in desktop Chrome.

## Files

- `game/index.html` — the page (canvas 1280×480, loads `./src/main.js`).
- `game/src/main.js` — app: screen state machine, main loop, feats.
- `game/src/engine.js` — combat: hitboxes, rounds, timer, AI, hazards.
- `game/src/fighters.js` — the 8 fighters and their 6 moves each.
- `game/src/stages.js` — the 6 stages and their hazards.
- `game/src/render.js` — drawing fighters, stages, HUD, particles.
- `game/src/screens.js` — menus, fighter/stage select, results, feats.
- `game/src/audio.js` — WebAudio synth SFX and per-stage music loops.
- `game/src/input.js` — keyboard (2-player) and mouse input.
- `game/src/shots.js` — deterministic staged renders for screenshots.
- `main.ts` / `serve.ts` / `vendor/makefun-game.ts` — entrypoint, dev
  server, and the kit's dossier library (copied unchanged).
