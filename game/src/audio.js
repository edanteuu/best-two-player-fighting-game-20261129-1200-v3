// EMBER CLASH — audio.js
// Synthesised sound effects and per-stage music loops, all WebAudio.
// No audio files, no network. Every method is a safe no-op when the
// AudioContext is unavailable (headless runs, blocked autoplay, ...).
// The context is created lazily by ensure(), called from a user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let musicStage = null;
  let musicStep = 0;
  let mutedFlag = false;

  // One short bass-led loop per stage, as semitone offsets from a root.
  // foundry: driving minor; cliffs: airy fifths; garden: heavy slow;
  // shrine: cold sparse; market: rolling wave-like line.
  const PATTERNS = [
    { root: 110.0, bpm: 132, steps: [0, 0, 7, 0, 3, 0, 10, 7] },
    { root: 130.8, bpm: 112, steps: [0, 7, 0, 12, 7, 0, 5, 7] },
    { root: 82.4, bpm: 96, steps: [0, 0, 0, 7, 0, 3, 0, 5] },
    { root: 146.8, bpm: 100, steps: [0, 12, 0, 7, 0, 0, 10, 12] },
    { root: 98.0, bpm: 120, steps: [0, 3, 5, 7, 5, 3, 0, 7] },
  ];
  const STAGE_ORDER = ['foundry', 'cliffs', 'garden', 'shrine', 'market'];

  function patternFor(stageId) {
    let idx = STAGE_ORDER.indexOf(stageId || '');
    if (idx < 0) {
      let h = 0;
      const s = String(stageId || 'foundry');
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
      idx = h % PATTERNS.length;
    }
    return PATTERNS[idx];
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = mutedFlag ? 0 : 0.9;
      master.connect(ctx.destination);
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || !master) return;
    try {
      const t0 = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol || 0.15, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* never break the game for a sound */ }
  }

  function noiseBurst(dur, vol, cutoff, delay) {
    if (!ctx || !master) return;
    try {
      const t0 = ctx.currentTime + (delay || 0);
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff || 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
    } catch (e) { /* never break the game for a sound */ }
  }

  function stopMusic() {
    if (musicTimer !== null) { clearInterval(musicTimer); musicTimer = null; }
    musicStage = null;
    musicStep = 0;
  }

  function music(stageId) {
    if (!stageId) { stopMusic(); return; }
    if (musicStage === stageId && musicTimer !== null) return;
    stopMusic();
    musicStage = stageId;
    musicStep = 0;
    if (!ensure()) return;
    const pat = patternFor(stageId);
    const stepMs = 60000 / pat.bpm / 2;
    musicTimer = setInterval(() => {
      if (!ctx || mutedFlag) { musicStep++; return; }
      try {
        const semis = pat.steps[musicStep % pat.steps.length];
        const f = pat.root * Math.pow(2, semis / 12);
        tone(f, stepMs / 1000 * 0.9, 'triangle', 0.05);
        if (musicStep % 4 === 0) tone(f / 2, stepMs / 1000 * 1.8, 'sine', 0.06);
        if (musicStep % 8 === 6) tone(f * 1.5, stepMs / 1000 * 0.8, 'sine', 0.03);
      } catch (e) { /* keep the loop alive */ }
      musicStep++;
    }, stepMs);
  }

  function sfx(name) {
    if (!ctx || mutedFlag) return;
    try {
      switch (name) {
        case 'hit': tone(190, 0.09, 'square', 0.22, 70); noiseBurst(0.06, 0.18, 1800); break;
        case 'counter': tone(520, 0.08, 'square', 0.2, 180); tone(780, 0.12, 'square', 0.16, 260, 0.05); break;
        case 'block': tone(320, 0.06, 'triangle', 0.14, 240); noiseBurst(0.04, 0.08, 900); break;
        case 'ko': tone(440, 0.5, 'sawtooth', 0.22, 55); noiseBurst(0.4, 0.25, 900); tone(110, 0.6, 'square', 0.15, 40, 0.1); break;
        case 'super': tone(220, 0.35, 'sawtooth', 0.2, 880); tone(440, 0.3, 'square', 0.14, 1320, 0.12); noiseBurst(0.3, 0.15, 3200, 0.05); break;
        case 'jump': tone(300, 0.12, 'sine', 0.12, 620); break;
        case 'dash': noiseBurst(0.09, 0.12, 2400); tone(500, 0.07, 'sine', 0.07, 900); break;
        case 'projectile': tone(660, 0.14, 'sawtooth', 0.13, 220); break;
        case 'select': tone(660, 0.07, 'sine', 0.14); tone(880, 0.09, 'sine', 0.14, 0, 0.06); break;
        case 'feat': tone(523, 0.1, 'sine', 0.16); tone(659, 0.1, 'sine', 0.16, 0, 0.09); tone(784, 0.18, 'sine', 0.18, 0, 0.18); break;
        case 'hazard': tone(140, 0.2, 'sawtooth', 0.2, 60); noiseBurst(0.15, 0.18, 700); break;
        case 'freeze': tone(1200, 0.25, 'sine', 0.14, 2400); tone(900, 0.3, 'triangle', 0.1, 1800, 0.08); break;
        case 'round': tone(392, 0.12, 'square', 0.15); tone(523, 0.2, 'square', 0.15, 0, 0.12); break;
        case 'win': tone(523, 0.12, 'sine', 0.16); tone(659, 0.12, 'sine', 0.16, 0, 0.12); tone(784, 0.12, 'sine', 0.16, 0, 0.24); tone(1047, 0.3, 'sine', 0.18, 0, 0.36); break;
        default: tone(440, 0.07, 'sine', 0.1); break;
      }
    } catch (e) { /* never break the game for a sound */ }
  }

  function setMuted(b) {
    mutedFlag = !!b;
    if (master && ctx) {
      try { master.gain.value = mutedFlag ? 0 : 0.9; } catch (e) { /* ignore */ }
    }
  }

  return {
    ensure,
    sfx,
    music,
    setMuted,
    get muted() { return mutedFlag; },
  };
}
