// "Year Wrapped": an animated recap of one year in that year's look, which can be saved as 9:16 images.
const Wrapped = (() => {
  let y = 0, i = 0, timer = null, slides = [];
  function build(year) {
    const keys = dayKeys().filter(k => k.startsWith(year + '-')), rated = keys.filter(k => data.e[k].r);
    const written = keys.filter(k => Core.written(data.e[k]));
    const months = MONTHS.map((n, m) => [n, avgMonth(year, m + 1)]).filter(([, a]) => a).sort((a, b) => b[1] - a[1]);
    const best = rated.slice().sort((a, b) => data.e[b].r - data.e[a].r || (Core.written(data.e[b]) - Core.written(data.e[a])))[0];
    const tags = {}; for (const k of keys) for (const t of data.e[k].tags || []) tags[t] = (tags[t] || 0) + 1;
    const top = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const tens = rated.filter(k => data.e[k].r === 10).length;
    const out = [{ big: String(year), small: 'your year, wrapped', foot: ageText(year) }];
    out.push({ kicker: 'You showed up', big: String(rated.length), small: `days rated, ${written.length} written`, foot: tens ? `${tens} perfect 10${tens === 1 ? '' : 's'}` : '' });
    if (rated.length) out.push({ kicker: 'On average', big: String(avgYear(year) ?? '-'), small: months[0] ? `${months[0][0]} was the best month (${months[0][1]})` : '', foot: months.length > 1 ? `${months.at(-1)[0]} was the hardest (${months.at(-1)[1]})` : '' });
    if (best) out.push({ kicker: 'Best day', big: shortDay(best), small: data.e[best].title || 'no title, just vibes', foot: `rated ${data.e[best].r}`, k: best });
    if (top.length) out.push({ kicker: 'Your year in tags', list: top.map(([t, n]) => `${t} · ${n} days`) });
    const ls = longestStreak(year);
    if (ls > 1) out.push({ kicker: 'Longest streak', big: String(ls), small: 'days in a row' });
    out.push({ big: year >= THIS_YEAR ? 'More soon' : `See you in ${year + 1}`, small: 'Retro Diary' });
    return out;
  }
  const slideHtml = s => `${s.kicker ? `<div class="wk">${esc(s.kicker)}</div>` : ''}${s.big ? `<div class="wbig">${esc(s.big)}</div>` : ''}${s.small ? `<div class="wsmall">${esc(s.small)}</div>` : ''}
    ${s.list ? `<ol class="wlist">${s.list.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}${s.foot ? `<div class="wfoot">${esc(s.foot)}</div>` : ''}${s.k ? `<button class="btn" ${go({ v: 'day', k: s.k })}>Open that day</button>` : ''}`;
  function draw() {
    const box = document.getElementById('wslide'); if (!box) return;
    box.innerHTML = `<div class="wcard panel" style="animation:none">${slideHtml(slides[i])}</div>`;
    void box.offsetWidth; box.firstChild.style.animation = '';
    document.querySelectorAll('.wdots i').forEach((d, j) => d.classList.toggle('on', j === i));
  }
  return {
    view(year) {
      y = year; i = 0; slides = build(year);
      return `${head(`${year} Wrapped`, 'tap the arrows or let it play')}<div class="wrapped"><div id="wslide" class="wslide"></div>
        <div class="wdots">${slides.map((_, j) => `<i data-wdot="${j}"></i>`).join('')}</div>
        <div class="links" style="justify-content:center"><button class="btn" data-wsave>Save as images</button></div></div>`;
    },
    start() { draw(); clearInterval(timer); timer = setInterval(() => { if (route.v !== 'wrapped') return this.stop(); i = (i + 1) % slides.length; draw(); Snd.tag(); }, 4500); },
    stop() { clearInterval(timer); timer = null; },
    move(dir) { i = (i + dir + slides.length) % slides.length; draw(); Snd.page(dir); this.start(); },
    click(t) {
      const d = t.closest('[data-wdot]'); if (d) { i = +d.dataset.wdot; draw(); this.start(); return true; }
      if (t.closest('[data-wsave]')) { this.save(); return true; }
      return false;
    },
    // draws each slide on a 1080x1920 canvas in the theme's colours and font
    async save() {
      const cs = getComputedStyle(document.getElementById('world')), v = n => cs.getPropertyValue(n).trim();
      const font = v('--fd').replace(/['"]/g, '') || 'Nunito', fs = parseFloat(v('--fs')) || 1;
      await document.fonts.load(`80px "${font}"`).catch(() => {});
      const files = slides.map((s, j) => {
        const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), g = c.getContext('2d');
        const bg = g.createLinearGradient(0, 0, 1080, 1920); bg.addColorStop(0, v('--a1')); bg.addColorStop(1, v('--a2'));
        g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(70, 260, 940, 1400);
        g.fillStyle = '#fff'; g.textAlign = 'center';
        const line = (txt, size, yy, f = font) => { g.font = `${Math.round(size * fs)}px "${f}"`; let t = String(txt); while (g.measureText(t).width > 860 && t.length > 4) t = t.slice(0, -2); if (t !== String(txt)) t += '...'; g.fillText(t, 540, yy); };
        let yy = 640;
        if (s.kicker) { line(s.kicker.toUpperCase(), 54, yy, 'Nunito'); yy += 220; }
        if (s.big) { line(s.big, s.big.length > 6 ? 150 : 260, yy + 60); yy += 300; }
        if (s.small) { line(s.small, 58, yy, 'Nunito'); yy += 110; }
        if (s.list) s.list.forEach((l, n) => { line(`${n + 1}. ${l}`, 70, yy); yy += 130; });
        if (s.foot) line(s.foot, 46, yy + 40, 'Nunito');
        g.font = '44px Bangers'; g.fillText(`RETRO DIARY · ${y}`, 540, 1820);
        return { name: `Retro Diary ${y} Wrapped ${j + 1}.png`, dataUrl: c.toDataURL('image/png') };
      });
      if (window.api.saveImages) { if (await window.api.saveImages(files)) toast('Slides saved'); }
      else for (const f of files) { const a = Object.assign(document.createElement('a'), { href: f.dataUrl, download: f.name }); a.click(); await new Promise(r => setTimeout(r, 250)); }
      Snd.unlock();
    },
  };
})();
