// Web (GitHub Pages) stand-in for the Electron bridge in preload.cjs.
// Everything stays in this browser's IndexedDB, encrypted with AES-GCM under a key derived from the PIN.
// Nothing is sent anywhere: the page makes no network requests with your data.
(() => {
  const EMPTY = () => ({ v: 1, e: {}, tags: [] });
  const ITER = 600000;
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const isData = d => d && typeof d === 'object' && d.e && typeof d.e === 'object' && !Array.isArray(d.e) && Array.isArray(d.tags);

  /* ---------- IndexedDB key-value store ---------- */
  const dbp = new Promise((res, rej) => {
    const r = indexedDB.open('dimension-diary', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const tx = (mode, fn) => dbp.then(db => new Promise((res, rej) => {
    const t = db.transaction('kv', mode), s = t.objectStore('kv'), out = fn(s);
    t.oncomplete = () => res(out && out.result);
    t.onerror = t.onabort = () => rej(t.error);
  }));
  const get = k => tx('readonly', s => s.get(k));
  const put = (k, v) => tx('readwrite', s => { s.put(v, k); });
  const keys = () => tx('readonly', s => s.getAllKeys());

  /* ---------- crypto ---------- */
  let key = null, mem = null, chain = Promise.resolve();
  const urls = {};
  const derive = async (pin, salt) => crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER },
    await crypto.subtle.importKey('raw', te.encode(String(pin)), 'PBKDF2', false, ['deriveKey']),
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const enc = async (k, bytes) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: b64(iv), ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes) };
  };
  const dec = (k, rec) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, k, rec.ct);

  const persist = () => navigator.storage?.persist?.().catch(() => {});
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const pickFiles = accept => new Promise(res => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept, multiple: true });
    i.onchange = () => res([...i.files]);
    i.oncancel = () => res([]);
    i.click();
  });
  const putPhoto = async (name, blob) => {
    await put('photo:' + name, { type: blob.type, ...(await enc(key, await blob.arrayBuffer())) });
    urls[name] = URL.createObjectURL(blob);
  };

  window.api = {
    // Locked until the PIN is entered: the app starts with an empty diary and reloads it in unlock().
    load: async () => ({ data: EMPTY(), photoDir: '' }),
    loadUnlocked: async () => {
      if (mem) return mem;
      const rec = await get('data');
      mem = rec ? JSON.parse(td.decode(await dec(key, rec))) : EMPTY();
      for (const k of await keys()) {
        if (!String(k).startsWith('photo:') || urls[k.slice(6)]) continue;
        const p = await get(k);
        urls[k.slice(6)] = URL.createObjectURL(new Blob([await dec(key, p)], { type: p.type }));
      }
      backupHint();
      return mem;
    },
    save: async d => {
      if (!key || !isData(d)) return false;
      mem = d;
      const bytes = te.encode(JSON.stringify(d));
      chain = chain.then(async () => put('data', await enc(key, bytes))).catch(e => console.error('save failed', e));
      await chain;
      return true;
    },
    saveSync: d => { window.api.save(d); },
    pinStatus: async () => !!(await get('meta')),
    pinSet: async pin => {
      if (await get('meta') || !/^\d{4,6}$/.test(String(pin))) return false;
      const salt = crypto.getRandomValues(new Uint8Array(16));
      key = await derive(pin, salt);
      await put('meta', { salt: b64(salt), iter: ITER, check: await enc(key, te.encode('dimension-diary')) });
      persist();
      return true;
    },
    pinCheck: async pin => {
      const m = await get('meta');
      try {
        const k = await derive(pin, unb64(m.salt));
        await dec(k, m.check);
        key = k;
        persist();
        return true;
      } catch { return false; }
    },
    photoUrl: n => urls[n] || '',
    addPhotos: async day => {
      if (!key || !/^\d{4}-\d\d-\d\d$/.test(String(day))) return [];
      const names = [];
      for (const f of await pickFiles('image/*')) {
        const ext = (f.name.match(/\.[a-z0-9]+$/i) || ['.jpg'])[0].toLowerCase();
        const name = `${day}-${b64(crypto.getRandomValues(new Uint8Array(6))).replace(/[^a-z0-9]/gi, 'x')}${ext}`;
        await putPhoto(name, f);
        names.push(name);
      }
      return names;
    },
    // A plain (unencrypted) backup file in your Downloads: your diary plus the photos it uses.
    exportData: async () => {
      if (!mem) return null;
      const used = new Set(Object.values(mem.e).flatMap(x => x.photos || []));
      const photos = {};
      for (const n of used) {
        if (!urls[n]) continue;
        const b = await (await fetch(urls[n])).blob();
        photos[n] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      }
      const name = `dimension-diary-backup-${today()}.json`;
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify({ ...mem, photos })], { type: 'application/json' })), download: name });
      a.click();
      await put('lastExport', Date.now());
      const b = document.getElementById('export');
      b.textContent = 'Export';
      b.classList.remove('nag');
      return name;
    },
    forgotHtml: '<p class="forgot">Forgot it? Your diary is encrypted with this PIN, so nobody can open it without it, not even you. <button class="linkbtn" id="ddreset">Start over</button> wipes this browser\'s copy, then you can import a backup.</p>',
  };

  /* ---------- web-only extras: backup reminder, Import, Start over ---------- */
  async function backupHint() {
    const last = await get('lastExport');
    if (Object.keys(mem.e).length && (!last || Date.now() - last > 14 * 864e5)) {
      const b = document.getElementById('export');
      b.textContent = 'Back up!';
      b.title = 'Your diary only lives in this browser. Download a backup file now and then.';
      b.classList.add('nag');
    }
  }

  addEventListener('DOMContentLoaded', () => {
    const b = Object.assign(document.createElement('button'), { className: 'btn', id: 'import', textContent: 'Import', title: 'Load a backup file (or the desktop app\'s export) into this browser' });
    document.getElementById('export').after(b);
    document.getElementById('export').title = 'Download a backup file of your diary and photos';
  });

  document.addEventListener('click', async e => {
    if (e.target.closest('#import')) {
      if (!key) return;
      const [f] = await pickFiles('.json,application/json');
      if (!f) return;
      let d;
      try { d = JSON.parse(await f.text()); } catch { return alert("That file isn't a Dimension Diary backup."); }
      if (!isData(d)) return alert("That file isn't a Dimension Diary backup.");
      const n = Object.keys(d.e).length, cur = Object.keys(mem?.e || {}).length;
      if (!confirm(`Replace the diary in this browser (${cur} entries) with this backup (${n} entries)?`)) return;
      for (const [name, url] of Object.entries(d.photos || {})) {
        if (/^[\w.-]+$/.test(name) && /^data:image\//.test(url)) await putPhoto(name, await (await fetch(url)).blob());
      }
      delete d.photos;
      mem = null;
      await window.api.save(d);
      location.reload();
    }
    if (e.target.closest('#ddreset')) {
      if (!confirm('Delete the diary stored in this browser? This cannot be undone.')) return;
      if (!confirm('Really delete it? Only a backup file can bring it back.')) return;
      (await dbp).close();
      indexedDB.deleteDatabase('dimension-diary').onsuccess = () => location.reload();
    }
  });

  // Flush pending writes when the tab is hidden (closing a tab can cut off async saves).
  addEventListener('visibilitychange', () => { if (document.hidden && mem && key) window.api.save(mem); });
})();
