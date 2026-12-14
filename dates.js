// Date helpers shared by the page and node tests. Everything is UTC so DST never shifts a day.
const D = (() => {
  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (k, n) => { const d = parseDay(k); d.setUTCDate(d.getUTCDate() + n); return dayKey(d); };
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mondayOf = k => addDays(k, -((parseDay(k).getUTCDay() + 6) % 7));
  const weekKey = k => 'w' + mondayOf(k);
  const daysOfWeek = wk => Array.from({ length: 7 }, (_, i) => addDays(wk.slice(1), i));
  const isoWeekNo = k => {
    const thu = parseDay(addDays(mondayOf(k), 3));
    return Math.ceil(((thu - Date.UTC(thu.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  };
  const weeksOfMonth = (y, m) => {
    const last = `${y}-${pad(m)}-${pad(daysInMonth(y, m))}`;
    const out = [];
    for (let k = weekKey(`${y}-${pad(m)}-01`); k.slice(1) <= last; k = 'w' + addDays(k.slice(1), 7))
      out.push({ key: k, days: daysOfWeek(k) });
    return out;
  };
  const avg = xs => {
    const v = xs.filter(x => typeof x === 'number');
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
  };
  const today = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
  return { pad, dayKey, parseDay, addDays, daysInMonth, mondayOf, weekKey, daysOfWeek, isoWeekNo, weeksOfMonth, avg, today };
})();
if (typeof module !== 'undefined') module.exports = D;
