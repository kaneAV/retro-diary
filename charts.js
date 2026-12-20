// Charts: one smooth average line with a soft fill, single days as faint dots, heatmap and year bars.
function smooth(p) { // Catmull-Rom through the points, as cubic Beziers
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
// rolling average over +-half days; days with no data nearby are skipped, so the line bridges gaps
function rolling(vals, half) {
  const pts = [];
  vals.forEach((_, i) => {
    let t = 0, n = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(vals.length - 1, i + half); j++) if (vals[j]) t += vals[j], n++;
    if (n) pts.push([i, t / n]);
  });
  return pts;
}
function curve(pts, x, yv, base, gid) {
  if (pts.length < 2) return '';
  const p = pts.map(([i, v]) => [x(i), yv(v)]), d = smooth(p);
  return `<path class="ar" d="${d} L${p.at(-1)[0].toFixed(1)},${base} L${p[0][0].toFixed(1)},${base} Z" fill="url(#${gid})"/><path class="ln" pathLength="1" d="${d}"/>`;
}
const grad = id => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--a1);stop-opacity:.45"/><stop offset="1" style="stop-color:var(--a1);stop-opacity:0"/></linearGradient></defs>`;

function monthChart(y, m, curK) {
  const W = 300, H = 130, L = 18, R = 6, T = 8, B = 18, n = daysIn(y, m), days = monthDays(y, m), vals = days.map(rOf);
  const x = i => L + i / (n - 1) * (W - L - R), yv = r => T + (10 - r) / 9 * (H - T - B);
  let s = `<svg class="mini" viewBox="0 0 ${W} ${H}">${grad('mg')}`;
  for (const r of [1, 5, 10]) s += `<line class="g" x1="${L}" x2="${W - R}" y1="${yv(r)}" y2="${yv(r)}"/><text class="ax" x="${L - 4}" y="${yv(r) + 3}" text-anchor="end">${r}</text>`;
  s += curve(rolling(vals, 1), x, yv, yv(1), 'mg');
  days.forEach((k, i) => { const r = vals[i]; if (r) s += `<circle class="pt${k === curK ? ' cur' : ''}" cx="${x(i)}" cy="${yv(r)}" r="${k === curK ? 6 : 3.2}" fill="${hue(r)}" ${go({ v: 'day', k })}><title>${fmtDay(k)}: ${r}</title></circle>`; });
  for (const d of [1, 10, 20, n]) s += `<text class="ax" x="${x(d - 1)}" y="${H - 3}" text-anchor="middle">${d}</text>`;
  return s + (vals.some(Boolean) ? '' : `<text class="ax" x="${W / 2}" y="${H / 2}" text-anchor="middle">No days rated yet</text>`) + '</svg>';
}
function yearChart(y, cmp) {
  const W = 1000, H = 300, L = 36, R = 10, T = 16, B = 34;
  const days = []; for (let m = 1; m <= 12; m++) days.push(...monthDays(y, m));
  const vals = days.map(rOf), x = i => L + (i + .5) / days.length * (W - L - R), yv = r => T + (10 - r) / 9 * (H - T - B);
  let s = `<svg class="chart panel" viewBox="0 0 ${W} ${H}">${grad('yg')}`, i0 = 0;
  for (let m = 1; m <= 12; m++) {
    const n = daysIn(y, m), a = avgMonth(y, m);
    if (m % 2 === 0) s += `<rect class="band" x="${x(i0) - .5}" y="${T}" width="${x(i0 + n) - x(i0)}" height="${H - T - B}"/>`;
    s += `<text class="ax" x="${(x(i0) + x(i0 + n - 1)) / 2}" y="${H - 18}" text-anchor="middle">${MONTHS[m - 1].slice(0, 3)}</text><text class="ax mv" x="${(x(i0) + x(i0 + n - 1)) / 2}" y="${H - 4}" text-anchor="middle">${a ?? ''}</text>`;
    i0 += n;
  }
  for (const r of [2, 4, 6, 8, 10]) s += `<line class="g" x1="${L}" x2="${W - R}" y1="${yv(r)}" y2="${yv(r)}"/><text class="ax" x="${L - 8}" y="${yv(r) + 4}" text-anchor="end">${r}</text>`;
  days.forEach((k, i) => { const r = vals[i]; if (r) s += `<circle class="pt dot" cx="${x(i)}" cy="${yv(r)}" r="3" fill="${hue(r)}" ${go({ v: 'day', k })}><title>${fmtDay(k)}: ${r}</title></circle>`; });
  if (cmp) { // another year's 2-week line on the same day-of-year axis, dashed
    const cv = days.map(k => rOf(`${cmp}${k.slice(4)}`)), pts = rolling(cv, 7);
    if (pts.length > 1) s += `<path class="ln2" d="${smooth(pts.map(([i, v]) => [x(i), yv(v)]))}"/>`;
  }
  s += curve(rolling(vals, 7), x, yv, yv(1), 'yg');
  return s + '</svg>';
}
function yearStats(y) {
  const days = []; for (let m = 1; m <= 12; m++) days.push(...monthDays(y, m));
  const rated = days.filter(rOf), best = rated.reduce((b, k) => rOf(k) > (b ? rOf(b) : 0) ? k : b, null);
  const months = MONTHS.map((n, i) => [n, avgMonth(y, i + 1)]).filter(([, a]) => a);
  const top = months.sort((a, b) => b[1] - a[1])[0], low = months.at(-1);
  const chip = (l, v) => `<span class="chip panel"><small>${l}</small><b>${v}</b></span>`;
  return `<div class="stats">${chip('Year average', avgYear(y) ?? '-')}${chip('Days rated', rated.length)}${chip('Longest streak', `${longestStreak(y)} days`)}${top ? chip('Best month', `${top[0]} ${top[1]}`) : ''}${low && low !== top ? chip('Toughest month', `${low[0]} ${low[1]}`) : ''}${best ? chip('Best day', `${shortDay(best)} (${rOf(best)})`) : ''}</div>`;
}
function yearsChart() {
  const W = 1000, H = 260, L = 36, R = 10, T = 14, B = 30, bw = (W - L - R) / YEARS.length;
  const yv = r => T + (10 - r) / 9 * (H - T - B);
  let s = `<svg class="chart panel" viewBox="0 0 ${W} ${H}">`;
  for (const r of [1, 5, 10]) s += `<line class="g" x1="${L}" x2="${W - R}" y1="${yv(r)}" y2="${yv(r)}"/><text class="ax" x="${L - 8}" y="${yv(r) + 4}" text-anchor="end">${r}</text>`;
  YEARS.forEach((y, i) => {
    const a = avgYear(y), x = L + i * bw;
    if (a) s += `<rect class="bar" x="${x + bw * .18}" y="${yv(a)}" width="${bw * .64}" height="${yv(1) - yv(a)}" rx="5" fill="${hue(Math.round(a))}" ${go({ v: 'year', y })}><title>${y}: ${a}</title></rect>`;
    s += `<text class="ax" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${String(y).slice(2)}</text>`;
  });
  return s + '</svg>';
}


// a whole year as a grid of squares, one per day (weeks as columns, Monday on top)
function heatmap(y) {
  const C = 15, G = 3, L = 30, T = 18, start = mondayOf(dk(y, 1, 1)), end = dk(y, 12, 31);
  const weeks = Math.ceil((Date.parse(end) - Date.parse(start)) / 864e5 / 7) + 1, W = L + weeks * (C + G), H = T + 7 * (C + G);
  let s = `<svg class="heat panel" viewBox="0 0 ${W} ${H}">`;
  ['Mon', 'Wed', 'Fri'].forEach((d, i) => { s += `<text class="ax" x="0" y="${T + (i * 2) * (C + G) + 11}">${d}</text>`; });
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const k = addDays(start, w * 7 + d);
    if (k.slice(0, 4) !== String(y)) continue;
    if (d === 0 && +k.slice(8) <= 7) s += `<text class="ax" x="${L + w * (C + G)}" y="12">${MONTHS[+k.slice(5, 7) - 1].slice(0, 3)}</text>`;
    const r = rOf(k);
    s += `<rect class="hc${r ? ' on' : ''}" x="${L + w * (C + G)}" y="${T + d * (C + G)}" width="${C}" height="${C}" rx="3" ${r ? `fill="${hue(r)}"` : ''} ${go({ v: 'day', k })}><title>${fmtDay(k)}${r ? ': ' + r : ''}</title></rect>`;
  }
  return s + '</svg>';
}
