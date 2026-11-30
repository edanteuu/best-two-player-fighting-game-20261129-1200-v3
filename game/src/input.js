// input.js — keyboard (2-player) and mouse input for EMBER CLASH.
//
// Keyboard mapping (per the design spec):
//   P1: move A/D, jump W, block S, light F, heavy G, special H,
//       sweep V, launcher B, dash ShiftLeft.
//   P2: move ArrowLeft/ArrowRight, jump ArrowUp, block ArrowDown,
//       light Comma, heavy Period, special Slash, sweep KeyM,
//       launcher KeyN, dash ShiftRight.
// 'down' in the input object = S for P1 / ArrowDown for P2 (crouch),
// and 'block' is the same key (crouch-block).
//
// Special / super: the special key sets BOTH 'projectile' and 'super' to
// true while held. input.js does not know the super meter; the ENGINE
// decides: if the meter is full, super=true fires the super, otherwise
// projectile=true fires the projectile. The engine must prioritise the
// super when the meter is full.

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', launcher: 'KeyB', sweep: 'KeyV',
  projectile: 'KeyH', super: 'KeyH', dash: 'ShiftLeft', throw: 'KeyT',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', block: 'ArrowDown',
  light: 'Comma', heavy: 'Period', launcher: 'KeyN', sweep: 'KeyM',
  projectile: 'Slash', super: 'Slash', dash: 'ShiftRight', throw: 'Semicolon',
};
const FIELDS = ['left', 'right', 'down', 'jump', 'block', 'light', 'heavy', 'launcher', 'sweep', 'projectile', 'super', 'dash', 'throw'];
const PREVENT = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

function blankInput() {
  const o = {};
  for (const f of FIELDS) o[f] = false;
  return o;
}

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set(); // keydown edges accumulating between update() calls
  let justPressed = new Set(); // snapshot of edges since the last update()
  const clicks = [];
  const input = {
    p1: blankInput(),
    p2: blankInput(),
    mouse: { x: 0, y: 0 },
    update,
    consumeClick,
    wasPressed,
    isDown,
  };

  function onKeyDown(e) {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  }
  function onKeyUp(e) { held.delete(e.code); }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    clicks.push({ x: input.mouse.x, y: input.mouse.y });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function update() {
    for (const f of FIELDS) {
      input.p1[f] = held.has(P1_KEYS[f]);
      input.p2[f] = held.has(P2_KEYS[f]);
    }
    // Snapshot the edges since the last update, then clear the live set.
    // wasPressed() reads the snapshot, so it works whether the app checks
    // it before or after calling update() in a frame.
    justPressed = new Set(pressed);
    pressed.clear();
  }
  function consumeClick() { return clicks.length ? clicks.shift() : null; }
  function wasPressed(code) { return justPressed.has(code); }
  function isDown(code) { return held.has(code); }
  return input;
}
