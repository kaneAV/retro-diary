/* global D, Graph, Sfx */
const DIMS = ['Halftone City', 'Watercolor Drift', 'Paper Punk', 'Neon Grid', 'Pattern Bazaar', 'Ink Noir', 'Pixel Brick'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const Y0 = 2009, Y1 = 2027;
const BASE_TAGS = ['school', 'friends', 'family', 'trip', 'sick', 'love', 'sport', 'party', 'music', 'gaming'];
const WORDS = { low: ['OOF.', 'UGH.', 'BLEH.', 'MEH...'], mid: ['HMM!', 'OKAY!', 'ZIP!', 'BOP!'], high: ['POW!', 'BAM!', 'KAPOW!', 'WHAM!', 'FWIP!', 'BOOM!'] };
const ICON = {
  cam: '<svg viewBox="0 0 16 16" class="ic"><path d="M2 5h3l1.5-2h3L11 5h3v8H2z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="9" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  pen: '<svg viewBox="0 0 16 16" class="ic"><path d="M3 13l1-4 7-7 3 3-7 7z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  on: '<svg viewBox="0 0 16 16" class="ic"><path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor"/><path d="M11 5c1.5 1.5 1.5 4.5 0 6M13 3c3 3 3 7 0 10" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  off: '<svg viewBox="0 0 16 16" class="ic"><path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor"/><path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" stroke-width="1.6"/></svg>',
};

let data, photoDir = '', route = null, curDim = null, saveT = null, lock = null;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const get = k => data.e[k] || {};
const rOf = k => get(k).r;
const hue = r => `hsl(${Math.round((r - 1) / 9 * 130)} 78% 42%)`;
const dimOf = y => (y - Y0) % 7;
const mk = (y, m) => `${y}-${D.pad(m)}`;
const inRange = k => +k.slice(0, 4) >= Y0 && +k.slice(0, 4) <= Y1;
const thisYear = () => Math.min(Y1, Math.max(Y0, +D.today().slice(0, 4)));
const monthDays = (y, m) => Array.from({ length: D.daysInMonth(y, m) }, (_, i) => `${mk(y, m)}-${D.pad(i + 1)}`);
const avgMonth = (y, m) => D.avg(monthDays(y, m).map(rOf));
const avgYear = y => D.avg(MONTHS.map((_, i) => rOf(mk(y, i + 1))));
const avgWeek = wk => D.avg(D.daysOfWeek(wk).map(rOf));
const wrote = k => !!(get(k).text || get(k).title);
const isDay = k => k.length === 10;
const photoUrl = n => window.api.photoUrl ? window.api.photoUrl(n) : encodeURI('file:///' + photoDir.replace(/\\/g, '/') + '/' + n);
const goAttr = r => `data-go="${esc(JSON.stringify(r))}"`;
const weekCtx = wk => { const t = D.addDays(wk.slice(1), 3); return { v: 'week', k: wk, y: +t.slice(0, 4), m: +t.slice(5, 7) }; };
function fmt(k, long) {
  const d = D.parseDay(k), wd = (d.getUTCDay() + 6) % 7, mo = MONTHS[d.getUTCMonth()];
  return long ? `${WDL[wd]} ${d.getUTCDate()} ${mo} ${d.getUTCFullYear()}` : `${WD[wd]} ${d.getUTCDate()} ${mo.slice(0, 3)}`;
}

// Every level is one entry in data.e; empty fields are dropped so the file stays small.
function set(k, patch) {
  const e = { ...get(k), ...patch };
  for (const f of Object.keys(e)) if (e[f] === undefined || e[f] === '' || (Array.isArray(e[f]) && !e[f].length)) delete e[f];
  if (Object.keys(e).length) data.e[k] = e; else delete data.e[k];
  clearTimeout(saveT);
  saveT = setTimeout(() => { saveT = null; window.api.save(data); }, 400);
}
addEventListener('beforeunload', () => { if (saveT) { clearTimeout(saveT); window.api.saveSync(data); } });

/* ---------- building blocks ---------- */
const headline = t => `<h1 class="hl">${t.split(' ').map(w => `<span class="w">${[...w].map(c => `<span>${esc(c)}</span>`).join('')}</span>`).join(' ')}</h1>`;
const stamp = r => r ? `<b class="stamp" style="--h:${hue(r)}">${r}</b>` : '<b class="stamp none">?</b>';
const rater = (k, label, val) => `<div class="rate" data-k="${k}"><div class="btns">${Array.from({ length: 10 }, (_, i) =>
  `<button class="rb${rOf(k) === i + 1 ? ' on' : ''}" data-rate="${i + 1}" style="--h:${hue(i + 1)}" aria-label="Rate ${i + 1}">${i + 1}</button>`).join('')}</div>${
  label ? `<span class="avg">${label}: <b>${val ?? '-'}</b></span>` : ''}</div>`;
const notes = (k, ph) => `<textarea class="notes panel" data-field="notes" data-k="${k}" placeholder="${ph}">${esc(get(k).notes)}</textarea>`;
const head = (title, sub) => `<div class="head"><button class="arrow btn" data-step="-1" aria-label="Previous">&lsaquo;</button><div class="htxt">${headline(title)}${
  sub ? `<p class="sub">${sub}</p>` : ''}</div><button class="arrow btn" data-step="1" aria-label="Next">&rsaquo;</button></div>`;

/* ---------- screens ---------- */
const views = {
  timeline() {
    const ty = +D.today().slice(0, 4);
    let h = `<section class="lvl hub">${headline('THE MULTIVERSE OF YOU')}<p class="sub">19 years across 7 dimensions. Pick a year and jump in.</p><div class="years">`;
    for (let y = Y0; y <= Y1; y++) {
      const d = dimOf(y);
      const strip = MONTHS.map((_, i) => { const r = rOf(mk(y, i + 1)); return `<i style="${r ? `background:${hue(r)}` : ''}"></i>`; }).join('');
      const n = Object.keys(data.e).filter(k => isDay(k) && k.startsWith(y + '-') && wrote(k)).length;
      h += `<button class="ycard dim-${d} tilt${y === ty ? ' now' : ''}" ${goAttr({ v: 'year', y })}><span class="ytop"><span class="yname">${y}</span>${stamp(rOf(String(y)))}</span><span class="ydim">${DIMS[d]}</span><span class="mstrip">${strip}</span><span class="ycount">${n} diary ${n === 1 ? 'day' : 'days'}</span>${y === ty ? '<span class="here">YOU ARE HERE</span>' : ''}</button>`;
    }
    return h + '</div></section>';
  },

  year({ y }) {
    const d = dimOf(y), SPANS = [3, 3, 2, 2, 2, 4, 2, 2, 2, 2, 3, 3];
    let h = `<section class="lvl">${head(String(y), `Dimension ${d + 1} of 7: ${DIMS[d]}`)}${rater(String(y), 'months avg', avgYear(y))}${notes(String(y), `Notes on ${y}...`)}
      <div class="links"><button class="btn" ${goAttr({ v: 'graph', y })}>Graph ${y}</button><button class="btn" ${goAttr({ v: 'numbers', y })}>Numbers</button></div><div class="months">`;
    MONTHS.forEach((name, i) => {
      const m = i + 1;
      const dots = monthDays(y, m).map(k => { const r = rOf(k); return `<i class="${wrote(k) ? 'w' : ''}" style="${r ? `background:${hue(r)}` : ''}"></i>`; }).join('');
      h += `<button class="mpanel panel tilt" style="grid-column:span ${SPANS[i]}" ${goAttr({ v: 'month', y, m })}><span class="mtop"><span class="mname">${name}</span>${stamp(rOf(mk(y, m)))}</span><span class="dots">${dots}</span><span class="mavg">days avg ${avgMonth(y, m) ?? '-'}</span></button>`;
    });
    return h + '</div></section>';
  },

  month({ y, m }) {
    const k = mk(y, m), td = D.today();
    let h = `<section class="lvl">${head(`${MONTHS[m - 1]} ${y}`)}${rater(k, 'days avg', avgMonth(y, m))}${notes(k, `Notes on ${MONTHS[m - 1]}...`)}<div class="cal"><span class="ch">Week</span>${WD.map(w => `<span class="ch">${w}</span>`).join('')}`;
    for (const w of D.weeksOfMonth(y, m)) {
      h += `<button class="wcell panel tilt" ${goAttr({ v: 'week', k: w.key, y, m })}><span>Wk ${D.isoWeekNo(w.days[0])}</span>${stamp(rOf(w.key))}</button>`;
      for (const dk of w.days) {
        if (!inRange(dk)) { h += '<span class="dcell off"></span>'; continue; }
        const e = get(dk), out = +dk.slice(5, 7) !== m;
        h += `<button class="dcell panel${out ? ' out' : ''}${dk === td ? ' today' : ''}" ${goAttr({ v: 'day', k: dk })}><span class="dtop"><span class="dn">${+dk.slice(8)}</span>${e.r ? stamp(e.r) : ''}</span><span class="dt">${esc(e.title)}</span><span class="dmeta">${(e.tags || []).map(t => `<i title="${esc(t)}"></i>`).join('')}${e.photos ? ICON.cam : ''}${e.text ? ICON.pen : ''}</span></button>`;
      }
    }
    return h + '</div></section>';
  },

  week({ k }) {
    const days = D.daysOfWeek(k);
    let h = `<section class="lvl">${head(`Week ${D.isoWeekNo(days[0])}`, `${fmt(days[0])} to ${fmt(days[6])} ${days[6].slice(0, 4)}`)}${rater(k, 'days avg', avgWeek(k))}${notes(k, 'Notes on this week...')}<div class="strip">`;
    days.forEach((dk, i) => {
      if (!inRange(dk)) { h += '<span class="wday off"></span>'; return; }
      const e = get(dk);
      h += `<button class="wday panel tilt" ${goAttr({ v: 'day', k: dk })}><span class="wdn">${WD[i]}</span><span class="wdd">${+dk.slice(8)} ${MONTHS[+dk.slice(5, 7) - 1].slice(0, 3)}</span>${stamp(e.r)}<span class="wdt">${esc(e.title)}</span><span class="wdx">${esc((e.text || '').slice(0, 180))}</span></button>`;
    });
    return h + '</div></section>';
  },

  day({ k }) {
    const e = get(k), tags = [...new Set([...BASE_TAGS, ...data.tags])];
    return `<section class="lvl dayv">${head(fmt(k, true), k === D.today() ? 'Today' : '')}
      <div class="dgrid"><div class="dmain">
        <input class="dtitle" data-field="title" data-k="${k}" value="${esc(e.title)}" placeholder="Give this day a headline" maxlength="120">
        ${rater(k)}
        <div class="tags">${tags.map(t => `<button class="tag${(e.tags || []).includes(t) ? ' on' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}<input class="newtag" placeholder="+ new tag, Enter" maxlength="24"></div>
        <textarea class="diary panel" data-field="text" data-k="${k}" placeholder="What happened today?">${esc(e.text)}</textarea>
      </div><div class="dside">
        <div class="photos">${(e.photos || []).map(p => `<figure class="panel"><img src="${photoUrl(p)}" data-big alt=""><button class="x" data-rmphoto="${esc(p)}" aria-label="Remove photo">&times;</button></figure>`).join('')}</div>
        <button class="btn addphoto">+ Add photos</button>
      </div></div></section>`;
  },

  graph({ y }) {
    const start = Date.UTC(y, 0, 1), idx = k => Math.round((D.parseDay(k) - start) / 864e5);
    const total = idx(`${y + 1}-01-01`), days = [], weeks = new Map(), months = [];
    for (let m = 1; m <= 12; m++) {
      const md = monthDays(y, m);
      months.push({ name: MONTHS[m - 1].slice(0, 3), i0: idx(md[0]), i1: idx(md[md.length - 1]) + 1, avg: avgMonth(y, m), r: rOf(mk(y, m)) });
      for (const dk of md) {
        const r = rOf(dk);
        if (r) days.push({ i: idx(dk), r, c: hue(r), go: esc(JSON.stringify({ v: 'day', k: dk })), label: esc(`${fmt(dk)}: ${r}${get(dk).title ? ' - ' + get(dk).title : ''}`) });
        const wk = D.weekKey(dk), w = weeks.get(wk) || { i0: idx(dk), avg: avgWeek(wk) };
        w.i1 = idx(dk) + 1;
        weeks.set(wk, w);
      }
    }
    const yrs = [];
    for (let yy = Y0; yy <= Y1; yy++) { const r = rOf(String(yy)); yrs.push({ y: yy, r, avg: avgYear(yy), c: r ? hue(r) : '', go: esc(JSON.stringify({ v: 'year', y: yy })) }); }
    return `<section class="lvl">${head(`${y} in a line`)}<div class="legend"><span class="lg d">days</span><span class="lg w">week average</span><span class="lg m">month average</span><span class="lg o">your month rating</span></div>
      <div class="chartwrap">${Graph.year({ total, days, weeks: [...weeks.values()], months })}</div>
      <h2 class="h2">All your years</h2><div class="legend"><span class="lg y">your year rating</span><span class="lg a">months average</span></div><div class="chartwrap">${Graph.years(yrs)}</div></section>`;
  },

  numbers({ y }) {
    let h = `<section class="lvl">${head(`${y} by the numbers`)}<p class="sub">Year rating <b>${rOf(String(y)) ?? '-'}</b> &middot; months avg <b>${avgYear(y) ?? '-'}</b></p>
      <div class="tablewrap panel"><table class="num"><tr><th></th><th>Rating</th><th>Days avg</th>${Array.from({ length: 31 }, (_, i) => `<th>${i + 1}</th>`).join('')}</tr>`;
    MONTHS.forEach((name, i) => {
      const m = i + 1, r = rOf(mk(y, m));
      h += `<tr><th class="mn" ${goAttr({ v: 'month', y, m })}>${name.slice(0, 3)}</th><td class="big">${r ?? '-'}</td><td>${avgMonth(y, m) ?? '-'}</td>`;
      for (let d = 1; d <= 31; d++) {
        if (d > D.daysInMonth(y, m)) { h += '<td class="na"></td>'; continue; }
        const dk = `${mk(y, m)}-${D.pad(d)}`, dr = rOf(dk);
        h += `<td class="${dr ? 'n' : 'e'}" style="${dr ? `--h:${hue(dr)}` : ''}" ${goAttr({ v: 'day', k: dk })} title="${fmt(dk)}">${dr ?? ''}</td>`;
      }
      h += '</tr>';
    });
    h += '</table></div><h2 class="h2">Weeks</h2><div class="wgrid">';
    const seen = new Set();
    for (let m = 1; m <= 12; m++) for (const w of D.weeksOfMonth(y, m)) {
      if (seen.has(w.key)) continue;
      seen.add(w.key);
      h += `<button class="wnum panel" ${goAttr(weekCtx(w.key))}><span>Wk ${D.isoWeekNo(w.days[0])}</span><b>${rOf(w.key) ?? '-'}</b><small>days avg ${avgWeek(w.key) ?? '-'}</small></button>`;
    }
    return h + '</div></section>';
  },

  tags({ tag }) {
    const counts = {};
    for (const [k, e] of Object.entries(data.e)) if (isDay(k)) for (const t of e.tags || []) counts[t] = (counts[t] || 0) + 1;
    const all = [...new Set([...BASE_TAGS, ...data.tags, ...Object.keys(counts)])];
    let h = `<section class="lvl">${headline('TAGS')}<p class="sub">Pick a tag to see every day that has it.</p><div class="tags big">${all.map(t => `<button class="tag${t === tag ? ' on' : ''}" ${goAttr({ v: 'tags', tag: t })}>${esc(t)} <small>${counts[t] || 0}</small></button>`).join('')}</div>`;
    if (tag) {
      const ks = Object.keys(data.e).filter(k => isDay(k) && (get(k).tags || []).includes(tag)).sort().reverse();
      h += `<div class="tlist">${ks.length ? ks.map(k => `<button class="trow panel" ${goAttr({ v: 'day', k })}>${stamp(rOf(k))}<span class="trd">${fmt(k, true)}</span><span class="trt">${esc(get(k).title)}</span></button>`).join('') : '<p class="sub">No days with this tag yet.</p>'}</div>`;
    }
    return h + '</section>';
  },
};

/* ---------- navigation ---------- */
const yearOf = r => r.v === 'day' ? +r.k.slice(0, 4) : r.v === 'week' ? (r.y ?? weekCtx(r.k).y) : (r.y ?? null);

function crumbList(r) {
  const c = [['Multiverse', { v: 'timeline' }]], y = yearOf(r);
  if (['year', 'month', 'week', 'day'].includes(r.v)) {
    let m = r.m, wk = r.v === 'week' ? r.k : null;
    if (r.v === 'day') { m = +r.k.slice(5, 7); wk = D.weekKey(r.k); }
    c.push([String(y), { v: 'year', y }]);
    if (m) c.push([MONTHS[m - 1], { v: 'month', y, m }]);
    if (wk) c.push([`Week ${D.isoWeekNo(wk.slice(1))}`, { v: 'week', k: wk, y, m }]);
    if (r.v === 'day') c.push([fmt(r.k), r]);
  } else if (r.v !== 'timeline') c.push([{ graph: `Graph ${r.y}`, numbers: `Numbers ${r.y}`, tags: 'Tags' }[r.v], r]);
  return c;
}
const crumbs = r => crumbList(r).map(([t, rr], i, a) => i === a.length - 1 ? `<span class="cur">${esc(t)}</span>` : `<button ${goAttr(rr)}>${esc(t)}</button>`).join('<span class="sep">/</span>');

function setDim(d) {
  curDim = d;
  document.body.className = (document.body.className.replace(/\bdim-\S+/g, '') + ' dim-' + d).trim().replace(/\s+/g, ' ');
}

function render(anim) {
  const main = $('#view'), top = main.scrollTop;
  main.innerHTML = views[route.v](route);
  $('#crumbs').innerHTML = crumbs(route);
  for (const b of document.querySelectorAll('[data-nav]'))
    b.classList.toggle('on', b.dataset.nav === 'today' ? route.v === 'day' && route.k === D.today() : b.dataset.nav === route.v);
  if (anim) { main.scrollTop = 0; main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); } else main.scrollTop = top;
}

function go(r, quiet) {
  const y = yearOf(r), d = y == null ? 'hub' : dimOf(y);
  const jump = d !== curDim && !quiet;
  route = r;
  const swap = () => { setDim(d); render(true); };
  if (jump) glitch(swap, y == null ? 'THE MULTIVERSE' : `${y} : ${DIMS[d]}`); else swap();
}

function step(dir) {
  const r = route, ok = y => y >= Y0 && y <= Y1;
  let n = null;
  if (['year', 'graph', 'numbers'].includes(r.v)) { if (ok(r.y + dir)) n = { ...r, y: r.y + dir }; }
  else if (r.v === 'month') {
    let y = r.y, m = r.m + dir;
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    if (ok(y)) n = { v: 'month', y, m };
  } else if (r.v === 'week') { const c = weekCtx('w' + D.addDays(r.k.slice(1), 7 * dir)); if (ok(c.y)) n = c; }
  else if (r.v === 'day') { const k = D.addDays(r.k, dir); if (inRange(k)) n = { v: 'day', k }; }
  if (n) { Sfx.click(); go(n); } else Sfx.nope();
}

function nav(n) {
  Sfx.click();
  const y = yearOf(route || { v: 'timeline' }) ?? thisYear();
  if (n === 'timeline' || n === 'tags') go({ v: n });
  else if (n === 'today') go(inRange(D.today()) ? { v: 'day', k: D.today() } : { v: 'timeline' });
  else go({ v: n, y });
}

/* ---------- effects ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function glitch(mid, label) {
  Sfx.jump();
  if (calm.matches) return mid();
  const fx = $('#fx'), cols = ['#ff2a55', '#00e5ff', '#ffe600', '#ffffff', '#111111'];
  fx.innerHTML = Array.from({ length: 12 }, () => `<i class="sl" style="--t:${(Math.random() * 100).toFixed(1)}%;--hh:${(4 + Math.random() * 14).toFixed(1)}%;--dx:${(Math.random() * 40 - 20).toFixed(1)}vw;--c:${pick(cols)}"></i>`).join('') + `<div class="fxlabel">${esc(label)}</div>`;
  fx.classList.remove('on'); void fx.offsetWidth; fx.classList.add('on');
  setTimeout(mid, 230);
  setTimeout(() => fx.classList.remove('on'), 720);
}

function pop(text, x, y) {
  const el = document.createElement('div');
  el.className = 'pop';
  el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px;--rot:${(Math.random() * 24 - 12).toFixed(1)}deg`;
  $('#pops').append(el);
  setTimeout(() => el.remove(), 950);
}

let tiltEl = null;
document.addEventListener('pointermove', e => {
  const t = calm.matches ? null : e.target.closest('.tilt');
  if (tiltEl && tiltEl !== t) tiltEl.style.transform = '';
  tiltEl = t;
  if (!t) return;
  const b = t.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - 0.5, py = (e.clientY - b.top) / b.height - 0.5;
  t.style.transform = `perspective(800px) rotateY(${(px * 12).toFixed(1)}deg) rotateX(${(-py * 12).toFixed(1)}deg) translateY(-4px)`;
});

const drawMute = () => { $('#mute').innerHTML = Sfx.muted ? ICON.off : ICON.on; $('#mute').setAttribute('aria-label', Sfx.muted ? 'Sound off' : 'Sound on'); };

/* ---------- PIN lock ---------- */
async function showLock() {
  const has = await window.api.pinStatus();
  lock = { mode: has ? 'check' : 'set', buf: '', first: null, msg: has ? 'Enter your PIN.' : 'Pick a PIN (4 to 6 digits) to keep your diary private.' };
  document.body.classList.add('locked');
  drawLock();
}

function drawLock() {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  $('#lock').innerHTML = `<div class="lockbox panel">${headline('RETRO DIARY')}<p class="lmsg">${esc(lock.msg)}</p>
    <div class="pin">${Array.from({ length: 6 }, (_, i) => `<i class="${i < lock.buf.length ? 'f' : ''}"></i>`).join('')}</div>
    <div class="pad">${keys.map(k => `<button class="btn" data-key="${k}" aria-label="${k}">${k === 'del' ? '&larr;' : k === 'ok' ? 'OK' : k}</button>`).join('')}</div>
    ${lock.mode === 'check' ? window.api.forgotHtml || '<p class="forgot">Forgot it? Close the app and delete pin.json in %APPDATA%\\dimension-diary. Your diary stays.</p>' : ''}</div>`;
}

function lockFail(msg) {
  lock.buf = '';
  lock.msg = msg;
  Sfx.nope();
  pop('NOPE!', innerWidth / 2, innerHeight / 2 - 170);
  $('#lock').classList.remove('shake'); void $('#lock').offsetWidth; $('#lock').classList.add('shake');
}

async function lockPress(k) {
  if (/^\d$/.test(k)) { if (lock.buf.length < 6) { lock.buf += k; Sfx.click(); } }
  else if (k === 'del') lock.buf = lock.buf.slice(0, -1);
  else if (lock.buf.length < 4) { lock.msg = 'At least 4 digits.'; Sfx.nope(); }
  else if (lock.mode === 'set' && !lock.first) { lock.first = lock.buf; lock.buf = ''; lock.msg = 'Type it again to confirm.'; Sfx.click(); }
  else if (lock.mode === 'set') {
    if (lock.buf === lock.first) { await window.api.pinSet(lock.buf); return unlock(); }
    lock.first = null;
    lockFail("Those didn't match. Pick a PIN again.");
  } else if (await window.api.pinCheck(lock.buf)) return unlock();
  else lockFail('Wrong PIN.');
  drawLock();
}

async function unlock() {
  // The web version keeps the diary encrypted, so it can only load it once the PIN is in.
  if (window.api.loadUnlocked) { data = await window.api.loadUnlocked(); data.e = data.e || {}; data.tags = data.tags || []; }
  lock = null;
  document.body.classList.remove('locked');
  $('#lock').innerHTML = '';
  Sfx.unlock();
  if (!route) go(inRange(D.today()) ? { v: 'day', k: D.today() } : { v: 'timeline' });
}

/* ---------- input ---------- */
document.addEventListener('click', async e => {
  const t = e.target;
  let el;
  if (lock) { if ((el = t.closest('[data-key]'))) lockPress(el.dataset.key); return; }
  if ((el = t.closest('[data-rate]'))) {
    const k = el.closest('.rate').dataset.k, r = +el.dataset.rate, cur = rOf(k);
    set(k, { r: cur === r ? undefined : r });
    const b = el.getBoundingClientRect();
    if (cur !== r) { Sfx.stamp(r); pop(pick(r <= 3 ? WORDS.low : r <= 6 ? WORDS.mid : WORDS.high), b.left + b.width / 2, b.top - 30); } else Sfx.click();
    return render(false);
  }
  if ((el = t.closest('[data-go]'))) { Sfx.click(); return go(JSON.parse(el.dataset.go)); }
  if ((el = t.closest('[data-nav]'))) return nav(el.dataset.nav);
  if ((el = t.closest('[data-step]'))) return step(+el.dataset.step);
  if ((el = t.closest('[data-tag]'))) {
    const tags = new Set(get(route.k).tags), tg = el.dataset.tag;
    if (tags.has(tg)) tags.delete(tg); else tags.add(tg);
    set(route.k, { tags: [...tags] });
    Sfx.click();
    return render(false);
  }
  if (t.closest('.addphoto')) {
    const k = route.k, names = await window.api.addPhotos(k);
    if (names.length) { set(k, { photos: [...(get(k).photos || []), ...names] }); Sfx.stamp(8); render(false); }
    return;
  }
  if ((el = t.closest('[data-rmphoto]'))) {
    if (confirm('Remove this photo from the day? The file stays in your photos folder.')) {
      set(route.k, { photos: (get(route.k).photos || []).filter(p => p !== el.dataset.rmphoto) });
      render(false);
    }
    return;
  }
  if ((el = t.closest('[data-big]'))) { $('#lightbox').innerHTML = `<img src="${esc(el.src)}" alt="">`; $('#lightbox').classList.add('on'); return; }
  if (t.closest('#lightbox')) return $('#lightbox').classList.remove('on');
  if (t.closest('#mute')) { Sfx.toggle(); drawMute(); return Sfx.click(); }
  if (t.closest('#export')) { const out = await window.api.exportData(); if (out) { Sfx.stamp(9); pop('SAVED!', innerWidth / 2, 140); } return; }
  if (t.closest('#import') && window.api.importData) {
    if (saveT) { clearTimeout(saveT); saveT = null; await window.api.save(data); } // a pending save would overwrite the import on reload
    if (await window.api.importData()) location.reload();
    return;
  }
  if (t.closest('#lockbtn')) return showLock();
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.field) set(el.dataset.k, { [el.dataset.field]: el.value });
});

document.addEventListener('keydown', e => {
  if (lock) {
    if (/^\d$/.test(e.key)) lockPress(e.key);
    else if (e.key === 'Backspace') lockPress('del');
    else if (e.key === 'Enter') lockPress('ok');
    return;
  }
  const el = e.target;
  if (el.classList?.contains('newtag') && e.key === 'Enter') {
    const t = el.value.trim().toLowerCase();
    if (!t) return;
    if (!data.tags.includes(t) && !BASE_TAGS.includes(t)) data.tags.push(t);
    set(route.k, { tags: [...new Set([...(get(route.k).tags || []), t])] });
    Sfx.stamp(7);
    return render(false);
  }
  if (el.matches?.('input, textarea')) { if (e.key === 'Escape') el.blur(); return; }
  if (e.key === 'Escape') {
    if ($('#lightbox').classList.contains('on')) return $('#lightbox').classList.remove('on');
    const l = crumbList(route);
    if (l.length > 1) { Sfx.click(); go(l[l.length - 2][1]); }
  } else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
});

/* ---------- start ---------- */
(async () => {
  const r = await window.api.load();
  data = r.data;
  photoDir = r.photoDir;
  data.e = data.e || {};
  data.tags = data.tags || [];
  setDim(dimOf(thisYear()));
  drawMute();
  showLock();
})();
