// Background particles and bursts for every theme, drawn on one canvas.
const FX = {
  2009: ['star', 'float', 20], 2010: ['leaf', 'fall', 18], 2011: ['spark', 'twinkle', 22], 2012: ['dot', 'fall', 30], 2013: ['square', 'float', 18],
  2014: ['dot', 'drift', 22], 2015: ['tri', 'drift', 16], 2016: ['leaf', 'fall', 22], 2017: ['blob', 'float', 14], 2018: ['blob', 'float', 12],
  2019: ['plus', 'twinkle', 24], 2020: ['spark', 'drift', 24], 2021: ['bubble', 'float', 16], 2022: ['flake', 'fall', 40], 2023: ['gear', 'drift', 9],
  2024: ['spark', 'twinkle', 26], 2025: ['dot', 'drift', 26], 2026: ['spark', 'float', 28], 2027: ['drop', 'fall', 60],
  2028: ['star', 'twinkle', 40], 2029: ['fish', 'drift', 14], 2030: ['dot', 'twinkle', 18], 2031: ['spark', 'twinkle', 30],
  2032: ['star', 'twinkle', 36], 2033: ['spark', 'twinkle', 30], 2034: ['flake', 'fall', 45],
  'h-newyear': ['spark', 'twinkle', 44], 'h-valentine': ['heart', 'float', 24], 'h-stpatrick': ['clover', 'fall', 20], 'h-easter': ['egg', 'float', 12],
  'h-mothers': ['heart', 'float', 16], 'h-fathers': ['dot', 'drift', 12], 'h-july4': ['star', 'twinkle', 36], 'h-unity': ['star', 'float', 18],
  'h-wall': ['dot', 'fall', 30], 'h-halloween': ['bat', 'drift', 10], 'h-nikolaus': ['star', 'fall', 22], 'h-xmas': ['flake', 'fall', 55], 'h-birthday': ['balloon', 'float', 14],
};


const Fx = (() => {
  const cv = document.getElementById('fx'), g = cv.getContext('2d');
  let W, H, amb = [], bursts = [], cols = [], cfg = ['dot', 'float', 10];
  const resize = () => { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; };
  addEventListener('resize', resize); resize();
  const rnd = (a, b) => a + Math.random() * (b - a);
  function shape(p) {
    const s = p.s * devicePixelRatio;
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = p.a; g.fillStyle = g.strokeStyle = p.c;
    switch (p.k) {
      case 'square': g.fillRect(-s, -s, s * 2, s * 2); break;
      case 'tri': g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * 1.2, s); g.lineTo(-s * 1.2, s); g.fill(); break;
      case 'plus': g.lineWidth = s * .5; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); break;
      case 'drop': g.lineWidth = Math.max(1, s * .3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, s * 4); g.stroke(); break;
      case 'bubble': g.lineWidth = Math.max(1, s * .25); g.beginPath(); g.arc(0, 0, s * 1.5, 0, 7); g.stroke(); break;
      case 'blob': g.filter = `blur(${s}px)`; g.beginPath(); g.arc(0, 0, s * 3, 0, 7); g.fill(); break;
      case 'gear': g.lineWidth = s * .6; g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? s * 2 : s * 2.6, a = i * Math.PI / 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, s * .9, 0, 7); g.fill(); break;
      case 'leaf': g.beginPath(); g.moveTo(0, -s * 2); g.quadraticCurveTo(s * 1.6, 0, 0, s * 2); g.quadraticCurveTo(-s * 1.6, 0, 0, -s * 2); g.fill(); break;
      case 'flake': g.lineWidth = Math.max(1, s * .35); g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.moveTo(Math.cos(a) * s * 1.8, Math.sin(a) * s * 1.8); g.lineTo(-Math.cos(a) * s * 1.8, -Math.sin(a) * s * 1.8); } g.stroke(); break;
      case 'fish': g.beginPath(); g.ellipse(0, 0, s * 2.2, s * 1.2, 0, 0, 7); g.moveTo(-s * 1.8, 0); g.lineTo(-s * 3.2, -s * 1.1); g.lineTo(-s * 3.2, s * 1.1); g.fill(); break;
      case 'clover': for (const [cx, cy] of [[0, -s], [-s * .95, s * .3], [s * .95, s * .3]]) { g.beginPath(); g.arc(cx, cy, s * .85, 0, 7); g.fill(); } g.lineWidth = s * .35; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .3, s * 1.6, s * .9, s * 2.2); g.stroke(); break;
      case 'egg': g.beginPath(); g.ellipse(0, 0, s * 1.4, s * 1.9, 0, 0, 7); g.fill(); g.globalAlpha *= .6; g.fillStyle = '#fff'; g.fillRect(-s * 1.4, -s * .2, s * 2.8, s * .45); break;
      case 'bat': g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-s * 1.5, -s * 1.6, -s * 3.2, -s * .4); g.quadraticCurveTo(-s * 2.2, -s * .2, -s * 1.8, s * .6); g.quadraticCurveTo(-s * .9, 0, 0, s * .8); g.quadraticCurveTo(s * .9, 0, s * 1.8, s * .6); g.quadraticCurveTo(s * 2.2, -s * .2, s * 3.2, -s * .4); g.quadraticCurveTo(s * 1.5, -s * 1.6, 0, 0); g.fill(); break;
      case 'balloon': g.beginPath(); g.ellipse(0, 0, s * 1.8, s * 2.2, 0, 0, 7); g.fill(); g.lineWidth = 1; g.globalAlpha *= .6; g.beginPath(); g.moveTo(0, s * 2.2); g.quadraticCurveTo(s, s * 3.5, 0, s * 5); g.stroke(); break;
      case 'heart': g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 2, -s * .3, -s * .8, -s * 1.8, 0, -s * .6); g.bezierCurveTo(s * .8, -s * 1.8, s * 2, -s * .3, 0, s); g.fill(); break;
      case 'star': case 'spark': {
        const n = p.k === 'star' ? 5 : 4, inner = p.k === 'star' ? .45 : .25;
        g.beginPath();
        for (let i = 0; i < n * 2; i++) { const r = i % 2 ? s * inner : s * 1.4, a = i * Math.PI / n; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
        g.fill(); break;
      }
      default: g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill();
    }
    g.restore();
  }
  function spawn(any) {
    const [k, m] = cfg, d = devicePixelRatio;
    const p = { k, m, c: cols[Math.floor(Math.random() * cols.length)], s: rnd(2, k === 'blob' ? 9 : 5.5), rot: k === 'drop' ? .12 : ['fish', 'balloon', 'bat', 'egg'].includes(k) ? rnd(-.2, .2) : rnd(0, 6), vr: k === 'drop' || ['fish', 'balloon', 'bat', 'egg'].includes(k) ? 0 : k === 'gear' ? (Math.random() < .5 ? -.008 : .008) : rnd(-.01, .01), a: rnd(.25, .7), t: rnd(0, 6) };
    p.x = rnd(0, W); p.y = any ? rnd(0, H) : (m === 'fall' ? -20 : m === 'float' ? H + 20 : rnd(0, H));
    p.vx = m === 'drift' ? rnd(.2, .6) * d : rnd(-.15, .15) * d;
    p.vy = m === 'fall' ? (k === 'drop' ? rnd(4, 7) : rnd(.4, 1.1)) * d : m === 'float' ? -rnd(.2, .6) * d : 0;
    return p;
  }
  function setStyle(cls) {
    const y = cls.startsWith('s-') ? +cls.slice(2) : cls;
    const cs = getComputedStyle(document.getElementById('world')), fx = cs.getPropertyValue('--fx').trim();
    cols = fx ? fx.split(',').map(c => c.trim()) : ['--a1', '--a2', '--a3'].map(v => cs.getPropertyValue(v).trim());
    cfg = FX[y];
    amb = Array.from({ length: cfg[2] }, () => spawn(true));
  }
  function burst(x, y, n, big) {
    const d = devicePixelRatio, k = ['drop', 'blob', 'gear', 'fish', 'flake', 'bat', 'balloon', 'egg', 'clover'].includes(cfg[0]) ? 'dot' : cfg[0];
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(2, big ? 9 : 6) * d;
      bursts.push({ k, c: cols[i % cols.length], s: rnd(3, big ? 7 : 5), x: x * d, y: y * d, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2 * d, rot: rnd(0, 6), vr: rnd(-.2, .2), a: 1, life: 1 });
    }
  }
  function confetti() { for (let i = 0; i < 90; i++) bursts.push({ k: ['square', 'tri', 'star', 'dot'][i % 4], c: cols[i % 3], s: rnd(3, 6), x: rnd(0, W), y: -rnd(0, H * .4), vx: rnd(-1, 1), vy: rnd(2, 5) * devicePixelRatio, rot: rnd(0, 6), vr: rnd(-.2, .2), a: 1, life: 2.2, fall: true }); }
  (function tick() {
    g.clearRect(0, 0, W, H);
    for (const p of amb) {
      p.t += .02; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      if (p.m === 'twinkle') p.a = .25 + .45 * (.5 + .5 * Math.sin(p.t * 1.6));
      if (p.m === 'float') p.x += Math.sin(p.t) * .3;
      if (p.y < -40 || p.y > H + 40 || p.x > W + 40 || p.x < -40) Object.assign(p, spawn(false));
      shape(p);
    }
    bursts = bursts.filter(p => (p.life -= p.fall ? .006 : .022) > 0);
    for (const p of bursts) { p.x += p.vx; p.y += p.vy; p.vy += p.fall ? .02 : .25 * devicePixelRatio; p.vx *= .98; p.rot += p.vr; p.a = Math.min(1, p.life); shape(p); }
    requestAnimationFrame(tick);
  })();
  // the v1 "dimension jump": glitch slices in the theme's colours and a big label, used when opening the Multiverse
  function jump(label, swap) {
    const el = document.getElementById('jump'), cs = getComputedStyle(document.getElementById('world'));
    const c = ['--a1', '--a2', '--a3', '--ink'].map(v => cs.getPropertyValue(v).trim());
    el.innerHTML = Array.from({ length: 12 }, () => `<i class="sl" style="--t:${rnd(0, 100).toFixed(1)}%;--hh:${rnd(4, 18).toFixed(1)}%;--dx:${rnd(-20, 20).toFixed(1)}vw;--c:${c[Math.floor(Math.random() * c.length)]}"></i>`).join('') + `<div class="jlabel">${label}</div>`;
    el.className = 'on'; Snd.jump();
    setTimeout(swap, 300);
    setTimeout(() => { el.className = ''; el.innerHTML = ''; }, 760);
  }
  return { setStyle, burst, confetti, jump };
})();

