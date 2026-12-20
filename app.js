// Retro Diary v7: state, views and input. Pure logic lives in core.js, drawing in fx.js/charts.js/deco.js,
// sounds in sfx.js, the year recap in wrapped.js and phone<->PC sync in sync.js.
const YEARS = Array.from({ length: 26 }, (_, i) => 2009 + i);
const BIRTH = 2009;
const MONTHS = Core.MONTHS;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TAGS = ['school', 'friends', 'family', 'trip', 'sick', 'love', 'sport', 'party', 'music', 'gaming'];
const THEME_NAMES = { 2009: 'Halftone City', 2010: 'Flowers', 2011: 'Summer', 2012: 'Chalkboard', 2013: 'Pixel Brick', 2014: 'Pattern Bazaar', 2015: 'Paper Punk', 2016: 'Autumn', 2017: 'Watercolor Drift',
  2018: 'Clay', 2019: 'Blueprint', 2020: 'Holo', 2021: 'Y2K Chrome', 2022: 'Winter', 2023: 'Steampunk', 2024: 'Aurora Glass', 2025: 'Old Western', 2026: 'Synthwave', 2027: 'Lo-fi Room',
  2028: 'Galaxy', 2029: 'Underwater', 2030: 'Planets', 2031: 'Astral', 2032: 'Stars', 2033: 'Gold', 2034: 'Christmas Night' };

const { pad: pad2, dk, daysIn, addDays, avg, hue } = Core;
const iso = d => dk(d.getFullYear(), d.getMonth() + 1, d.getDate());
const NOW = new Date(), TODAY = iso(NOW), THIS_YEAR = NOW.getFullYear();
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ageText = y => y === BIRTH ? 'the year you were born' : y > THIS_YEAR ? `you'll be ${y - BIRTH}` : `you were ${y - BIRTH}`;
const mondayOf = k => addDays(k, -((Core.weekday(k) + 6) % 7));
const weekNo = k => { const thu = addDays(mondayOf(k), 3), y1 = `${thu.slice(0, 4)}-01-01`; let n = 0; for (let x = y1; x <= thu; x = addDays(x, 7)) n++; return n; };
const shortDay = k => `${WD[Core.weekday(k)]} ${+k.slice(8)} ${MONTHS[+k.slice(5, 7) - 1].slice(0, 3)}`;
const fmtDay = k => `${WD[Core.weekday(k)]} ${+k.slice(8)} ${MONTHS[+k.slice(5, 7) - 1]}`;
const monthDays = (y, m) => Array.from({ length: daysIn(y, m) }, (_, i) => dk(y, m, i + 1));

/* ---------- data: one object, saved through window.api (Electron file or encrypted browser storage) ---------- */
let data = null, saveT = null;
const E0 = Object.freeze({ title: '', text: '', notes: '', tags: Object.freeze([]), photos: Object.freeze([]) });
const get = k => data.e[k] || E0;
const rOf = k => get(k).r;
const DEFAULTS = { themes: {}, birthdays: [], holidays: true, autoTags: true, tagColors: {}, cameraFolders: [], backupFolder: '', reminder: { on: false, time: '21:00' }, u: 0 };
const S = () => data.settings;
const isEmpty = e => !e.r && !e.title && !e.text && !e.notes && !e.song && !(e.tags || []).length && !(e.photos || []).length && !(e.voice || []).length && !(e.stickers || []).length;
// every change goes through set(): it stamps the entry for sync; an emptied entry becomes a stamped stub
function set(k, patch) {
  const e = { ...get(k), ...patch, u: Date.now() };
  for (const f of ['r', 'song']) if (e[f] === undefined || e[f] === '') delete e[f];
  data.e[k] = isEmpty(e) ? { u: e.u } : e; // an emptied day stays as a stamped stub so the clearing syncs too
  save();
}
function setSettings(patch) { Object.assign(data.settings, patch, { u: Date.now() }); save(); }
function save() { clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; window.api.save(data); Sync.soon(); }, 400); }
addEventListener('beforeunload', () => { if (saveT) { clearTimeout(saveT); window.api.saveSync(data); } });
const ui = (() => { try { return JSON.parse(localStorage.getItem('rd-ui')) || {}; } catch { return {}; } })(); // non-secret look settings readable before unlock
const saveUi = p => { Object.assign(ui, p); localStorage.setItem('rd-ui', JSON.stringify(ui)); };

const dayKeys = () => Object.keys(data.e).filter(Core.isDay).sort();
const hasEntry = k => Core.hasEntry(data.e[k]);
const streak = () => Core.streak(TODAY, hasEntry);
const longestStreak = y => Core.longest(dayKeys().filter(k => !y || k.startsWith(y + '-')), hasEntry);
const avgMonth = (y, m) => avg(monthDays(y, m).map(rOf));
const avgYear = y => avg(MONTHS.map((_, i) => avgMonth(y, i + 1)));
const themeOf = y => S().themes[y] || 's-' + y;

/* ---------- holidays and birthdays take over a single day ---------- */
function dayTheme(k) { // birthday beats holiday beats the year's theme
  const bs = S().birthdays.filter(b => b.date === `${k.slice(8)}.${k.slice(5, 7)}`);
  if (bs.length) {
    const others = bs.filter(b => !b.me).map(b => b.name), me = bs.some(b => b.me);
    const who = others.length ? others.join(' & ') + (me ? ' and you' : '') : '';
    return { cls: 'h-birthday', label: who ? `Happy birthday, ${who}!` : 'Happy birthday to you!', party: true };
  }
  const h = S().holidays && Core.holidayOf(k);
  return h ? { cls: h[0], label: h[1] } : null;
}
function lockTheme() { const h = Core.holidayOf(TODAY); return (ui.holidays !== false && h && h[0]) || (ui.themes || {})[THIS_YEAR] || 's-' + THIS_YEAR; }

/* ---------- small builders ---------- */
const stamp = r => r ? `<b class="stamp" style="--h:${hue(r)}">${r}</b>` : '<b class="stamp none">?</b>';
const go = r => `data-go="${esc(JSON.stringify(r))}"`;
const rater = (k, label, val) => `<div class="rate" data-k="${k}"><div class="btns">${Array.from({ length: 10 }, (_, i) =>
  `<button class="rb${rOf(k) === i + 1 ? ' on' : ''}" data-rate="${i + 1}" style="--h:${hue(i + 1)}" aria-label="Rate ${i + 1}">${i + 1}</button>`).join('')}</div>${label ? `<span class="avg">${label}: <b>${val ?? '-'}</b></span>` : ''}</div>`;
const notes = (k, ph) => `<textarea class="notes panel" data-f="notes" data-k="${k}" placeholder="${ph}">${esc(get(k).notes)}</textarea>`;
const tagStyle = t => S().tagColors[t] ? ` style="--tc:${esc(S().tagColors[t])}"` : '';
const tagsHtml = k => { const e = get(k); return [...new Set([...TAGS, ...data.tags, ...(e.tags || [])])].map(t => `<button class="tag${(e.tags || []).includes(t) ? ' on' : ''}${(e.auto || []).includes(t) && (e.tags || []).includes(t) ? ' auto' : ''}" data-tag="${esc(t)}"${tagStyle(t)}>${esc(t)}</button>`).join('') + '<input class="newtag" placeholder="+ new tag, Enter" aria-label="New tag">'; };
const headline = t => `<h1 class="hl" aria-label="${esc(t)}">${t.split(' ').map(w => `<span class="w" aria-hidden="true">${[...w].map(c => `<span>${esc(c)}</span>`).join('')}</span>`).join(' ')}</h1>`;
const head = (title, sub) => `<div class="head"><button class="btn arrow" data-step="-1" aria-label="Previous">&lsaquo;</button><div class="grow">${headline(title)}${sub ? `<p class="sub">${sub}</p>` : ''}</div><button class="btn arrow" data-step="1" aria-label="Next">&rsaquo;</button></div>`;
const photoUrl = n => window.api.photoUrl(n);
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };

/* ---------- on this day: offline list in events.js, made once from Wikipedia ---------- */
function onThisDay(k) {
  const items = (typeof EVENTS !== 'undefined' && EVENTS[k]) || [];
  const box = $('#otd');
  if (!box || !items.length) return;
  box.innerHTML = `<div class="panel card otd"><div class="h3">Also on this day in ${k.slice(0, 4)}</div><ul>${items.map(e =>
    `<li>${esc(e.t)}${e.u ? `<a href="${esc(e.u)}" target="_blank" rel="noopener">more</a>` : ''}</li>`).join('')}</ul><p class="src">From Wikipedia's "On this day"</p></div>`;
}

/* ---------- routing ---------- */
let cur = THIS_YEAR, curCls = 's-' + THIS_YEAR, route = { v: 'day', k: TODAY }, back = false, compareY = null, slide = 0, slideT = null;
const yOf = r => r.y || (r.k ? +r.k.slice(0, 4) : null);
const themeFor = r => (r.v === 'day' && dayTheme(r.k)?.cls) || themeOf(yOf(r) || cur);
const today = () => YEARS.includes(THIS_YEAR) ? TODAY : `${cur}-06-10`;

function crumbs() {
  const r = route, c = [['Multiverse', { v: 'years' }]], y = yOf(r);
  if (['year', 'month', 'week', 'day', 'graph', 'numbers', 'wrapped'].includes(r.v)) c.push([String(y), { v: 'year', y }]);
  const m = r.m || (r.k ? +r.k.slice(5, 7) : null);
  if (['month', 'week', 'day'].includes(r.v)) c.push([MONTHS[m - 1], { v: 'month', y, m }]);
  if (r.v === 'week' || r.v === 'day') { const mon = mondayOf(r.k); c.push([`Week ${weekNo(mon)}`, { v: 'week', k: mon }]); }
  if (r.v === 'day') c.push([shortDay(r.k), r]);
  const names = { graph: 'Graph', numbers: 'Numbers', tags: 'Tags', search: 'Search', settings: 'Settings', wrapped: 'Wrapped' };
  if (names[r.v]) c.push([names[r.v], r]);
  return c.map(([t, to], i) => i === c.length - 1 ? `<span class="cur">${esc(t)}</span>` : `<button ${go(to)}>${esc(t)}</button><span class="sep">/</span>`).join('');
}

function yearCard(y) {
  const strip = MONTHS.map((_, m) => { const a = avgMonth(y, m + 1); return a ? `<i style="height:${a * 10}%;--h:${hue(Math.round(a))}"></i>` : '<i class="none"></i>'; }).join('');
  const a = avgYear(y), written = dayKeys().filter(k => k.startsWith(y + '-') && Core.written(data.e[k])).length;
  return `<button class="ycard ${themeOf(y)}" ${go({ v: 'year', y })}>${y === THIS_YEAR ? '<b class="now">YOU ARE HERE</b>' : ''}<span class="in">
    <span class="ytop"><span class="yname">${y}</span>${a ? stamp(Math.round(a)) : ''}</span>
    <span class="age">${ageText(y)}${written ? ` &middot; ${written} diary days` : ''}</span>
    <span class="mstrip">${strip}</span></span></button>`;
}

/* ---------- views ---------- */
function view() {
  const r = route;
  if (r.v === 'years') {
    const keys = dayKeys(), wr = keys.filter(k => Core.written(data.e[k])).length, ra = keys.filter(k => data.e[k].r).length;
    return `${headline('Your years')}<p class="sub">Every year of your life gets its own world. So far you've written ${Core.plural(wr, 'day')} and rated ${ra}. Step into one.</p><div class="years">${YEARS.map(yearCard).join('')}</div>`;
  }
  if (r.v === 'year') return yearView(r.y);
  if (r.v === 'month') return monthView(r.y, r.m);
  if (r.v === 'week') return weekView(r.k);
  if (r.v === 'day') return dayView(r.k);
  if (r.v === 'graph') return graphView(r.y);
  if (r.v === 'numbers') return numbersView(r.y);
  if (r.v === 'search') return searchView(r.q);
  if (r.v === 'settings') return settingsView();
  if (r.v === 'tags') return tagsView(r.t);
  if (r.v === 'wrapped') return Wrapped.view(r.y);
}

function yearView(y) {
  return `${head(String(y), ageText(y))}${rater(String(y), 'months avg', avgYear(y))}${notes(String(y), `Notes on ${y}...`)}
    <div class="links"><button class="btn" ${go({ v: 'graph', y })}>Graph ${y}</button><button class="btn" ${go({ v: 'numbers', y })}>Numbers ${y}</button><button class="btn" ${go({ v: 'wrapped', y })}>${y} Wrapped</button><button class="btn" data-pdf="${y}">Export ${y} as PDF</button></div>
    <div class="months">${MONTHS.map((name, i) => { const m = i + 1, mk = `${y}-${pad2(m)}`;
      const dots = monthDays(y, m).map(k => { const dr = rOf(k); return `<i style="${dr ? `--h:${hue(dr)}` : ''}"></i>`; }).join('');
      return `<button class="mpanel panel" ${go({ v: 'month', y, m })}><span class="mtop">${name}${stamp(rOf(mk))}</span><span class="dots">${dots}</span><span class="mavg">days avg ${avgMonth(y, m) ?? '-'}</span></button>`; }).join('')}</div>`;
}

function monthView(y, m) {
  const mk = `${y}-${pad2(m)}`, last = dk(y, m, daysIn(y, m));
  let cells = ['Week', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="ch">${d}</div>`).join('');
  for (let mon = mondayOf(dk(y, m, 1)); mon <= last; mon = addDays(mon, 7)) {
    cells += `<button class="wcell panel" ${go({ v: 'week', k: mon })}>${weekNo(mon)}${stamp(rOf('w' + mon))}</button>`;
    for (let i = 0; i < 7; i++) {
      const k = addDays(mon, i), e = get(k);
      cells += +k.slice(5, 7) !== m ? '<span class="dcell off"></span>' : `<button class="dcell panel${k === TODAY ? ' today' : ''}" ${go({ v: 'day', k })}><span class="dtop"><span class="dn">${+k.slice(8)}</span>${e.r ? stamp(e.r) : ''}</span><span class="dt">${esc(e.title)}</span></button>`;
    }
  }
  return `${head(`${MONTHS[m - 1]} ${y}`)}${rater(mk, 'days avg', avgMonth(y, m))}${notes(mk, `Notes on ${MONTHS[m - 1]}...`)}<div class="cal">${cells}</div>`;
}

function weekView(mon) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), wk = 'w' + mon;
  const strip = days.map((k, i) => { const e = get(k);
    return `<button class="wday panel${k === TODAY ? ' today' : ''}" ${go({ v: 'day', k })}><span class="wdn">${WD[(i + 1) % 7]}</span><span class="wdd">${shortDay(k).slice(4)}</span>${stamp(e.r)}<span class="wdt">${esc(e.title)}</span><span class="wdx">${esc((e.text || '').slice(0, 160))}</span></button>`; }).join('');
  return `${head(`Week ${weekNo(mon)}`, `${shortDay(mon)} to ${shortDay(days[6])} ${days[6].slice(0, 4)}`)}${rater(wk, 'days avg', avg(days.map(rOf)))}${notes(wk, 'Notes on this week...')}<div class="strip">${strip}</div>`;
}

function photosHtml(k) {
  const ph = get(k).photos || [], shown = ph.slice(0, 2);
  return shown.map((p, i) => `<figure><img src="${esc(photoUrl(p))}" alt="" data-big="${i}"><button class="x" data-rmphoto="${i}" aria-label="Remove photo">&times;</button></figure>`).join('')
    + (ph.length > 2 ? `<button class="addphoto viewall" data-gallery>View all ${ph.length}</button>` : '') + '<button class="addphoto" id="addphoto">+ Add photos</button>';
}

function dayView(k) {
  const e = get(k), y = +k.slice(0, 4), m = +k.slice(5, 7), mon = mondayOf(k), dt = dayTheme(k);
  const week = Array.from({ length: 7 }, (_, i) => { const wk = addDays(mon, i); return `<button class="wd${wk === k ? ' cur' : ''}" ${go({ v: 'day', k: wk })}>${WD[(i + 1) % 7]}${stamp(rOf(wk))}</button>`; }).join('');
  const past = YEARS.filter(py => py < y).map(py => `${py}-${k.slice(5)}`).filter(pk => hasEntry(pk)).reverse();
  return `${dt ? `<div class="ribbon">${esc(dt.label)}</div>` : ''}${head(fmtDay(k), `${y}${k === TODAY ? ' &middot; today' : ''}`)}
    <div class="dgrid">
      <div class="leftcol"><div class="panel card">
        <input class="title" placeholder="Give this day a headline" value="${esc(e.title)}" data-f="title" data-k="${k}">
        ${rater(k)}
        <div class="tags" id="daytags">${tagsHtml(k)}</div>
        <textarea class="diary" placeholder="What happened today?" data-f="text" data-k="${k}">${esc(e.text)}</textarea>
      </div>
      <div id="otd"></div>
      ${past.length ? `<div class="panel card ago"><div class="h3">On this day in your life</div>${past.map(pk => `<button class="trow" ${go({ v: 'day', k: pk })}><span class="trd">${pk.slice(0, 4)}</span>${stamp(rOf(pk))}<span>${esc(get(pk).title || (get(pk).text || '').slice(0, 80))}</span></button>`).join('')}</div>` : ''}</div>
      <div class="side">
        <div class="panel card"><div class="h3">This week</div><div class="week">${week}</div></div>
        <div class="panel card"><div class="h3">Photos</div><div class="photos" id="photos">${photosHtml(k)}</div><div id="roll"></div></div>
        <div class="panel card" id="mchart"><div class="h3">${MONTHS[m - 1]} so far <span class="sub" style="font:14px var(--fb)">avg ${avgMonth(y, m) ?? '-'}</span></div>${monthChart(y, m, k)}</div>
      </div>
    </div>`;
}

function graphView(y) {
  const others = YEARS.filter(o => o !== y && dayKeys().some(k => k.startsWith(o + '-') && data.e[k].r));
  return `${head(`${y} in a line`)}${yearStats(y)}
    <label class="compare">Compare with <select data-compare><option value="">nothing</option>${others.map(o => `<option${o === compareY ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
    <div class="chartwrap">${yearChart(y, compareY)}</div>
    <div class="legend"><span class="lg l">2-week average</span>${compareY ? `<span class="lg c">${compareY}</span>` : ''}<span class="lg d">single days (tap one)</span><span class="lg b">month average under each month</span></div>
    <h2 class="h3" style="margin-top:28px">${y} as a heatmap</h2><div class="chartwrap">${heatmap(y)}</div>
    <h2 class="h3" style="margin-top:28px">All your years</h2><div class="chartwrap">${yearsChart()}</div>`;
}

function numbersView(y) {
  let t = `<tr><th></th><th>Rating</th><th>Avg</th>${Array.from({ length: 31 }, (_, i) => `<th>${i + 1}</th>`).join('')}</tr>`;
  MONTHS.forEach((name, i) => { const m = i + 1;
    t += `<tr><th class="mn" ${go({ v: 'month', y, m })}>${name.slice(0, 3)}</th><td>${rOf(`${y}-${pad2(m)}`) ?? '-'}</td><td>${avgMonth(y, m) ?? '-'}</td>${Array.from({ length: 31 }, (_, d) => {
      if (d + 1 > daysIn(y, m)) return '<td></td>';
      const k = dk(y, m, d + 1), dr = rOf(k);
      return `<td class="${dr ? 'n' : 'e'}" style="${dr ? `--h:${hue(dr)}` : ''}" ${go({ v: 'day', k })} title="${fmtDay(k)}">${dr ?? ''}</td>`; }).join('')}</tr>`; });
  return `${head(`${y} by the numbers`, `year avg ${avgYear(y) ?? '-'}`)}<div class="panel tablewrap"><table class="num">${t}</table></div>`;
}

function searchView(raw) {
  const q = (raw || '').trim().toLowerCase(), hits = [];
  if (q.length > 1) {
    for (const [k, e] of Object.entries(data.e)) {
      const hay = [e.title, e.text, e.notes, (e.tags || []).join(' ')].filter(Boolean).join(' \n ');
      const i = hay.toLowerCase().indexOf(q);
      if (i >= 0) hits.push([k, e, hay, i]);
    }
    hits.sort((a, b) => b[0].replace('w', '').localeCompare(a[0].replace('w', '')));
  }
  const mark = (hay, i) => { const a = Math.max(0, i - 50), snip = hay.slice(a, i + q.length + 70).replace(/\n/g, ' '), j = i - a;
    return (a ? '...' : '') + esc(snip.slice(0, j)) + '<mark>' + esc(snip.slice(j, j + q.length)) + '</mark>' + esc(snip.slice(j + q.length)) + '...'; };
  const label = k => k.startsWith('w') ? `Week ${weekNo(k.slice(1))}, ${k.slice(1, 5)}` : k.length === 4 ? k : k.length === 7 ? `${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}` : `${shortDay(k)} ${k.slice(0, 4)}`;
  const to = k => k.startsWith('w') ? { v: 'week', k: k.slice(1) } : k.length === 4 ? { v: 'year', y: +k } : k.length === 7 ? { v: 'month', y: +k.slice(0, 4), m: +k.slice(5) } : { v: 'day', k };
  return `${headline('Search')}<p class="sub">${q.length > 1 ? `${hits.length} result${hits.length === 1 ? '' : 's'} for "${esc(raw)}"` : 'Type at least 2 letters in the search box.'}</p>
    <div class="tlist">${hits.slice(0, 150).map(([k, e, hay, i]) => `<button class="trow panel" ${go(to(k))}><span class="trd">${label(k)}</span>${Core.isDay(k) ? stamp(e.r) : ''}<span class="snip">${mark(hay, i)}</span></button>`).join('')}</div>`;
}

function tagsView(sel) {
  const counts = {};
  for (const k of dayKeys()) for (const t of data.e[k].tags || []) counts[t] = (counts[t] || 0) + 1;
  const facts = Core.funFacts(data.e);
  let rows = '';
  if (sel) {
    const ks = dayKeys().filter(k => (data.e[k].tags || []).includes(sel)).reverse().slice(0, 60);
    rows = `<div class="tlist">${ks.map(k => `<button class="trow panel" ${go({ v: 'day', k })}><span class="trd">${fmtDay(k)} ${k.slice(0, 4)}</span>${stamp(rOf(k))}<span>${esc(get(k).title)}</span></button>`).join('')}</div>`;
  }
  return `${headline('Tags')}<p class="sub">Tap a tag to see its days.</p><div class="tags" style="margin-top:16px">${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t, n]) =>
    `<button class="tag${t === sel ? ' on' : ''}" ${go({ v: 'tags', t })}${tagStyle(t)}>${esc(t)}<small>${n}</small></button>`).join('') || '<span class="sub">No tags yet.</span>'}</div>${rows}
    <h2 class="h3" style="margin-top:30px">Fun facts</h2>
    ${facts.length ? `<div class="facts">${facts.map(f => `<div class="panel fact">${f.k ? `<button class="linkb" ${go({ v: 'day', k: f.k })}>${esc(f.t)}</button>` : esc(f.t)}</div>`).join('')}</div>` : '<p class="sub">Rate a couple of weeks of days and the fun facts show up here.</p>'}`;
}

function settingsView() {
  const s = S(), pc = !!window.api.pickFolder, opts = sel => YEARS.map(t => `<option value="s-${t}"${sel === 's-' + t ? ' selected' : ''}>${THEME_NAMES[t]}</option>`).join('');
  const allTags = [...new Set([...TAGS, ...data.tags])];
  const card = (title, body, sub) => `<div class="panel card"><div class="h3">${title}</div>${sub ? `<p class="sub">${sub}</p>` : ''}${body}</div>`;
  const left = card('Theme changer', `<div class="tchanger">${YEARS.map(y => `<label class="trow2"><span class="ty">${y}</span><select data-theme="${y}">${opts(themeOf(y))}</select><i class="swatch ${themeOf(y)}"></i></label>`).join('')}</div>
      <button class="btn" data-reset-themes style="margin-top:12px">Reset all themes</button>`, 'Pick a look for any year. Holidays and birthdays still take over their day.')
    + card('Tag colours', `<div class="tcolors">${allTags.map(t => `<label class="tcl"><input type="color" value="${esc(s.tagColors[t] || '#888888')}" data-tagcolor="${esc(t)}"><span>${esc(t)}</span></label>`).join('')}</div><button class="btn" data-reset-tagcolors style="margin-top:10px">Reset tag colours</button>`, 'Pick a colour for each tag.');
  const right = card('Birthdays', `<div class="blist">${s.birthdays.map((b, i) => `<div class="brow"><b>${esc(b.name)}${b.me ? ' (you)' : ''}</b><span>${esc(b.date)}</span><button class="linkx" data-rmbday="${i}" aria-label="Remove ${esc(b.name)}">&times;</button></div>`).join('')}</div>
      <div class="badd"><input id="bname" placeholder="Name" maxlength="30"><input id="bdate" placeholder="DD.MM" maxlength="5"><label class="toggle sm"><input type="checkbox" id="bme"> me</label><button class="btn" data-addbday>Add</button></div>`, 'On these days the diary turns into a birthday party with their name.')
    + card('Extras', `<label class="toggle"><input type="checkbox" data-set="holidays"${s.holidays ? ' checked' : ''}> Holiday themes</label>
      <label class="toggle"><input type="checkbox" data-set="autoTags"${s.autoTags ? ' checked' : ''}> Auto-tags from what I write (English and German)</label>
      ${pc ? `<label class="toggle"><input type="checkbox" data-reminder${s.reminder.on ? ' checked' : ''}> Remind me at <input type="time" value="${esc(s.reminder.time)}" data-remtime> if I haven't written yet</label><p class="sub">With the reminder on, closing the window keeps Retro Diary in the tray.</p>` : ''}`)
    + card(`Holidays in ${cur}`, `<div class="hlist">${Core.holidaysIn(cur).map(([k, n]) => `<button class="tag" ${go({ v: 'day', k })}>${esc(n)} <small>${shortDay(k)}</small></button>`).join('')}</div>`)
    + card('Sync with your phone', Sync.panel(), 'Keeps the PC and the phone on the same diary through a private GitHub repository. Everything is encrypted before it leaves this device.')
    + (window.api.installable ? card('Install on this device', `<button class="btn" data-install ${window.api.installable() ? '' : 'disabled'}>Install Retro Diary</button><p class="sub">On iPhone: tap Share, then "Add to Home Screen".</p>`) : '')
    + card('Backup and import', `<div class="links"><button class="btn" data-export>Export backup</button><button class="btn" data-import>Import backup</button><button class="btn" data-daylog>Import day log</button></div>
      ${pc ? `<p class="sub">Camera folders: Retro Diary suggests photos from the day you're looking at.</p><div class="blist">${s.cameraFolders.map((f, i) => `<div class="brow"><span class="path">${esc(f)}</span><button class="linkx" data-rmfolder="${i}" aria-label="Remove folder">&times;</button></div>`).join('')}</div><button class="btn" data-addfolder>Add a camera folder</button>
      <p class="sub" style="margin-top:14px">Weekly auto-backup to: ${s.backupFolder ? `<b class="path">${esc(s.backupFolder)}</b> <button class="linkx" data-rmbackup aria-label="Turn off auto-backup">&times;</button>` : 'off'}</p><button class="btn" data-backupfolder>${s.backupFolder ? 'Change folder' : 'Pick a folder'}</button>` : ''}`,
      'The day log import fills empty days from a text file with lines like "2019-08-08 - What happened".');
  return `${headline('Settings')}<div class="sgrid"><div class="leftcol">${left}</div><div class="side">${right}</div></div>`;
}

/* ---------- render + theme switching ---------- */
function render() {
  document.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === route.v || (b.dataset.nav === 'today' && route.v === 'day' && route.k === TODAY)));
  $('#crumbs').innerHTML = crumbs();
  $('#view').innerHTML = `<section class="enter${back ? ' back' : ''}">${view()}</section>`;
  back = false;
  if (route.v === 'day') { onThisDay(route.k); cameraRoll(route.k); if (dayTheme(route.k)?.party) setTimeout(() => Fx.confetti(), 250); }
  if (route.v === 'wrapped') Wrapped.start();
  drawStreak();
}
function drawStreak() {
  const n = streak();
  $('#streak').innerHTML = `<svg viewBox="0 0 40 48" aria-hidden="true"><defs><linearGradient id="flameg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--a1)"/><stop offset="1" style="stop-color:var(--a3)"/></linearGradient></defs>
    <path class="fl" d="M20 2c4 9 15 13 15 27a15 15 0 0 1-30 0c0-7 4-11 7-14 0 5 2 8 5 9-3-8 1-15 3-22z" fill="url(#flameg)"/></svg><b>${n}</b>`;
  $('#streak').setAttribute('aria-label', `${n} day${n === 1 ? '' : 's'} in a row`);
}
const MILESTONES = [7, 30, 50, 100, 200, 365];
function checkStreak(before) { const n = streak(); if (n > before && MILESTONES.includes(n)) { Fx.confetti(); toast(`${n}-day streak!`); Snd.unlock(); } drawStreak(); }

function applyTheme(cls) { $('#world').className = cls + ' open'; curCls = cls; Fx.setStyle(cls); Snd.setTheme(cls); $('#deco').innerHTML = DECO[cls] || ''; }
// page turn: the new year (or holiday) swings in with its own look, the page underneath swaps, then it turns away
function flip(cls, title, sub) {
  const f = $('#flip');
  f.innerHTML = `<div class="page ${cls}">${headline(title)}<p class="sub">${esc(sub)}</p></div>`;
  f.className = 'on in'; Snd.setTheme(cls); Snd.year();
  setTimeout(() => { applyTheme(cls); render(); f.className = 'on out'; }, 380);
  setTimeout(() => { f.className = ''; f.innerHTML = ''; }, 700);
}
function goTo(r, sound = 'menu') {
  if (route.v === 'wrapped') Wrapped.stop();
  const toYears = r.v === 'years' && route.v !== 'years';
  route = r;
  const y = yOf(r), cls = themeFor(r), dt = r.v === 'day' && dayTheme(r.k);
  if (toYears) return Fx.jump('MULTIVERSE', () => { if (cls !== curCls) applyTheme(cls); render(); });
  if (y && y !== cur) { cur = y; return flip(cls, dt ? dt.label : String(y), dt ? String(y) : ageText(y)); }
  if (cls !== curCls) return flip(cls, dt ? dt.label : String(cur), dt ? fmtDay(r.k) : ageText(cur));
  if (sound) Snd[sound]();
  render();
}
function step(dir) {
  const r = route;
  back = dir < 0;
  const ok = y => YEARS.includes(y);
  if (r.v === 'week') { const k = addDays(r.k, dir * 7); if (ok(+k.slice(0, 4))) goTo({ v: 'week', k }, 'page'); }
  else if (r.v === 'day') { const k = addDays(r.k, dir); if (ok(+k.slice(0, 4))) { Snd.page(dir); goTo({ v: 'day', k }, null); } }
  else if (r.v === 'month') { let m = r.m + dir, y = r.y; if (m < 1) m = 12, y--; if (m > 12) m = 1, y++; if (ok(y)) goTo({ v: 'month', y, m }, 'page'); }
  else if (['year', 'graph', 'numbers'].includes(r.v)) { const y = r.y + dir; if (ok(y)) goTo({ ...r, y }, 'page'); }
  else if (r.v === 'wrapped') Wrapped.move(dir);
}

/* ---------- photos: gallery, camera roll (PC) ---------- */
function gallery(k, at = 0) {
  const ph = get(k).photos || [];
  $('#lightbox').innerHTML = `<div class="gal panel" role="dialog" aria-label="All photos"><div class="galtop"><b class="h3">${ph.length} photos</b><button class="btn" data-close aria-label="Close">&times;</button></div>
    <div class="galgrid">${ph.map((p, i) => `<figure><img src="${esc(photoUrl(p))}" alt="" data-big="${i}"><button class="x" data-rmphoto="${i}" aria-label="Remove photo">&times;</button></figure>`).join('')}</div></div>`;
  $('#lightbox').classList.add('on', 'galmode');
  if (at) $('#lightbox').querySelectorAll('img')[at]?.scrollIntoView();
}
async function cameraRoll(k) {
  const box = $('#roll');
  if (!box || !window.api.scanDay || !S().cameraFolders.length) return;
  const files = await window.api.scanDay(k, S().cameraFolders);
  if (route.k !== k || !$('#roll') || !files.length) return;
  $('#roll').innerHTML = `<div class="rolltitle">From your camera that day</div><div class="rollgrid">${files.slice(0, 12).map(f => `<button class="rollimg" data-rolladd="${esc(f.path)}" title="Add to this day"><img src="${esc(f.url)}" alt="" loading="lazy"><span>+</span></button>`).join('')}</div>`;
}

/* ---------- PDF book ---------- */
function pdfHtml(y) {
  const months = MONTHS.map((name, i) => {
    const days = monthDays(y, i + 1).filter(k => hasEntry(k) || (get(k).photos || []).length);
    if (!days.length) return '';
    return `<h2>${name}</h2>${days.map(k => { const e = get(k);
      return `<div class="day"><div class="dh"><span class="dd">${fmtDay(k)}</span>${e.r ? `<span class="st" style="background:${hue(e.r)}">${e.r}</span>` : ''}${e.title ? `<b>${esc(e.title)}</b>` : ''}</div>
        ${e.text ? `<p>${esc(e.text).replace(/\n/g, '<br>')}</p>` : ''}
        ${(e.photos || []).length ? `<div class="ph">${e.photos.slice(0, 4).map(p => `<img src="${esc(photoUrl(p))}">`).join('')}</div>` : ''}</div>`; }).join('')}`;
  }).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Retro Diary ${y}</title><style>
    body { font: 12pt Georgia, serif; color: #222; margin: 0; } .cover { height: 95vh; display: grid; place-content: center; text-align: center; page-break-after: always; }
    .cover h1 { font-size: 90pt; margin: 0; } h2 { font-size: 22pt; border-bottom: 2px solid #222; page-break-before: always; } h2:first-of-type { page-break-before: auto; }
    .day { break-inside: avoid; margin: 0 0 14pt; } .dh { display: flex; gap: 8pt; align-items: center; } .dd { font-weight: bold; } .st { color: #fff; border-radius: 4pt; padding: 0 5pt; font-weight: bold; }
    p { margin: 4pt 0; line-height: 1.45; } .ph { display: flex; gap: 6pt; } .ph img { width: 23%; aspect-ratio: 1; object-fit: cover; border-radius: 3pt; }
    @page { margin: 18mm; }</style></head><body><div class="cover"><h1>${y}</h1><p>Retro Diary &middot; ${ageText(y)}</p></div>${months || '<p>No entries this year yet.</p>'}</body></html>`;
}

/* ---------- input ---------- */
document.addEventListener('click', async e => {
  const t = e.target;
  let el;
  if ((el = t.closest('[data-key]'))) return press(el.dataset.key);
  if ((el = t.closest('[data-rate]'))) {
    const k = el.closest('.rate').dataset.k, r = +el.dataset.rate, before = streak(), was = rOf(k);
    set(k, { r: was === r ? undefined : r });
    if (was !== r) { const b = el.getBoundingClientRect(); Snd.rate(r); Fx.burst(b.left + b.width / 2, b.top + b.height / 2, 10 + r * 2, r >= 9); if (r === 10) Fx.confetti(); }
    else Snd.click();
    checkStreak(before);
    el.closest('.btns').querySelectorAll('.rb').forEach(b => b.classList.toggle('on', +b.dataset.rate === rOf(k)));
    if (route.v === 'day' && $('#mchart')) { const y = +k.slice(0, 4), m = +k.slice(5, 7); $('#mchart').innerHTML = `<div class="h3">${MONTHS[m - 1]} so far <span class="sub" style="font:14px var(--fb)">avg ${avgMonth(y, m) ?? '-'}</span></div>${monthChart(y, m, k)}`; const wd = document.querySelector('.wd.cur .stamp'); if (wd) wd.outerHTML = stamp(rOf(k)); }
    return;
  }
  if ((el = t.closest('[data-tag]'))) {
    const k = route.k, en = get(k), tg = el.dataset.tag, before = streak(), tags = [...(en.tags || [])];
    let removed = [...(en.removed || [])];
    if (tags.includes(tg)) { tags.splice(tags.indexOf(tg), 1); if ((en.auto || []).includes(tg)) removed.push(tg); }
    else { tags.push(tg); removed = removed.filter(x => x !== tg); }
    set(k, { tags, removed }); $('#daytags').innerHTML = tagsHtml(k); checkStreak(before); return Snd.tag();
  }
  if ((el = t.closest('[data-go]'))) return goTo(JSON.parse(el.dataset.go));
  if ((el = t.closest('[data-step]'))) return step(+el.dataset.step);
  if ((el = t.closest('[data-nav]'))) {
    const n = el.dataset.nav;
    if (n === 'years') return goTo({ v: 'years' });
    if (n === 'today') return goTo({ v: 'day', k: today() });
    if (n === 'graph' || n === 'numbers') return goTo({ v: n, y: cur });
    return goTo({ v: n });
  }
  if (t.closest('.logo')) return goTo({ v: 'years' });
  if (t.closest('#addphoto')) {
    const k = route.k, names = await window.api.addPhotos(k);
    if (names.length) { set(k, { photos: [...(get(k).photos || []), ...names] }); Snd.shutter(); $('#photos').innerHTML = photosHtml(k); }
    return;
  }
  if ((el = t.closest('[data-rolladd]'))) {
    const k = route.k, names = await window.api.addPhotoPaths(k, [el.dataset.rolladd]);
    if (names.length) { set(k, { photos: [...(get(k).photos || []), ...names] }); Snd.shutter(); $('#photos').innerHTML = photosHtml(k); el.remove(); }
    return;
  }
  if (t.closest('[data-gallery]')) { Snd.click(); return gallery(route.k); }
  if ((el = t.closest('[data-rmphoto]'))) {
    if (!confirm('Remove this photo from the day?')) return;
    const k = route.k, ph = [...(get(k).photos || [])]; ph.splice(+el.dataset.rmphoto, 1); set(k, { photos: ph }); Snd.click();
    $('#photos').innerHTML = photosHtml(k);
    if ($('#lightbox').classList.contains('galmode')) { ph.length > 2 ? gallery(k) : closeBox(); }
    return;
  }
  if ((el = t.closest('[data-big]'))) { $('#lightbox').classList.remove('galmode'); $('#lightbox').innerHTML = `<img src="${esc(el.src)}" alt="">`; $('#lightbox').classList.add('on'); return Snd.click(); }
  if (t.closest('[data-close]') || (t.id === 'lightbox')) return closeBox();
  if (t.closest('#lightbox img')) return closeBox();
  if (t.closest('#mute')) { const m = Snd.toggle(); drawMute(); if (!m) Snd.click(); return; }
  if ((el = t.closest('[data-pdf]'))) {
    Snd.click();
    const html = pdfHtml(+el.dataset.pdf);
    if (window.api.printPdf) { const out = await window.api.printPdf(html, `Retro Diary ${el.dataset.pdf}.pdf`); if (out) toast('PDF saved'); }
    else { const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); setTimeout(() => w.print(), 600); } }
    return;
  }
  // settings
  if (t.closest('[data-reset-themes]')) { setSettings({ themes: {} }); saveUi({ themes: {} }); Snd.click(); applyTheme(themeFor(route)); return render(); }
  if (t.closest('[data-reset-tagcolors]')) { setSettings({ tagColors: {} }); Snd.click(); return render(); }
  if ((el = t.closest('[data-rmbday]'))) { const b = [...S().birthdays]; b.splice(+el.dataset.rmbday, 1); setSettings({ birthdays: b }); Snd.click(); return render(); }
  if (t.closest('[data-addbday]')) {
    const name = $('#bname').value.trim(), date = $('#bdate').value.trim(), [d, m] = date.split('.').map(Number), me = $('#bme').checked;
    if (!name || !/^\d{2}\.\d{2}$/.test(date) || m < 1 || m > 12 || d < 1 || d > daysIn(2024, m)) { toast('Use a name and a date like 30.08'); return Snd.wrong(); }
    setSettings({ birthdays: [...S().birthdays.filter(b => !(me && b.me)), { name, date, ...(me ? { me: true } : {}) }] }); Snd.tag(); return render();
  }
  if (t.closest('[data-addfolder]')) { const f = await window.api.pickFolder('Pick a folder with your photos'); if (f && !S().cameraFolders.includes(f)) { setSettings({ cameraFolders: [...S().cameraFolders, f] }); render(); } return; }
  if ((el = t.closest('[data-rmfolder]'))) { const f = [...S().cameraFolders]; f.splice(+el.dataset.rmfolder, 1); setSettings({ cameraFolders: f }); return render(); }
  if (t.closest('[data-backupfolder]')) { const f = await window.api.pickFolder('Pick a folder for weekly backups'); if (f) { setSettings({ backupFolder: f }); render(); } return; }
  if (t.closest('[data-rmbackup]')) { setSettings({ backupFolder: '' }); return render(); }
  if (t.closest('[data-export]')) { const out = await window.api.exportData(); if (out) { Snd.unlock(); toast('Backup saved'); } return; }
  if (t.closest('[data-import]')) { if (saveT) { clearTimeout(saveT); saveT = null; await window.api.save(data); } if (await window.api.importData()) location.reload(); return; }
  if (t.closest('[data-daylog]')) return importDayLog();
  if (t.closest('[data-install]')) { await window.api.install(); return render(); }
  if ((el = t.closest('[data-sync]'))) return Sync.action(el.dataset.sync);
  if (Wrapped.click(t)) return;
});
function closeBox() { $('#lightbox').classList.remove('on', 'galmode'); $('#lightbox').innerHTML = ''; }
function drawMute() {
  $('#mute').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/>${Snd.muted ? '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' : '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'}</svg>`;
  $('#mute').setAttribute('aria-label', Snd.muted ? 'Sound off' : 'Sound on');
}

async function importDayLog() {
  const f = await pickFile('.txt,text/plain');
  if (!f) return;
  const rows = Core.parseDayLog(await f.text()).filter(row => YEARS.includes(+row.k.slice(0, 4)));
  const fresh = rows.filter(row => !get(row.k).title && !get(row.k).text);
  if (!fresh.length) return toast('Nothing new to import');
  if (!confirm(`Fill ${fresh.length} empty days from this file? Days you already wrote stay as they are.`)) return;
  for (const row of fresh) { const e = get(row.k), tags = [...new Set([...(e.tags || []), ...(S().autoTags ? Core.scanTags(row.text) : [])])]; data.e[row.k] = { ...e, title: row.title, text: row.text, tags, u: Date.now() }; }
  save(); Snd.unlock(); toast(`${fresh.length} days filled`); render();
}
const pickFile = accept => new Promise(res => { const i = Object.assign(document.createElement('input'), { type: 'file', accept }); i.onchange = () => res(i.files[0] || null); i.oncancel = () => res(null); i.click(); });

document.addEventListener('input', e => {
  const el = e.target, f = el.dataset.f;
  if (f) {
    const k = el.dataset.k, before = streak();
    set(k, { [f]: el.value });
    if (k === route.k && (f === 'text' || f === 'title') && S().autoTags) {
      clearTimeout(autoTag.t);
      autoTag.t = setTimeout(() => autoTag(k), 600);
    }
    checkStreak(before);
  }
  if (el.id === 'q') { clearTimeout(el.t); el.t = setTimeout(() => goTo({ v: 'search', q: el.value }, null), 220); }
});
// auto-tags: words in the title or diary switch tags on; a tag you switched off stays off for that day
function autoTag(k) {
  const e = get(k), found = Core.scanTags(`${e.title} ${e.text}`).filter(t => !(e.tags || []).includes(t) && !(e.removed || []).includes(t));
  if (!found.length) return;
  set(k, { tags: [...(e.tags || []), ...found], auto: [...new Set([...(e.auto || []), ...found])] });
  if (route.k === k && $('#daytags')) $('#daytags').innerHTML = tagsHtml(k);
  Snd.tag();
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.theme) {
    const y = +el.dataset.theme, themes = { ...S().themes };
    if (el.value === 's-' + y) delete themes[y]; else themes[y] = el.value;
    setSettings({ themes }); saveUi({ themes }); Snd.click();
    if (themeFor(route) !== curCls) applyTheme(themeFor(route));
    render();
  }
  if (el.dataset.set) { setSettings({ [el.dataset.set]: el.checked }); if (el.dataset.set === 'holidays') saveUi({ holidays: el.checked }); Snd.click(); if (themeFor(route) !== curCls) applyTheme(themeFor(route)); }
  if (el.dataset.tagcolor) { setSettings({ tagColors: { ...S().tagColors, [el.dataset.tagcolor]: el.value } }); }
  if ('reminder' in el.dataset || 'remtime' in el.dataset) setSettings({ reminder: { on: $('[data-reminder]').checked, time: $('[data-remtime]').value || '21:00' } });
  if (el.dataset.compare !== undefined) { compareY = el.value ? +el.value : null; render(); }
});
document.addEventListener('keydown', e => {
  if (!$('#lock').classList.contains('gone')) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); return; }
  const el = e.target;
  if (el.classList?.contains('newtag') && e.key === 'Enter') {
    const tg = el.value.trim().toLowerCase(); if (!tg) return;
    if (!data.tags.includes(tg) && !TAGS.includes(tg)) data.tags.push(tg);
    const en = get(route.k); if (!(en.tags || []).includes(tg)) set(route.k, { tags: [...(en.tags || []), tg] });
    Snd.tag(); return render();
  }
  if (el.matches?.('input, textarea, select')) { if (e.key === 'Escape') el.blur(); return; }
  if (e.key === 'Escape') { if ($('#lightbox').classList.contains('on')) return closeBox(); }
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
});

/* ---------- lock: 4 numbers, checks itself on the 4th ---------- */
let code = '', pinMode = 'check', firstPin = null;
const drawDots = () => document.querySelectorAll('#pdots i').forEach((d, i) => d.classList.toggle('f', i < code.length));
async function press(k) {
  const dots = $('#pdots');
  if ($('#lock').classList.contains('gone') || dots.classList.contains('bad') || dots.classList.contains('ok')) return;
  if (k === 'del') { code = code.slice(0, -1); drawDots(); return Snd.click(); }
  if (code.length >= 4) return;
  code += k; drawDots(); Snd.click();
  if (code.length < 4) return;
  await new Promise(r => setTimeout(r, 160));
  if (pinMode === 'set' && !firstPin) { firstPin = code; code = ''; drawDots(); $('#lmsg').textContent = 'Type it again to confirm'; return; }
  const ok = pinMode === 'set' ? code === firstPin && await window.api.pinSet(code) : await window.api.pinCheck(code);
  if (ok) {
    dots.classList.add('ok'); Snd.unlock();
    const b = dots.getBoundingClientRect(); Fx.burst(b.left + b.width / 2, b.top + b.height / 2, 40, true);
    await unlock();
  } else {
    dots.classList.add('bad'); Snd.wrong();
    $('#lmsg').textContent = pinMode === 'set' ? "Those didn't match. Pick a code again" : 'Nope, try again';
    if (pinMode === 'set') firstPin = null;
    setTimeout(() => { dots.classList.remove('bad'); code = ''; drawDots(); }, 700);
  }
}
async function unlock() {
  if (window.api.loadUnlocked) data = normalize(await window.api.loadUnlocked());
  saveUi({ themes: S().themes, holidays: S().holidays });
  if (location.hash === '#today') route = { v: 'day', k: today() };
  setTimeout(() => {
    $('#lock').classList.add('gone'); $('#world').classList.add('open');
    applyTheme(themeFor(route)); render(); drawMute();
    Sync.start();
  }, 650);
}
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  d.v = d.v || 1; d.e = d.e && typeof d.e === 'object' ? d.e : {}; d.tags = Array.isArray(d.tags) ? d.tags : [];
  d.settings = { ...DEFAULTS, ...(d.settings || {}) };
  d.settings.reminder = { ...DEFAULTS.reminder, ...(d.settings.reminder || {}) };
  return d;
}
async function showLock() {
  const has = await window.api.pinStatus();
  pinMode = has ? 'check' : 'set';
  $('#lmsg').textContent = has ? 'Enter your 4-number code' : 'Pick a 4-number code to keep your diary private';
  $('#forgot').innerHTML = has ? (window.api.forgotHtml || '<p class="hint">Forgot it? Close the app and delete pin.json in %APPDATA%\\dimension-diary. Your diary stays.</p>') : '';
}

/* ---------- start ---------- */
window.api.onGoToday?.(() => { if (data) goTo({ v: 'day', k: today() }); });
(async () => {
  $('#lock').className = lockTheme(); $('#world').className = lockTheme();
  $('#pad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(k => k ? `<button class="btn" data-key="${k}" aria-label="${k === 'del' ? 'Delete' : k}">${k === 'del' ? '&larr;' : k}</button>` : '<span></span>').join('');
  const r = await window.api.load();
  data = normalize(r.data);
  cur = YEARS.includes(THIS_YEAR) ? THIS_YEAR : 2026;
  Fx.setStyle(lockTheme()); Snd.setTheme(lockTheme());
  $('#deco').innerHTML = '';
  drawMute();
  showLock();
  if (window.api.pickFolder) Sync.start(); // desktop app: sync on startup, before unlocking
})();
