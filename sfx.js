// Sounds, made live with Web Audio so the app ships no sound files. Every theme has its own instrument,
// scale and click; ratings climb the scale (higher rating, higher note) and a soft "stamp" lands under each one.
const Snd = (() => {
  let ctx, out, rev, muted = localStorage.getItem('dd-muted') === '1', th = null;
  function ac() {
    if (ctx) return ctx;
    ctx = new AudioContext();
    out = ctx.createGain(); out.gain.value = .9; out.connect(ctx.destination);
    const len = ctx.sampleRate * 1.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const conv = ctx.createConvolver(); rev = ctx.createGain(); conv.buffer = ir;
    rev.connect(conv).connect(ctx.destination);
    return ctx;
  }
  const SCALES = { major: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], minor: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22], japan: [0, 1, 5, 7, 8, 12, 13, 17, 19, 20], blues: [0, 3, 5, 6, 7, 10, 12, 15, 17, 18], whole: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18] };
  // w wave, base Hz, dec decay s, lp filter, part extra partial (ratio), pg its gain, det chorus cents, fenv filter sweep, slide pitch bend, sc scale, rv reverb, ck click kind
  const T = {
    2009: { w: 'square', base: 523, dec: .18, lp: 3000, sc: 'major', rv: .1, ck: 'pop' },                       // comic pops
    2010: { w: 'sine', base: 587, dec: .9, lp: 6000, part: 3, pg: .2, sc: 'major', rv: .35, ck: 'soft' },          // flowers: music box
    2011: { w: 'triangle', base: 494, dec: .5, lp: 5000, part: 2, pg: .2, sc: 'major', rv: .25, ck: 'drop' },      // summer: steel drum
    2012: { w: 'square', base: 330, dec: .25, lp: 1200, sc: 'minor', rv: .15, ck: 'chalk' },                       // chalkboard
    2013: { w: 'square', base: 440, dec: .16, lp: 9000, sc: 'major', rv: .05, ck: 'blip', arp: true },             // pixel: chiptune
    2014: { w: 'triangle', base: 392, dec: .35, lp: 4000, part: 1.5, pg: .3, sc: 'japan', rv: .2, ck: 'wood' },    // pattern bazaar: sitar-ish
    2015: { w: 'sawtooth', base: 262, dec: .25, lp: 1600, sc: 'blues', rv: .1, ck: 'type' },                      // paper punk: typewriter
    2016: { w: 'triangle', base: 330, dec: .7, lp: 1800, part: 2, pg: .25, sc: 'minor', rv: .3, ck: 'leaf' },      // autumn: acoustic pluck
    2017: { w: 'sine', base: 523, dec: 1.1, lp: 5000, det: 6, sc: 'major', rv: .4, ck: 'soft' },                   // watercolor: soft pad
    2018: { w: 'sine', base: 349, dec: .3, lp: 1800, slide: .6, sc: 'major', rv: .15, ck: 'squish' },              // clay: squishy
    2019: { w: 'sine', base: 659, dec: .15, lp: 9000, sc: 'whole', rv: .1, ck: 'blip' },                          // blueprint: beeps
    2020: { w: 'sine', base: 659, dec: 1.1, lp: 9000, part: 1.5, pg: .3, sc: 'whole', rv: .4, ck: 'glass' },       // holo: shimmer
    2021: { w: 'sine', base: 523, dec: .7, lp: 9000, part: 4.2, pg: .25, sc: 'major', rv: .3, ck: 'bubble' },      // y2k chrome
    2022: { w: 'sine', base: 784, dec: 1.4, lp: 9000, part: 2.76, pg: .35, sc: 'major', rv: .45, ck: 'snow' },     // winter: bells
    2023: { w: 'sawtooth', base: 196, dec: .45, lp: 1100, part: 2, pg: .2, sc: 'minor', rv: .2, ck: 'gear' },      // steampunk: brass
    2024: { w: 'sine', base: 587, dec: 1.6, lp: 8000, part: 2.76, pg: .22, sc: 'major', rv: .45, ck: 'glass' },    // aurora glass
    2025: { w: 'sawtooth', base: 220, dec: .5, lp: 1500, part: 2, pg: .15, fenv: true, sc: 'blues', rv: .2, ck: 'spur' }, // western: twang
    2026: { w: 'sawtooth', base: 330, dec: .8, lp: 2200, det: 10, fenv: true, sc: 'minor', rv: .3, ck: 'blip' },   // synthwave
    2027: { w: 'triangle', base: 294, dec: .8, lp: 900, det: 8, sc: 'major', rv: .3, ck: 'vinyl' },                // lo-fi keys
    2028: { w: 'sine', base: 440, dec: 1.5, lp: 6000, det: 14, sc: 'whole', rv: .5, ck: 'glass' },                 // galaxy
    2029: { w: 'sine', base: 392, dec: .6, lp: 2500, slide: 1.4, sc: 'major', rv: .45, ck: 'bubble' },             // underwater
    2030: { w: 'triangle', base: 392, dec: .6, lp: 4000, det: 12, sc: 'whole', rv: .3, ck: 'blip' },               // planets
    2031: { w: 'sine', base: 466, dec: 1.4, lp: 7000, part: 1.5, pg: .3, sc: 'japan', rv: .5, ck: 'glass' },       // astral
    2032: { w: 'sine', base: 698, dec: 1.2, lp: 9000, part: 3, pg: .15, sc: 'major', rv: .45, ck: 'soft' },        // stars: twinkle
    2033: { w: 'sine', base: 523, dec: 1.2, lp: 9000, part: 2.01, pg: .4, sc: 'major', rv: .35, ck: 'coin' },      // gold
    2034: { w: 'sine', base: 784, dec: 1.4, lp: 9000, part: 2.76, pg: .35, sc: 'major', rv: .4, ck: 'snow' },      // christmas night: bells
    'h-newyear': { w: 'sine', base: 659, dec: 1.2, lp: 9000, part: 2.01, pg: .35, sc: 'major', rv: .4, ck: 'coin' },
    'h-valentine': { w: 'sine', base: 587, dec: .9, lp: 6000, part: 3, pg: .2, sc: 'major', rv: .35, ck: 'soft' },
    'h-stpatrick': { w: 'triangle', base: 523, dec: .35, lp: 6000, part: 2, pg: .2, sc: 'major', rv: .2, ck: 'coin' },
    'h-easter': { w: 'sine', base: 659, dec: .4, lp: 6000, slide: 1.3, sc: 'major', rv: .2, ck: 'pop' },
    'h-mothers': { w: 'sine', base: 523, dec: 1, lp: 6000, part: 3, pg: .2, sc: 'major', rv: .35, ck: 'soft' },
    'h-fathers': { w: 'triangle', base: 330, dec: .5, lp: 3000, part: 2, pg: .2, sc: 'major', rv: .2, ck: 'wood' },
    'h-july4': { w: 'square', base: 392, dec: .3, lp: 3500, sc: 'major', rv: .25, ck: 'pop' },
    'h-unity': { w: 'triangle', base: 392, dec: .6, lp: 3000, part: 2, pg: .25, sc: 'major', rv: .3, ck: 'wood' },
    'h-wall': { w: 'sawtooth', base: 220, dec: .3, lp: 2000, sc: 'blues', rv: .15, ck: 'spray' },
    'h-halloween': { w: 'sawtooth', base: 196, dec: .9, lp: 1400, det: 18, sc: 'minor', rv: .5, ck: 'creak' },
    'h-nikolaus': { w: 'sine', base: 784, dec: 1.3, lp: 9000, part: 2.76, pg: .35, sc: 'major', rv: .4, ck: 'snow' },
    'h-xmas': { w: 'sine', base: 880, dec: 1.4, lp: 9000, part: 2.76, pg: .35, sc: 'major', rv: .45, ck: 'snow' },
    'h-birthday': { w: 'square', base: 523, dec: .25, lp: 4000, sc: 'major', rv: .2, ck: 'pop', arp: true },
  };
  const cfg = () => T[th] || T[2026];

  function voice(f, o, when = 0, vol = .12) {
    if (muted) return;
    const c = ac(), t = c.currentTime + when, g = c.createGain(), fl = c.createBiquadFilter(), send = c.createGain();
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.fenv ? o.lp * 2.5 : o.lp, t);
    if (o.fenv) fl.frequency.exponentialRampToValueAtTime(o.lp * .5, t + o.dec);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + o.dec);
    send.gain.value = o.rv ?? .2;
    fl.connect(g); g.connect(out); g.connect(send).connect(rev);
    const osc = (freq, gain, dt = 0, dec = o.dec) => {
      const n = c.createOscillator(), ng = c.createGain();
      n.type = o.w; n.frequency.setValueAtTime(freq, t); n.detune.value = dt;
      if (o.slide) n.frequency.exponentialRampToValueAtTime(freq * o.slide, t + Math.min(o.dec, .25));
      ng.gain.setValueAtTime(gain, t); ng.gain.exponentialRampToValueAtTime(.0005, t + dec);
      n.connect(ng).connect(fl); n.start(t); n.stop(t + o.dec + .05);
    };
    osc(f, 1);
    if (o.part) osc(f * o.part, o.pg, 0, o.dec * .4);
    if (o.det) { osc(f, .6, o.det); osc(f, .6, -o.det); }
  }
  function noise(dur, vol, type, f0, f1 = f0, when = 0, q = 1) {
    if (muted) return;
    const c = ac(), t = c.currentTime + when, b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t);
  }
  function blip(f0, f1, dur, vol = .14, w = 'sine', when = 0) {
    if (muted) return;
    const c = ac(), t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = w; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  const thump = (when = 0, vol = .28) => blip(160, 48, .18, vol, 'sine', when); // the soft stamp landing
  const CLICKS = {
    pop: () => blip(380, 900, .07, .16), soft: () => blip(1200, 1100, .05, .05), drop: () => blip(1400, 500, .09, .1),
    chalk: () => noise(.07, .2, 'highpass', 4000), blip: () => blip(1320, 1320, .035, .06, 'square'), wood: () => noise(.04, .3, 'bandpass', 900, 900, 0, 6),
    type: () => { noise(.025, .3, 'bandpass', 2500, 2500, 0, 3); noise(.02, .15, 'lowpass', 400, 400, .02); }, leaf: () => noise(.08, .14, 'bandpass', 2600, 1800, 0, 2),
    squish: () => blip(260, 120, .1, .18), glass: () => blip(2600, 2500, .12, .05), bubble: () => blip(500, 1400, .08, .12),
    snow: () => noise(.12, .07, 'highpass', 7000), gear: () => { noise(.02, .25, 'bandpass', 3000, 3000, 0, 8); noise(.02, .2, 'bandpass', 2200, 2200, .05, 8); },
    spur: () => { blip(3200, 3000, .05, .05, 'triangle'); blip(3600, 3400, .05, .04, 'triangle', .06); }, vinyl: () => noise(.05, .2, 'highpass', 6000),
    coin: () => { blip(988, 988, .06, .08, 'square'); blip(1319, 1319, .2, .08, 'square', .06); }, spray: () => noise(.18, .1, 'highpass', 5000),
    creak: () => blip(180, 120, .25, .1, 'sawtooth'),
  };
  const note = (deg, when, vol) => { const o = cfg(); voice(o.base * 2 ** (deg / 12), o, when, vol); };
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('dd-muted', muted ? '1' : '0'); return muted; },
    setTheme(cls) { th = cls.startsWith('s-') ? +cls.slice(2) : cls; },
    click() { (CLICKS[cfg().ck] || CLICKS.soft)(); },
    tag() { const o = cfg(); voice(o.base * 2, { ...o, dec: Math.min(o.dec, .25) }, 0, .07); },
    rate(r) {
      const o = cfg(), sc = SCALES[o.sc] || SCALES.major, deg = sc[r - 1];
      thump(0, .24);
      if (o.arp) [0, 4, 7].forEach((x, i) => note(deg + x, .02 + i * .05, .09)); else note(deg, .02, .13);
      if (r <= 3) note(deg - 1, .16, .06);
      if (r === 10) [12, 16, 19, 24].forEach((x, i) => note(x, .14 + i * .07, .08));
    },
    page(dir = 1) { noise(.16, .16, 'bandpass', dir > 0 ? 700 : 2600, dir > 0 ? 2600 : 700, 0, 1.2); },
    menu() { this.click(); note(7, .04, .05); },
    year() { noise(.22, .2, 'bandpass', 600, 3200, 0, 1.4); noise(.2, .14, 'bandpass', 3000, 700, .36, 1.4); note(0, .3, .08); note(7, .36, .08); note(12, .42, .08); },
    jump() { blip(1100, 60, .5, .09, 'sawtooth'); noise(.3, .14, 'highpass', 2500, 2500, .04); blip(120, 1400, .2, .05, 'square', .3); },
    unlock() { [0, 4, 7, 12].forEach((x, i) => note(x, i * .08, .1)); noise(.3, .05, 'highpass', 6000, 9000, .3); },
    wrong() { thump(0, .3); thump(.14, .26); },
    shutter() { noise(.03, .3, 'highpass', 3000); noise(.05, .25, 'bandpass', 1500, 900, .07, 2); },
  };
})();
