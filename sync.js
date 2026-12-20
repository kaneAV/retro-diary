// Phone <-> PC sync through a private GitHub repository. Everything is encrypted on the device with a key
// made from your sync password (PBKDF2, AES-GCM) before it is uploaded; GitHub only ever sees scrambled files.
// diary.enc holds entries, tags and settings; media/<name>.enc holds each photo or voice note.
// Merge rule: for every entry the copy changed last wins (entries carry u = time of last change).
const Sync = (() => {
  const API = 'https://api.github.com', DEVICE_ONLY = ['cameraFolders', 'backupFolder', 'reminder'];
  let cfg = null, started = false, branch = null, keyCache = {}, keyPass = null, busy = false, again = false, last = 0, msg = '', soonT = null, every = null;
  const te = new TextEncoder(), td = new TextDecoder();
  const toB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));

  async function key(salt) {
    const id = toB64(salt);
    return keyCache[id] ||= crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
      await crypto.subtle.importKey('raw', te.encode(cfg.pass), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(bytes, salt) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(salt), bytes)); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out; }
  async function open(blob, salt) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.subarray(0, 12) }, await key(salt), blob.subarray(12))); }

  async function gh(path, opts = {}) {
    const r = await fetch(API + path, { ...opts, headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
    if (r.status === 401) throw new Error('GitHub refused the token');
    return r;
  }
  async function tree() {
    const r = await gh(`/repos/${cfg.repo}/git/trees/${branch}?recursive=1`);
    if (r.status === 404 || r.status === 409) return {};             // brand-new empty repository
    if (!r.ok) throw new Error(`GitHub said ${r.status}`);
    return Object.fromEntries((await r.json()).tree.filter(t => t.type === 'blob').map(t => [t.path, t.sha]));
  }
  async function blob(sha) { const r = await gh(`/repos/${cfg.repo}/git/blobs/${sha}`); if (!r.ok) throw new Error(`GitHub said ${r.status}`); return fromB64((await r.json()).content); }
  async function put(path, bytes, sha) {
    const r = await gh(`/repos/${cfg.repo}/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: `sync ${path}`, content: toB64(bytes), branch, ...(sha ? { sha } : {}) }) });
    if (r.status === 409 || r.status === 422) return false;            // someone else wrote first: merge again
    if (!r.ok) throw new Error(`GitHub said ${r.status}`);
    return true;
  }
  // photos bigger than 1.5 MB are shrunk to 1600 px JPEG for the trip; voice notes go as they are
  async function mediaBytes(name) {
    const b = await (await fetch(photoUrl(name))).blob();
    if (!b.type.startsWith('image/') || b.size < 1.5e6) return new Uint8Array(await b.arrayBuffer());
    const img = await createImageBitmap(b), sc = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * sc), height: Math.round(img.height * sc) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .86))).arrayBuffer());
  }
  const mime = n => /\.webm$/i.test(n) ? 'audio/webm' : /\.png$/i.test(n) ? 'image/png' : /\.gif$/i.test(n) ? 'image/gif' : /\.webp$/i.test(n) ? 'image/webp' : 'image/jpeg';

  async function run() {
    if (busy) { again = true; return; }
    cfg = await window.api.secretGet();
    if (!cfg?.token || !cfg.repo || !cfg.pass) return;
    if (cfg.pass !== keyPass) { keyCache = {}; keyPass = cfg.pass; } // keys belong to one password
    busy = true; msg = 'Syncing...'; paint();
    try {
      if (!branch) {
        const r = await gh(`/repos/${cfg.repo}`);
        if (!r.ok) throw new Error(r.status === 404 ? 'Repository not found' : `GitHub said ${r.status}`);
        const info = await r.json();
        if (!info.private) throw new Error('The repository must be private');
        branch = info.default_branch || 'main';
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        const t = await tree();
        let remote = { e: {}, tags: [], settings: {} }, salt;
        if (t['diary.enc']) {
          const head = JSON.parse(td.decode(await blob(t['diary.enc'])));
          salt = fromB64(head.salt);
          try { remote = JSON.parse(td.decode(await open(fromB64(head.data), salt))); } catch { throw new Error('Wrong sync password for this repository'); }
        } else salt = crypto.getRandomValues(new Uint8Array(16));
        const local = { e: data.e, tags: data.tags, settings: data.settings }, merged = Core.merge(local, remote);
        for (const k of DEVICE_ONLY) merged.settings[k] = data.settings[k];
        const changedHere = JSON.stringify(merged.e) !== JSON.stringify(data.e) || JSON.stringify(merged.tags) !== JSON.stringify(data.tags) || merged.settings !== data.settings;
        if (changedHere) {
          Object.assign(data, { e: merged.e, tags: merged.tags, settings: { ...DEFAULTS, ...merged.settings } });
          window.api.save(data);
          if (shown() && !document.activeElement?.matches('input, textarea')) { applyTheme(themeFor(route)); render(); }
        }
        const share = { ...merged, settings: Object.fromEntries(Object.entries(merged.settings).filter(([k]) => !DEVICE_ONLY.includes(k))) };
        if (JSON.stringify(share) !== JSON.stringify({ ...remote, settings: Object.fromEntries(Object.entries(remote.settings || {}).filter(([k]) => !DEVICE_ONLY.includes(k))) })) {
          const body = te.encode(JSON.stringify({ v: 1, salt: toB64(salt), data: toB64(await seal(te.encode(JSON.stringify(share)), salt)) }));
          if (!await put('diary.enc', body, t['diary.enc'])) continue;
        }
        // media: upload what only this device has, download what only GitHub has (a batch per run)
        const names = new Set(Object.values(data.e).flatMap(e => [...(e.photos || []), ...(e.voice || [])]));
        let up = 0, down = 0;
        for (const n of names) {
          const path = `media/${n}.enc`, here = await window.api.hasMedia(n);
          if (here && !t[path] && up < 15) { msg = `Uploading ${n}...`; paint(); await put(path, await seal(await mediaBytes(n), salt)); up++; }
          else if (!here && t[path] && down < 30) { msg = `Downloading ${n}...`; paint(); await window.api.putMedia(n, new Blob([await open(await blob(t[path]), salt)], { type: mime(n) })); down++; }
        }
        if (down && shown() && route.v === 'day' && !document.activeElement?.matches('input, textarea')) render();
        if (up === 15 || down === 30) again = true;
        break;
      }
      last = Date.now(); msg = '';
    } catch (err) { msg = err.message || 'Sync failed'; }
    busy = false; paint();
    if (again) { again = false; setTimeout(run, 1500); }
  }
  const shown = () => document.getElementById('world').classList.contains('open'); // the diary is unlocked and showing
  function paint() { const el = document.getElementById('syncstate'); if (el) el.textContent = status(); }
  function status() {
    if (msg) return msg;
    if (!last) return cfg?.token ? 'Not synced yet' : '';
    const m = Math.round((Date.now() - last) / 60000);
    return m < 1 ? 'Synced just now' : `Synced ${m} min ago`;
  }
  return {
    // runs once per launch (later calls just sync again): reads the saved settings, syncs, then every 5 minutes and when back online
    async start() {
      cfg = await window.api.secretGet();
      if (!cfg?.token) return;
      if (started) return run();
      started = true; run(); every = setInterval(run, 5 * 60000); addEventListener('online', run);
      if (route.v === 'settings' && shown()) render();
    },
    soon() { if (!cfg?.token) return; clearTimeout(soonT); soonT = setTimeout(run, 15000); },
    panel() {
      if (cfg?.token) return `<p class="sub"><b id="syncstate">${esc(status())}</b> &middot; repository ${esc(cfg.repo)}</p><div class="links"><button class="btn" data-sync="now">Sync now</button><button class="btn" data-sync="off">Turn off</button></div>`;
      return `<div class="syncform"><input id="syRepo" placeholder="github-user/private-repo" autocomplete="off" spellcheck="false">
        <input id="syToken" type="password" placeholder="GitHub token (fine-grained, Contents: read and write)" autocomplete="off">
        <input id="syPass" type="password" placeholder="Sync password, the same on every device (8+ characters)" autocomplete="new-password">
        <button class="btn" data-sync="on">Turn on sync</button></div><p class="sub">Setup steps are in docs/sync-setup.md, next to the app.</p>`;
    },
    async action(a) {
      Snd.click();
      if (a === 'now') return run();
      if (a === 'off') { if (!confirm('Turn off sync on this device? Your diary stays here and on GitHub.')) return; await window.api.secretSet(null); cfg = null; started = false; branch = null; keyCache = {}; clearInterval(every); return render(); }
      const repo = document.getElementById('syRepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''), token = document.getElementById('syToken').value.trim(), pass = document.getElementById('syPass').value;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token || pass.length < 8) { toast('Fill in the repository, the token and a sync password of 8+ characters'); return Snd.wrong(); }
      if (!await window.api.secretSet({ repo, token, pass })) { toast('Could not save the sync settings on this device'); return Snd.wrong(); }
      cfg = { repo, token, pass }; branch = null; keyCache = {};
      render(); this.start();
    },
  };
})();
