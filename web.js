// Web (GitHub Pages) stand-in for the Electron bridge in preload.cjs.
// Everything stays in this browser's IndexedDB, encrypted with AES-GCM under a key derived from the PIN.
// Nothing is sent anywhere unless you turn on sync (sync.js), which encrypts before uploading.
(() => {
  const EMPTY = () => ({ v: 1, e: {}, tags: [] });
  const ITER = 600000;
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => { const a = new Uint8Array(u); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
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
    putMedia: async (name, blob) => { if (!key || !/^[\w.-]+$/.test(name)) return false; await putPhoto(name, blob); return true; },
    hasMedia: async name => !!urls[name],
    secretGet: async () => { const r = key && await get('secret'); return r ? JSON.parse(td.decode(await dec(key, r))) : null; },
    secretSet: async obj => { if (!key) return false; if (obj === null) await tx('readwrite', st => { st.delete('secret'); }); else await put('secret', await enc(key, te.encode(JSON.stringify(obj)))); return true; },
    importData: async () => {
      if (!key) return false;
      const [f] = await pickFiles('.json,application/json');
      if (!f) return false;
      let d;
      try { d = JSON.parse(await f.text()); } catch { alert("That file isn't a Retro Diary backup."); return false; }
      if (!isData(d)) { alert("That file isn't a Retro Diary backup."); return false; }
      const n = Object.keys(d.e).length, cur = Object.keys(mem?.e || {}).length;
      if (!confirm(`Replace the diary in this browser (${cur} entries) with this backup (${n} entries)?`)) return false;
      for (const [name, url] of Object.entries(d.photos || {})) {
        if (/^[\w.-]+$/.test(name) && /^data:(image|audio)\//.test(url)) await putPhoto(name, await (await fetch(url)).blob());
      }
      delete d.photos;
      mem = null;
      await window.api.save(d);
      return true;
    },
    installable: () => !!installEvt,
    install: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; },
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
      const used = new Set(Object.values(mem.e).flatMap(x => [...(x.photos || []), ...(x.voice || [])]));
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
      return name;
    },
    forgotHtml: '<p class="forgot">Forgot it? Your diary is encrypted with this code, so nobody can open it without it, not even you. <button class="linkbtn" id="ddreset">Start over</button> wipes this browser\'s copy, then you can import a backup.</p>',
  };

  /* ---------- web-only extras: backup reminder, phone install, Start over ---------- */
  // without sync the diary only lives in this browser, so nudge for a backup file every two weeks
  async function backupHint() {
    const last = await get('lastExport'), synced = await get('secret');
    if (!synced && Object.keys(mem.e).length && (!last || Date.now() - last > 14 * 864e5))
      setTimeout(() => typeof toast === 'function' && toast('Your diary only lives in this browser. Settings > Export backup now and then.'), 2500);
  }
  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  document.addEventListener('click', async e => {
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
