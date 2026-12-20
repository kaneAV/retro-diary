// Pure diary logic shared by the page and the node tests: dates, holidays, auto-tags, streaks,
// fun facts, the day-log import and the sync merge. No DOM in here.
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WDS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  const dk = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const utc = k => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (k, n) => { const d = utc(k); d.setUTCDate(d.getUTCDate() + n); return dk(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
  const weekday = k => utc(k).getUTCDay();
  const avg = a => { const v = a.filter(x => typeof x === 'number'); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null; };
  // 1-9 run red to green; a 10 is blue because it is the rarest
  const hue = r => r >= 10 ? 'hsl(214 92% 54%)' : `hsl(${Math.round((r - 1) / 8 * 125)} 78% 46%)`;
  const plural = (n, w) => `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`;
  const human = k => `${+k.slice(8)} ${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
  const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k);
  const written = e => !!(e && (e.title || e.text));
  const hasEntry = e => !!(e && (e.r || e.title || e.text));

  /* holidays */
  function easter(y) { // anonymous Gregorian algorithm
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return dk(y, Math.floor(n / 31), (n % 31) + 1);
  }
  const FIXED = {
    '01-01': ['h-newyear', 'New Year'], '12-31': ['h-newyear', "New Year's Eve"], '02-14': ['h-valentine', "Valentine's Day"], '03-17': ['h-stpatrick', "St. Patrick's Day"],
    '07-04': ['h-july4', '4th of July'], '10-03': ['h-unity', 'Tag der Deutschen Einheit'], '10-31': ['h-halloween', 'Halloween'], '11-09': ['h-wall', 'Tag des Mauerfalls'],
    '12-06': ['h-nikolaus', 'Nikolaus'], '12-24': ['h-xmas', 'Heiligabend'], '12-25': ['h-xmas', 'Christmas Day'], '12-26': ['h-xmas', 'Boxing Day'],
  };
  function holidayOf(k) {
    const y = +k.slice(0, 4), e = easter(y), firstSun = 1 + (7 - weekday(dk(y, 5, 1))) % 7;
    if (k === e) return ['h-easter', 'Easter Sunday'];
    if (k === addDays(e, 1)) return ['h-easter', 'Easter Monday'];
    if (k === addDays(e, 39)) return ['h-fathers', 'Vatertag'];           // Christi Himmelfahrt
    if (k === dk(y, 5, firstSun + 7)) return ['h-mothers', 'Muttertag'];  // 2nd Sunday in May
    return FIXED[k.slice(5)] || null;
  }
  function holidaysIn(y) {
    const out = [];
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= daysIn(y, m); d++) { const k = dk(y, m, d), h = holidayOf(k); if (h && !out.some(o => o[1] === h[1])) out.push([k, h[1]]); }
    return out;
  }

  /* auto-tags: English and German words, matched as whole words (umlauts included) */
  const WORDS = {
    school: 'school|class(?:es)?|lessons?|exams?|tests?|teachers?|homework|maths?|schule|klasse|unterricht|klausur(?:en)?|prüfung(?:en)?|lehrer(?:in)?|hausaufgaben|abi(?:tur)?|referat|präsentation|mathe',
    friends: 'friends?|hung out|hanging out|met up|mates?|freund\\p{L}*|kumpel\\p{L}*|getroffen|abgehangen|rumgehangen|gechillt',
    family: 'mum|mom|mama|mother|dad|papa|father|brother|sister|grandma|grandpa|family|parents|uncle|aunt|cousin|mutter|vater|bruder|schwester|oma|opa|familie|eltern|onkel|tante|cousine',
    trip: 'trip|train|flight|plane|airport|travell?ed|travel|holiday|vacation|beach|hotel|reise|urlaub|ausflug|zug|flug(?:zeug)?|flughafen|strand|meer|wandern',
    sick: 'sick|ill|fever|flu|doctor|hospital|headache|krank|fieber|erkältet|erkältung|grippe|arzt|ärztin|krankenhaus|kopfschmerzen',
    love: 'date|dates|dating|crush|kiss(?:ed)?|girlfriend|boyfriend|in love|verliebt|kuss|geküsst|schwarm',
    sport: 'gym|football|soccer|running|training|workout|swimming|basketball|tennis|fitness|fußball|joggen|gejoggt|laufen|schwimmen|sport|volleyball',
    party: 'party|parties|partys|club|celebrat\\p{L}*|feier\\p{L}*|gefeiert|festival',
    music: 'songs?|concert|album|spotify|music|playlist|singing|lied(?:er)?|konzert|musik|gesungen',
    gaming: 'games?|gaming|played|fortnite|minecraft|valorant|roblox|xbox|playstation|ps5|zocken|gezockt|gespielt|konsole|spiele?n?',
  };
  const RX = Object.fromEntries(Object.entries(WORDS).map(([t, w]) => [t, new RegExp(`(?<![\\p{L}\\p{N}])(?:${w})(?![\\p{L}\\p{N}])`, 'iu')]));
  const scanTags = text => Object.keys(RX).filter(t => RX[t].test(text || ''));

  /* streaks */
  function streak(today, has) { let k = has(today) ? today : addDays(today, -1), n = 0; while (has(k)) { n++; k = addDays(k, -1); } return n; }
  function longest(keys, has) { // keys: sorted day keys
    let best = 0, run = 0, prev = null;
    for (const k of keys) { if (!has(k)) { run = 0; prev = null; continue; } run = prev && addDays(prev, 1) === k ? run + 1 : 1; prev = k; best = Math.max(best, run); }
    return best;
  }

  /* fun facts for the Tags page, from all rated days */
  function funFacts(e) {
    const days = Object.keys(e).filter(k => isDay(k)).sort(), rated = days.filter(k => e[k].r), facts = [];
    if (rated.length < 14) return facts;
    const by = (fn, n) => { const g = Array.from({ length: n }, () => []); for (const k of rated) g[fn(k)].push(e[k].r); return g.map(avg); };
    const pick = arr => { const ix = arr.map((v, i) => [v, i]).filter(([v]) => v !== null).sort((a, b) => a[0] - b[0]); return [ix[0], ix.at(-1)]; };
    const [wLow, wHigh] = pick(by(weekday, 7));
    if (wLow && wHigh && wLow[1] !== wHigh[1]) facts.push({ t: `Across your life, ${WDS[wLow[1]]} have been your toughest days (avg ${wLow[0]}) and ${WDS[wHigh[1]]} your best (avg ${wHigh[0]}).` });
    const [mLow, mHigh] = pick(by(k => +k.slice(5, 7) - 1, 12));
    if (mLow && mHigh && mLow[1] !== mHigh[1]) facts.push({ t: `${MONTHS[mHigh[1]]} is your happiest month on average (${mHigh[0]}), ${MONTHS[mLow[1]]} your hardest (${mLow[0]}).` });
    const season = ms => avg(rated.filter(k => ms.includes(+k.slice(5, 7))).map(k => e[k].r));
    const su = season([6, 7, 8]), wi = season([12, 1, 2]);
    if (su && wi && su !== wi) facts.push({ t: `Summer you averages ${su}, winter you ${wi}.` });
    const tags = {};
    for (const k of rated) for (const t of e[k].tags || []) (tags[t] ||= []).push(e[k].r);
    const ta = Object.entries(tags).filter(([, v]) => v.length >= 3).map(([t, v]) => [t, avg(v), v.length]).sort((a, b) => b[1] - a[1]);
    if (ta.length > 1) facts.push({ t: `Days tagged "${ta[0][0]}" are your best (avg ${ta[0][1]}), days tagged "${ta.at(-1)[0]}" your hardest (avg ${ta.at(-1)[1]}).` });
    const common = Object.entries(tags).sort((a, b) => b[1].length - a[1].length)[0];
    if (common) facts.push({ t: `Your most used tag is "${common[0]}", on ${plural(common[1].length, 'day')}.` });
    const tens = rated.filter(k => e[k].r === 10);
    if (tens.length) facts.push({ t: `You've given out ${plural(tens.length, 'perfect 10')}. The last one was ${human(tens.at(-1))}.`, k: tens.at(-1) });
    const words = days.reduce((s, k) => s + `${e[k].title || ''} ${e[k].text || ''}`.split(/\s+/).filter(Boolean).length, 0), wd = days.filter(k => written(e[k])).length;
    if (wd) facts.push({ t: `You've written about ${plural(words, 'word')} across ${plural(wd, 'day')}.` });
    const years = {}; for (const k of rated) (years[k.slice(0, 4)] ||= []).push(e[k].r);
    const ya = Object.entries(years).filter(([, v]) => v.length >= 10).map(([y, v]) => [y, avg(v)]).sort((a, b) => b[1] - a[1]);
    if (ya.length > 1) facts.push({ t: `Your best year so far is ${ya[0][0]} (avg ${ya[0][1]}).` });
    const best = longest(days, k => hasEntry(e[k]));
    if (best > 1) facts.push({ t: `Your longest streak is ${best} days in a row.` });
    return facts;
  }

  /* import of the photo/chat day log: "YYYY-MM-DD - text" lines */
  function parseDayLog(txt) {
    const out = [];
    for (const line of String(txt).split(/\r?\n/)) {
      const m = /^(\d{4}-\d\d-\d\d) - (.+)$/.exec(line.trim());
      if (!m) continue;
      const text = m[2].trim(), cut = text.search(/[:.;]/);
      out.push({ k: m[1], title: cut > 0 && cut <= 60 ? text.slice(0, cut).trim() : '', text });
    }
    return out;
  }

  /* sync: newer copy of each entry wins (entries carry u = last change in ms) */
  // how much a day holds: used only when two copies have the same (or no) change time
  const weight = v => (v.r ? 1 : 0) + `${v.title || ''}${v.text || ''}${v.notes || ''}`.length + 20 * ((v.photos || []).length + (v.tags || []).length);
  function newer(a, b) { // true if a should replace b; identical on every device, so both sides agree
    if ((a.u || 0) !== (b.u || 0)) return (a.u || 0) > (b.u || 0);
    if (weight(a) !== weight(b)) return weight(a) > weight(b);
    return JSON.stringify(a) > JSON.stringify(b);
  }
  function merge(local, remote) {
    const e = { ...remote.e };   // a day only one side has is always kept
    for (const [k, v] of Object.entries(local.e || {})) if (!e[k] || newer(v, e[k])) e[k] = v;
    const ls = local.settings || {}, rs = remote.settings || {};
    return { v: 1, e, tags: [...new Set([...(local.tags || []), ...(remote.tags || [])])], settings: (rs.u || 0) > (ls.u || 0) ? rs : ls };
  }

  const Core = { plural, human, pad, dk, daysIn, addDays, weekday, avg, hue, isDay, written, hasEntry, easter, holidayOf, holidaysIn, scanTags, streak, longest, funFacts, parseDayLog, merge, MONTHS };
  root.Core = Core;
  if (typeof module !== 'undefined') module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
