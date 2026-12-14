// Comic sound effects synthesised with Web Audio, so the app ships no sound files.
const Sfx = (() => {
  let ctx, muted = localStorage.getItem('dd-muted') === '1';
  const ac = () => ctx || (ctx = new AudioContext());

  function tone(type, f0, f1, dur, vol = 0.15, when = 0) {
    if (muted) return;
    const c = ac(), t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur);
  }

  function noise(dur, vol = 0.2, hp = 800, when = 0) {
    if (muted) return;
    const c = ac(), t = c.currentTime + when, b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
  }

  return {
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('dd-muted', muted ? '1' : '0'); return muted; },
    click() { tone('square', 700, 420, 0.05, 0.04); },
    stamp(r) { noise(0.12, 0.22, 500); tone('triangle', 110, 45, 0.2, 0.35); tone('square', 200 + r * 55, 300 + r * 90, 0.12, 0.06, 0.03); },
    jump() { tone('sawtooth', 1100, 60, 0.45, 0.09); noise(0.28, 0.14, 2500, 0.04); tone('square', 120, 1400, 0.18, 0.04, 0.27); },
    nope() { tone('square', 150, 80, 0.28, 0.1); },
    unlock() { [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f * 1.01, 0.16, 0.1, i * 0.07)); },
  };
})();
