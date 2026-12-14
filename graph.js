// Hand-drawn SVG charts, styled by the current dimension's CSS variables.
// Labels and data-go values arrive already HTML-escaped from app.js.
const Graph = (() => {
  const W = 1000, H = 300, L = 40, R = 14, T = 16, B = 34;
  const yv = r => (T + (10 - r) / 9 * (H - T - B)).toFixed(1);
  const axis = () => {
    let s = '';
    for (let r = 1; r <= 10; r++) {
      s += `<line class="g${r % 5 && r !== 1 ? '' : ' g5'}" x1="${L}" x2="${W - R}" y1="${yv(r)}" y2="${yv(r)}"/>`;
      if (r === 1 || r === 5 || r === 10) s += `<text class="ax" x="${L - 8}" y="${+yv(r) + 4}" text-anchor="end">${r}</text>`;
    }
    return s;
  };

  // total: days in the year; days: [{i, r, c, go, label}]; weeks/months: [{i0, i1, avg}] (months also name, r)
  function year({ total, days, weeks, months }) {
    const x = i => (L + i / total * (W - L - R)).toFixed(1);
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Day ratings across the year">${axis()}`;
    for (const m of months) {
      s += `<line class="mline" x1="${x(m.i0)}" x2="${x(m.i0)}" y1="${T}" y2="${H - B}"/><text class="ax" x="${+x(m.i0) + 4}" y="${H - 12}">${m.name}</text>`;
      if (m.avg != null) s += `<rect class="mband" x="${x(m.i0)}" width="${(x(m.i1) - x(m.i0)).toFixed(1)}" y="${yv(m.avg)}" height="${(H - B - yv(m.avg)).toFixed(1)}"/>`;
      if (m.r) s += `<line class="mown" x1="${x(m.i0)}" x2="${x(m.i1)}" y1="${yv(m.r)}" y2="${yv(m.r)}"/>`;
    }
    const wd = weeks.filter(w => w.avg != null).map(w => `M${x(w.i0)} ${yv(w.avg)}H${x(w.i1)}`).join('');
    if (wd) s += `<path class="wavg" d="${wd}"/>`;
    if (days.length > 1) s += `<polyline class="dline" points="${days.map(d => `${x(d.i + 0.5)},${yv(d.r)}`).join(' ')}"/>`;
    for (const d of days) s += `<circle class="dpt" cx="${x(d.i + 0.5)}" cy="${yv(d.r)}" r="5" style="fill:${d.c}" data-go="${d.go}"><title>${d.label}</title></circle>`;
    if (!days.length) s += `<text class="empty" x="${W / 2}" y="${H / 2}" text-anchor="middle">No days rated in this year yet</text>`;
    return s + '</svg>';
  }

  // list: [{y, r, avg, c, go}]
  function years(list) {
    const bw = (W - L - R) / list.length;
    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Year ratings">${axis()}`;
    list.forEach((it, i) => {
      const x0 = L + i * bw;
      if (it.r) s += `<rect class="ybar" x="${(x0 + bw * 0.15).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" y="${yv(it.r)}" height="${(H - B - yv(it.r)).toFixed(1)}" style="fill:${it.c}" data-go="${it.go}"><title>${it.y}: ${it.r}</title></rect>`;
      else s += `<rect class="yghost" x="${(x0 + bw * 0.15).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" y="${T}" height="${H - B - T}" data-go="${it.go}"><title>${it.y}: not rated</title></rect>`;
      if (it.avg != null) s += `<circle class="yavg" cx="${(x0 + bw / 2).toFixed(1)}" cy="${yv(it.avg)}" r="5"><title>${it.y} months avg ${it.avg}</title></circle>`;
      s += `<text class="ax" x="${(x0 + bw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle">${String(it.y).slice(2)}</text>`;
    });
    return s + '</svg>';
  }

  return { year, years };
})();
