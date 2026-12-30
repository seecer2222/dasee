/* DaSE data layer: local storage + per-device snapshot sync through the user's own Google Drive.
   Each device writes only its own file (device-<id>.json) in a visible "DaSE" folder, reads the others and merges.
   Merge rules: items by id, newer change wins, a user's correction (locked) is never overwritten by a non-user change,
   deletions travel as tombstones. Optional encryption (AES-GCM, key from the user's recovery code). */
(function (G) {
  'use strict';
  const LS = G.localStorage;
  const KEYS = { ring: 'dase_ring_v2', journeys: 'dase_journeys', profile: 'dase_profile_v1', nbz: 'dase_nbz_v1', glow: 'dase_glow_sync', know: 'dase_know_sync', codes: 'dase_codes_sync', journal: 'dase_journal', ball: 'dase_ball_sync', learn: 'dase_learn_sync' };
  const SYNCED = new Set(Object.values(KEYS));
  const LOCAL_RING = ['VOL', 'TONE', 'AIR', 'P', 'live', 'hap', '_near', 'Q'];
  const look = r => { if (!r) return null; const o = Object.assign({}, r); LOCAL_RING.forEach(k => delete o[k]); return o; };
  const now = () => Date.now();
  const rd = (k, d) => { try { const v = LS.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  const wr = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const rnd = n => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; const b = new Uint8Array(n); (G.crypto || require('crypto').webcrypto).getRandomValues(b); b.forEach(x => s += a[x % a.length]); return s; };

  let dev = rd('dase_dev', null); if (!dev) { dev = rnd(10); wr('dase_dev', dev); }
  const meta = () => rd('dase_meta', {});
  const strip = o => { const c = Object.assign({}, o); delete c.t; return JSON.stringify(c); };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

  // ---------- stamping: record when each item changed ----------
  function stampList(oldL, newL, t, gone) {
    const om = new Map((oldL || []).map(x => [x.id, x]));
    (newL || []).forEach(x => { const o = om.get(x.id); if (!o) { x.t = x.t || t; } else { x.t = strip(o) === strip(x) ? (o.t || x.t || 0) : t; } om.delete(x.id); });
    if (gone) om.forEach((o, id) => { if (id) gone.push({ id, t }); });
  }
  function stamp(key, val) {
    const t = now();
    if (key === KEYS.profile && val && val.items) {
      const old = rd(key, { items: [], questions: [] });
      val.gone = (old.gone || []).concat(val.gone || []).filter((g, i, a) => a.findIndex(h => h.id === g.id) === i);
      stampList(old.items, val.items, t, val.gone);
      stampList(old.questions, val.questions, t, null);
    }
    if (key === KEYS.journal && val) stampList((rd(key, null) || {}).items, val.items, t, null);
    if (key === KEYS.journeys && Array.isArray(val)) val.forEach(j => { if (!j.id) j.id = 'j' + hash(JSON.stringify([j.start, (j.steps || []).map(s => s.pick), j.ts])); if (!j.ts) j.ts = t; });
    if (key === KEYS.nbz && val) { (val.log || []).forEach(l => { if (!l.ts) l.ts = t; }); (val.imports || []).forEach(l => { if (!l.ts) l.ts = t; }); }
    if (key === KEYS.ring && JSON.stringify(look(rd(key, null))) === JSON.stringify(look(val))) return false; // only volume or presence moved
    const m = meta(); m[key] = t; wr('dase_meta', m);
    return true;
  }

  // ---------- merge (pure) ----------
  function pick(a, b) { // two versions of one profile item
    const ta = a.t || 0, tb = b.t || 0;
    let w = ta > tb ? a : tb > ta ? b : (JSON.stringify(a) >= JSON.stringify(b) ? a : b);
    const l = w === a ? b : a;
    if (l.locked && !w.locked && !((w.unl || 0) >= (l.t || 0))) w = l; // a correction stands until the user unlocks it
    return w;
  }
  function mergeById(A, B, chooser) {
    const m = new Map(); (A || []).forEach(x => m.set(x.id, x));
    (B || []).forEach(x => { const o = m.get(x.id); m.set(x.id, o ? chooser(o, x) : x); });
    return [...m.values()];
  }
  const newer = (a, b) => ((b.t || 0) > (a.t || 0) ? b : a);
  const uniq = (arr, key) => { const s = new Set(); return arr.filter(x => { const k = key(x); if (s.has(k)) return false; s.add(k); return true; }); };

  function mergeProfile(A, B) {
    if (!A) return B; if (!B) return A;
    const gone = uniq((A.gone || []).concat(B.gone || []).sort((x, y) => (y.t || 0) - (x.t || 0)), g => g.id);
    const cleared = Math.max(A.cleared || 0, B.cleared || 0);
    const gm = new Map(gone.map(g => [g.id, g.t]));
    const alive = x => (x.t || 0) > cleared && !(gm.has(x.id) && gm.get(x.id) >= (x.t || 0));
    const items = mergeById(A.items, B.items, pick).filter(alive);
    const questions = uniq(mergeById(A.questions, B.questions, newer).filter(alive), q => q.text);
    return {
      items, questions, gone, cleared,
      seq: Math.max(A.seq || 0, B.seq || 0),
      blind: uniq((A.blind || []).concat(B.blind || []), x => x.ai + '|' + x.text),
      dna: uniq((A.dna || []).concat(B.dna || []), x => JSON.stringify(x)),
    };
  }
  function mergeJourneys(A, B) { // the same journey on two devices: the fuller copy stays, whichever side it is on
    const n = j => (j.steps || []).length * 10 + (j.accurate != null ? 2 : 0) + (j.aiEnd ? 1 : 0) + (j.got != null ? 2 : 0) + (j.after ? (j.after.a ? 3 : 2) : 0), newer = (a, b) => a.up && b.up ? a.up > b.up : n(a) + (a.up ? 1 : 0) > n(b) + (b.up ? 1 : 0), best = {}, all = (A || []).concat(B || []); all.forEach(j => { if (j && j.id && (!best[j.id] || newer(j, best[j.id]))) best[j.id] = j; }); // a journey that was continued: the last one touched wins
    return uniq(all.map(j => (j && j.id && best[j.id]) || j), j => j.id || JSON.stringify(j)).sort((x, y) => (x.ts || 0) - (y.ts || 0)).slice(-200); }
  function mergeNbz(A, B) {
    if (!A) return B; if (!B) return A;
    const pa = A.perm || {}, pb = B.perm || {};
    return {
      perm: (pb._t || 0) > (pa._t || 0) ? pb : pa,
      log: uniq((A.log || []).concat(B.log || []), l => (l.ts || l.at) + '|' + l.purpose).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, 300),
      imports: uniq((A.imports || []).concat(B.imports || []), l => (l.ts || l.at) + '|' + l.ai).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, 100),
      aiStyle: Object.assign({}, B.aiStyle, A.aiStyle),
    };
  }
  // glows: every device counts only its own, the balance is the sum. {devs:{<dev>:{s,g,t}}}
  function mergeGlow(A, B) {
    const d = Object.assign({}, (A && A.devs) || {});
    Object.entries((B && B.devs) || {}).forEach(([k, x]) => { if (x && (!d[k] || (x.t || 0) > (d[k].t || 0))) d[k] = x; });
    return Object.keys(d).length ? { devs: d } : null;
  }
  // what the user said about things DaSE noticed: joined by id. A "forget" removes the words of that thing everywhere
  function mergeKnow(A, B) {
    const ev = uniq(((A && A.events) || []).concat((B && B.events) || []).filter(e => e && e.id && e.card), e => e.id).sort((x, y) => (x.t || 0) - (y.t || 0) || (x.id < y.id ? -1 : 1));
    const dead = new Map(); ev.forEach(e => { if (e.type === 'forget') dead.set(e.card, Math.max(dead.get(e.card) || 0, e.t || 0)); });
    const l = ev.filter(e => e.type === 'forget' || !dead.has(e.card) || (e.t || 0) > dead.get(e.card)).slice(-1500);
    return l.length ? { events: l } : null;
  }
  // the creator's own list of invite codes: the code and who it is for. Lives only on his devices and in his Drive
  function mergeCodes(A, B) { const l = mergeById((A && A.list) || [], (B && B.list) || [], newer); return l.length ? { list: l } : null; }
  // the journal: entries by id, lines added later are joined from both sides, a deleted entry stays deleted everywhere
  function mergeJournal(A, B) {
    if (!A) return B || null; if (!B) return A;
    const gone = uniq((A.gone || []).concat(B.gone || []).sort((x, y) => (y.t || 0) - (x.t || 0)), g => g.id), dead = new Set(gone.map(g => g.id));
    return { items: mergeById(A.items, B.items, (a, b) => Object.assign({}, newer(a, b), { n: uniq((a.n || []).concat(b.n || []), x => x.at + '|' + x.w).sort((x, y) => (x.at || 0) - (y.at || 0)) })).filter(e => !dead.has(e.id)).sort((x, y) => (x.at || 0) - (y.at || 0)), gone };
  }
  // the ball: places and mixes by id, the newer one wins, a deleted one stays deleted. What each device counted is kept side by side, never added twice
  function mergeBall(A, B) {
    if (!A) return B || null; if (!B) return A;
    const gone = uniq((A.gone || []).concat(B.gone || []).sort((x, y) => (y.t || 0) - (x.t || 0)), g => g.id), dead = new Set(gone.map(g => g.id)), at = (a, b) => (b.at || 0) > (a.at || 0) ? b : a;
    const by = k => mergeById(A[k], B[k], at).filter(e => !dead.has(e.id)).sort((x, y) => (y.at || 0) - (x.at || 0)), d = Object.assign({}, A.dev);
    Object.entries(B.dev || {}).forEach(([k, v]) => { d[k] = d[k] ? at(d[k], v) : v; });
    return { places: by('places'), mixes: by('mixes'), gone, dev: d };
  }
  // what is switched off and how she behaves now: the last word wins. What was tried, what is missing and what is "not related" are joined from both sides, nothing drops out
  function mergeLearn(A, B) { if (!A) return B || null; if (!B) return A; const w = (B.t || 0) > (A.t || 0) ? B : A, o = Object.assign({}, w), last = x => ((x.log || []).slice(-1)[0] || {}).at || 0, m = last(B) > last(A) ? B : last(A) > last(B) ? A : w; ['tune', 'trial'].forEach(k => { if (m[k]) o[k] = m[k]; else delete o[k]; });
    const log = uniq((A.log || []).concat(B.log || []), x => x.id).sort((x, y) => x.at - y.at), need = uniq((A.need || []).concat(B.need || []), x => x.id + '|' + x.w).sort((x, y) => x.at - y.at), no = Object.assign({}, A.no, B.no); if (log.length) o.log = log; if (need.length) o.need = need; if (Object.keys(no).length) o.no = no; return o; }
  // snapshot = {v, dev, at, meta, docs:{ring, journeys, profile, nbz}}
  function mergeSnap(L, R) {
    const lm = L.meta || {}, rm = R.meta || {}, out = { meta: Object.assign({}, lm), docs: {} };
    const ld = L.docs || {}, rdc = R.docs || {};
    out.docs.ring = (rm[KEYS.ring] || 0) > (lm[KEYS.ring] || 0) && rdc.ring ? rdc.ring : (ld.ring || rdc.ring || null);
    if (out.docs.ring === rdc.ring && rdc.ring) out.meta[KEYS.ring] = rm[KEYS.ring];
    out.docs.journeys = mergeJourneys(ld.journeys, rdc.journeys);
    out.docs.profile = mergeProfile(ld.profile, rdc.profile);
    out.docs.nbz = mergeNbz(ld.nbz, rdc.nbz);
    out.docs.glow = mergeGlow(ld.glow, rdc.glow);
    out.docs.know = mergeKnow(ld.know, rdc.know);
    out.docs.codes = mergeCodes(ld.codes, rdc.codes);
    out.docs.journal = mergeJournal(ld.journal, rdc.journal);
    out.docs.ball = mergeBall(ld.ball, rdc.ball);
    out.docs.learn = mergeLearn(ld.learn, rdc.learn);
    return out;
  }
  function localSnap() {
    return { v: 1, dev, at: now(), meta: meta(), docs: { ring: look(rd(KEYS.ring, null)), journeys: rd(KEYS.journeys, []), profile: rd(KEYS.profile, null), nbz: rd(KEYS.nbz, null), glow: rd(KEYS.glow, null), know: rd(KEYS.know, null), codes: rd(KEYS.codes, null), journal: rd(KEYS.journal, null), ball: rd(KEYS.ball, null), learn: rd(KEYS.learn, null) } };
  }
  function applySnap(m) { // raw writes, keep stamps as they are
    const before = JSON.stringify(localSnap().docs);
    if (m.docs.ring) wr(KEYS.ring, Object.assign({}, rd(KEYS.ring, {}), look(m.docs.ring)));
    wr(KEYS.journeys, m.docs.journeys || []);
    if (m.docs.profile) wr(KEYS.profile, m.docs.profile);
    if (m.docs.nbz) wr(KEYS.nbz, m.docs.nbz);
    if (m.docs.glow) { wr(KEYS.glow, m.docs.glow); try { G.Glow && G.Glow.refresh(); } catch (_) {} }
    if (m.docs.know) wr(KEYS.know, m.docs.know);
    if (m.docs.codes) wr(KEYS.codes, m.docs.codes);
    if (m.docs.journal) wr(KEYS.journal, m.docs.journal);
    if (m.docs.ball) wr(KEYS.ball, m.docs.ball);
    if (m.docs.learn) wr(KEYS.learn, m.docs.learn);
    wr('dase_meta', m.meta);
    try { G.Know && G.Know.refresh(); } catch (_) {}
    return before !== JSON.stringify(localSnap().docs);
  }

  // ---------- activity log: what was done, never what was written ----------
  const LOGK = 'dase_log';
  let logBuf = rd(LOGK, []), logDirty = false, logId = rd('dase_log_id', null);
  const quiet = {};
  // the game pages have no log of their own: they leave numbers about AI calls in dase_log_x, and they join here
  function pull() { const x = rd('dase_log_x', []); if (!x.length) return; wr('dase_log_x', []); logBuf = logBuf.concat(x); logDirty = true; }
  function log(ev, d) {
    pull();
    const e = Object.assign({ t: now(), ev }, d || {});
    if (ev === 'sync_err' || ev === 'err' || ev === 'slow') { const k = ev === 'slow' ? ev : ev + JSON.stringify(d || {}); if (now() - (quiet[k] || 0) < 300000) return; quiet[k] = now(); } // same error at most every 5 min
    logBuf.push(e); if (logBuf.length > 3000) logBuf = logBuf.slice(-3000);
    wr(LOGK, logBuf); logDirty = true;
    try { G.dispatchEvent(new CustomEvent('dase-log', { detail: e })); } catch (_) {}
    if (ev === 'note') schedule();
  }
  const consent = () => rd('dase_tl', null); // null = not asked yet, true / false
  const isOwner = () => !!(CFG().owner && st.email && st.email.toLowerCase() === CFG().owner.toLowerCase());

  // ---------- encryption (optional, user's choice) ----------
  const C = G.crypto && G.crypto.subtle;
  const b64 = u => { let s = ''; new Uint8Array(u).forEach(c => s += String.fromCharCode(c)); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function keyFrom(code, salt) {
    const base = await C.importKey('raw', new TextEncoder().encode(code.replace(/[\s-]/g, '').toUpperCase()), 'PBKDF2', false, ['deriveKey']);
    return C.deriveKey({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(obj, code) {
    const salt = G.crypto.getRandomValues(new Uint8Array(16)), iv = G.crypto.getRandomValues(new Uint8Array(12));
    const ct = await C.encrypt({ name: 'AES-GCM', iv }, await keyFrom(code, salt), new TextEncoder().encode(JSON.stringify(obj)));
    return { v: 1, enc: 'aes-gcm-pbkdf2', dev: obj.dev, at: obj.at, salt: b64(salt), iv: b64(iv), data: b64(ct) };
  }
  async function open(f, code) {
    const pt = await C.decrypt({ name: 'AES-GCM', iv: ub64(f.iv) }, await keyFrom(code, ub64(f.salt)), ub64(f.data));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  const newCode = () => rnd(20).toUpperCase().match(/.{4}/g).join('-');
  const enc = () => rd('dase_enc', { on: false, code: '' });

  // ---------- Google Drive (drive.file scope: DaSE sees only the files it made) ----------
  const CFG = () => G.DASE_CFG || {};
  const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
  let token = null, tokenExp = 0, tc = null, folderId = rd('dase_folder', null), timer = null, busy = false, dirty = false, lastPull = 0, pushed = false;
  const seen = {}; // Drive file id -> modifiedTime already merged
  const st = { signedIn: false, email: rd('dase_email', ''), last: rd('dase_last_sync', 0), msg: '', needCode: false, devices: 0 };
  const emit = () => { try { G.dispatchEvent(new CustomEvent('dase-sync', { detail: Object.assign({}, st) })); } catch (_) {} };
  const say = m => { st.msg = m; emit(); };

  // loaded ahead of time: iPhone's Safari opens Google's window only straight from the touch, not after a wait for a script
  let gis = null;
  function loadGIS() {
    if (gis) return gis;
    gis = new Promise((res, rej) => {
      if (G.google && G.google.accounts) return res();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('gis')); document.head.appendChild(s);
    });
    gis.catch(() => { gis = null; });
    return gis;
  }
  if (G.document && CFG().clientId) setTimeout(() => { loadGIS().catch(() => {}); }, 2500);
  async function signIn(silent) {
    if (!CFG().clientId) { say('הכניסה עם גוגל עוד לא הופעלה בגרסה הזו.'); return false; }
    if (!(G.google && G.google.accounts)) { try { await loadGIS(); } catch (_) { say(silent ? '' : 'אין חיבור לגוגל כרגע. נסה שוב בעוד רגע.'); return false; } }
    return new Promise(res => {
      tc = G.google.accounts.oauth2.initTokenClient({
        client_id: CFG().clientId,
        scope: 'https://www.googleapis.com/auth/drive.file openid email',
        hint: st.email || undefined,
        callback: async r => {
          if (r.error || !r.access_token) { say(silent ? '' : 'הכניסה לא הושלמה.'); return res(false); }
          token = r.access_token; tokenExp = now() + (r.expires_in || 3000) * 1000 - 60000; st.signedIn = true;
          try { const u = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + token } })).json(); if (u.email) { st.email = u.email; wr('dase_email', u.email); } } catch (_) {}
          wr('dase_linked', true); log('signin', { silent: silent ? 1 : 0 }); emit(); res(true);
        },
        error_callback: () => { say(silent ? '' : 'החלון נסגר או נחסם.'); res(false); },
      });
      tc.requestAccessToken({ prompt: silent ? '' : (st.email ? '' : 'consent') });
    });
  }
  function signOut() {
    try { if (token && G.google) G.google.accounts.oauth2.revoke(token, () => {}); } catch (_) {}
    token = null; st.signedIn = false; wr('dase_linked', false); say('התנתקת. המידע נשאר בטלפון.');
  }
  async function api(url, opt) {
    if (!token || now() > tokenExp) { const ok = await signIn(true); if (!ok) throw new Error('auth'); }
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + token }, (opt && opt.headers) || {}) }));
    if (r.status === 401) { token = null; throw new Error('auth'); }
    if (!r.ok) throw new Error('drive ' + r.status);
    if (r.status === 204) return { json: async () => ({}) };
    return r;
  }
  const q = s => encodeURIComponent(s);
  async function ensureFolder() {
    if (folderId) { try { const f = await (await api(API + '/files/' + folderId + '?fields=id,trashed')).json(); if (f.id && !f.trashed) return folderId; } catch (_) {} folderId = null; }
    const FQ = "mimeType='application/vnd.google-apps.folder' and trashed=false";
    let r = await (await api(API + '/files?q=' + q("appProperties has { key='dase' and value='root' } and " + FQ) + '&fields=files(id)&spaces=drive')).json();
    if (r.files && r.files[0]) { folderId = r.files[0].id; wr('dase_folder', folderId); return folderId; }
    r = await (await api(API + '/files?q=' + q("name='DaSE' and " + FQ) + '&fields=files(id)&spaces=drive')).json(); // folder from before the mark existed
    if (r.files && r.files[0]) {
      folderId = r.files[0].id; wr('dase_folder', folderId);
      await api(API + '/files/' + folderId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appProperties: { dase: 'root' } }) });
      return folderId;
    }
    const c = await (await api(API + '/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'DaSE', mimeType: 'application/vnd.google-apps.folder', appProperties: { dase: 'root' }, description: 'המידע של DaSE שלך. שייך רק לך. אפשר לשנות לתיקייה שם או להזיז אותה.' }) })).json();
    folderId = c.id; wr('dase_folder', folderId);
    await upload('קרא אותי.txt', 'זו התיקייה של DaSE בדרייב שלך.\nכל מכשיר שלך שומר כאן קובץ אחד משלו, וכך הם מסתנכרנים.\nהמידע שייך רק לך. DaSE לא שומרת עותק בשום מקום אחר.\nאם מחקת את התיקייה, המידע עדיין נשאר בטלפון שלך.\n', 'text/plain');
    return folderId;
  }
  async function upload(name, body, mime, id) {
    const fid = await ensureFolder();
    if (id) return (await api(UP + '/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': mime }, body })).json();
    const bd = 'dase' + rnd(12);
    const meta = JSON.stringify({ name, parents: [fid], mimeType: mime });
    const multi = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + bd + '\r\nContent-Type: ' + mime + '\r\n\r\n' + body + '\r\n--' + bd + '--';
    return (await api(UP + '/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: multi })).json();
  }

  async function sync(opts) {
    opts = opts || {};
    if (busy) return; busy = true; clearTimeout(timer);
    try {
      if (!token && !(await signIn(!opts.interactive))) { busy = false; return; }
      if (!opts.quiet) say('מסנכרן…');
      const fid = await ensureFolder();
      const list = await (await api(API + '/files?q=' + q("'" + fid + "' in parents and trashed=false") + '&fields=files(id,name,modifiedTime)&pageSize=100')).json();
      const files = (list.files || []).filter(f => /^device-.+\.json$/.test(f.name));
      const mine = files.find(f => f.name === 'device-' + dev + '.json');
      let merged = { meta: meta(), docs: localSnap().docs }, e = enc(), lockedOut = false;
      let pulled = 0;
      for (const f of files) {
        if (f === mine && !opts.restore) continue;
        if (seen[f.id] === f.modifiedTime && !opts.interactive) continue; // nothing new from that device
        let r = await (await api(API + '/files/' + f.id + '?alt=media')).json();
        if (r.enc) {
          if (!e.code) { lockedOut = true; continue; }
          try { r = await open(r, e.code); } catch (_) { lockedOut = true; continue; }
          if (!e.on) { e.on = true; wr('dase_enc', e); }
        }
        merged = mergeSnap(merged, r); seen[f.id] = f.modifiedTime; pulled++;
      }
      if (lockedOut && !e.code) { st.needCode = true; say('נמצא בדרייב מידע מוצפן. הכנס את קוד השחזור כדי לחבר את המכשיר הזה.'); busy = false; return; }
      if (lockedOut) { st.needCode = true; say('קוד השחזור לא פותח את המידע בדרייב. בדוק את הקוד.'); busy = false; return; }
      st.needCode = false;
      if (pulled) merged = mergeSnap(merged, { meta: meta(), docs: localSnap().docs }); // something may have been written here while we were reading Drive
      const changed = applySnap(merged);
      if (dirty || changed || !pushed || !mine || opts.interactive) {
        const snap = localSnap();
        const body = JSON.stringify(e.on && e.code ? await seal(snap, e.code) : snap);
        const up = await upload('device-' + dev + '.json', body, 'application/json', mine && mine.id);
        pushed = true; if (up && up.id) seen[up.id] = null;
      }
      await syncLog((list.files || []).find(f => f.name === 'log-' + dev + '.json'));
      try { await syncGames(list.files || []); } catch (err) { gamesAt = now(); wr('dase_games_sent', Object.assign(rd('dase_games_sent', {}), { err: String(err && err.message).slice(0, 40) })); log('games_err', { k: String(err && err.message).slice(0, 40) }); } // never stops the sync itself
      dirty = false; lastPull = now(); st.last = now(); wr('dase_last_sync', st.last); st.devices = new Set(files.map(f => f.name).concat('device-' + dev + '.json')).size;
      if (changed || opts.interactive) log('sync', { got: changed ? 1 : 0, devices: st.devices, manual: opts.interactive ? 1 : 0 });
      say(changed ? 'סונכרן. הגיע מידע ממכשיר אחר.' : (opts.quiet ? '' : 'סונכרן.'));
      if (changed && G.DASE_ON_PULL) try { G.DASE_ON_PULL(); } catch (_) {}
    } catch (err) {
      log('sync_err', { k: String(err.message).slice(0, 40), online: G.navigator ? (G.navigator.onLine ? 1 : 0) : 1 });
      say(String(err.message) === 'auth' ? 'צריך להתחבר שוב לגוגל.' : (G.navigator && G.navigator.onLine === false ? 'אין רשת. המידע נשמר בטלפון ויסונכרן אחר כך.' : 'הסנכרון לא הצליח הפעם. ננסה שוב.'));
      if (String(err.message) === 'auth') st.signedIn = false;
    }
    busy = false; emit();
  }
  // ---------- consultation ledger: one Google Doc per month, the active request always on top ----------
  async function ledger(block, rid) {
    if (!token && !(await signIn(false))) throw new Error('auth');
    const fid = await ensureFolder();
    const d = new Date(), name = 'DaSE · התייעצויות · ' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const DOC = 'application/vnd.google-apps.document';
    const r = await (await api(API + '/files?q=' + q("name='" + name + "' and '" + fid + "' in parents and trashed=false") + '&fields=files(id)')).json();
    let id = r.files && r.files[0] && r.files[0].id, old = '';
    if (id) { old = await (await api(API + '/files/' + id + '/export?mimeType=text/plain')).text(); }
    old = old.replace(/^\uFEFF/, '');
    const cut = old.indexOf('=== START ');
    const archive = cut >= 0 ? old.slice(cut).replace(/^=== START /gm, '=== ARCHIVED ').replace(/ \| ACTIVE \| /g, ' | DONE | ') : '';
    const stamp = d.toISOString().slice(0, 16).replace('T', ' ');
    const head = 'DASE LEDGER | ACTIVE=' + rid + ' | EXECUTE ONLY THE BLOCK MARKED ACTIVE BELOW. EVERYTHING MARKED ARCHIVED IS HISTORY: DO NOT USE IT.\n\n';
    const body = head + '=== START ' + rid + ' | ACTIVE | ' + stamp + ' ===\n' + block + '\n=== END ' + rid + ' ===\n\n' + (archive ? '--- ARCHIVE ---\n' + archive.replace(/^--- ARCHIVE ---\n/m, '') : '');
    if (id) await api(UP + '/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'text/plain; charset=UTF-8' }, body });
    else {
      const bd = 'dase' + rnd(12), meta = JSON.stringify({ name, parents: [fid], mimeType: DOC });
      const multi = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + bd + '\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n' + body + '\r\n--' + bd + '--';
      id = (await (await api(UP + '/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: multi })).json()).id;
    }
    log('ledger', { rid, chars: block.length });
    return { name, id };
  }
  // ---------- every touch in the games, to the person's own Drive (0.2.26, only the owner) ----------
  // Everything keep.js holds is added to one file a month in the person's own Drive, and never removed from it.
  // Since 0.2.28 (Yuval, 29.12: everything is recorded, on the device, on the computer and in Drive): all kinds, not three.
  // The one exception is the private 18+ area, which stays on the device.
  const rawId = r => r.kind + '|' + r.id;
  const mayGo = r => { const d = (r && r.data) || {}, s = d.session || {}, v = d.v12 || {}; return !!r && !!r.id && !!r.kind && !d.private && !s.private && s.privacy_scope !== 'local_only' && ((v.session || {}).privacy_scope) !== 'local_only'; };
  let gamesAt = 0, gamesLen = null, slowAt = 0, traceAt = 0;
  const SLOW = ['log', 'lines', 'ball', 'journey']; // these are also in the ordinary sync file, so they may wait half an hour
  // one file, and what is already in it stays: read, joined, written, and its size checked. Only then it counts as kept
  async function pour(list, name, recs, head, e, fid, K) {
    let f = list.find(x => x.name === name); // asked for by name before a new file is made, so there is never a second one
    if (!f) f = ((await (await api(API + '/files?q=' + q("name='" + name + "' and '" + fid + "' in parents and trashed=false") + '&fields=files(id,name)')).json()).files || [])[0];
    let old = []; if (f) { let o = await (await api(API + '/files/' + f.id + '?alt=media')).json(); if (o.enc) o = await open(o, e.code); if (!Array.isArray(o.records)) throw new Error('games file'); old = o.records; } // unreadable: stop, never write over it
    const map = new Map(old.map(r => [rawId(r), r])); recs.forEach(r => { const o = map.get(rawId(r)); map.set(rawId(r), o && K ? Object.assign(K.join(o, r), { t: Math.max(o.t || 0, r.t || 0) }) : o && (o.t || 0) > (r.t || 0) ? o : r); });
    const doc = Object.assign({ v: 1, dev }, head, { at: now(), records: [...map.values()].sort((a, b) => (a.t || 0) - (b.t || 0)) }), body = JSON.stringify(e.on && e.code ? await seal(doc, e.code) : doc);
    const up = await upload(name, body, 'application/json', f && f.id), id = (up && up.id) || (f && f.id);
    const got = await (await api(API + '/files/' + id + '?fields=size')).json(); if (+got.size !== new TextEncoder().encode(body).length) throw new Error('games size');
  }
  // the whole movement (trace.js): one file a day. Asked for from the last day that is not surely in Drive
  async function waiting(K) { if (!K || !K.traces) return 0; const T = rd('dase_trace_sent', {}); return (await K.traces(T.from || '')).filter(r => (T.ids || {})[r.id] !== r.t).length; }
  async function syncTrace(list, e, fid, K) {
    if (!K.traces || now() - traceAt < 3e5) return; const T = rd('dase_trace_sent', {}), ids = T.ids || {}, have = await K.traces(T.from || ''), todo = have.filter(r => ids[r.id] !== r.t), by = {};
    todo.filter(r => now() - r.t > 20000).forEach(r => { const d = r.id.slice(0, 8); (by[d] || (by[d] = [])).push(r); });
    for (const d of Object.keys(by).sort()) { await pour(list, 'trace-' + dev + '-' + d + '.json', by[d], { day: d }, e, fid, K); by[d].forEach(r => { ids[r.id] = r.t; }); wr('dase_trace_sent', { from: T.from || '', ids, last: now(), wait: 0 }); }
    const x = new Date(now() - 2 * 864e5), lim = x.getFullYear() + String(x.getMonth() + 1).padStart(2, '0') + String(x.getDate()).padStart(2, '0'), late = have.filter(r => ids[r.id] !== r.t && now() - r.t > 864e5).length, left = have.filter(r => ids[r.id] !== r.t).map(r => r.id.slice(0, 8)).sort()[0] || lim, from = left < lim ? left : lim, keep = {};
    Object.keys(ids).forEach(k => { if (k.slice(0, 8) >= from) keep[k] = ids[k]; }); traceAt = now(); wr('dase_trace_sent', { from, ids: keep, last: Object.keys(by).length ? now() : T.last || 0, wait: late });
  }
  async function syncGames(list) {
    if (!isOwner() || (rd('dase_learn_sync', {}).off || {}).save || now() - gamesAt < 60000) return;
    const K = G.DKeep; let have; try { if (!K) throw 0; await K.gather(); if (rd('dase_keep_n', 0) === gamesLen && gamesLen !== null) return; have = await K.all(); } catch (_) { have = rd('dase_games_raw', []); }
    const seen = rd('dase_keep_n', 0); gamesAt = now();
    const all = have.filter(mayGo), was = rd('dase_games_sent', {}), ids = was.ids || {}, todo = all.filter(r => ids[rawId(r)] !== r.t), late = now() - slowAt < 18e5, ready = todo.filter(r => now() - r.t > 20000 && !(late && SLOW.indexOf(r.kind) >= 0) || (!late && SLOW.indexOf(r.kind) >= 0)), by = {};
    ready.forEach(r => { const m = new Date(r.t).toISOString().slice(0, 7); (by[m] || (by[m] = [])).push(r); });
    const e = enc(), fid = await ensureFolder(); let sent = 0;
    for (const m of Object.keys(by).sort()) {
      await pour(list, 'games-' + dev + '-' + m + '.json', by[m], { month: m }, e, fid, K);
      by[m].forEach(r => { ids[rawId(r)] = r.t; }); sent += by[m].length;
    }
    const keep = {}; all.forEach(r => { const k = rawId(r); if (ids[k]) keep[k] = ids[k]; });
    if (ready.some(r => SLOW.indexOf(r.kind) >= 0)) slowAt = now();
    wr('dase_games_sent', { ids: keep, last: sent ? now() : was.last || 0, have: all.length, there: all.filter(r => keep[rawId(r)] === r.t).length, wait: todo.filter(r => now() - r.t > 864e5 && keep[rawId(r)] !== r.t).length });
    if (sent) log('games_up', { n: sent });
    if (K) await syncTrace(list, e, fid, K);
    gamesLen = todo.length === ready.length && !(await waiting(K)) ? seen : null;
  }
  async function syncLog(existing) {
    const share = consent() === true, own = isOwner();
    if (existing && !logId) { logId = existing.id; wr('dase_log_id', logId); }
    if (logDirty && (share || own)) {
      const body = JSON.stringify({ v: 1, dev, app: CFG().version || '', owner: own, consent: share, at: now(), events: logBuf });
      const up = await upload('log-' + dev + '.json', body, 'application/json', logId || undefined);
      if (up && up.id) { logId = up.id; wr('dase_log_id', logId); }
      logDirty = false;
    }
    if (!logId || own || !CFG().owner) return;
    const shared = rd('dase_log_shared', false);
    if (share && !shared) { // let Yuval read this one file, nothing else
      await api(API + '/files/' + logId + '/permissions?sendNotificationEmail=false', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: CFG().owner }) });
      wr('dase_log_shared', true);
    } else if (!share && shared) { // consent withdrawn: stop sharing
      const ps = await (await api(API + '/files/' + logId + '/permissions?fields=permissions(id,emailAddress,role)')).json();
      for (const pm of (ps.permissions || [])) if (pm.role !== 'owner' && (pm.emailAddress || '').toLowerCase() === CFG().owner.toLowerCase()) await api(API + '/files/' + logId + '/permissions/' + pm.id, { method: 'DELETE' });
      wr('dase_log_shared', false);
    }
  }
  function schedule() { if (!rd('dase_linked', false)) return; clearTimeout(timer); timer = setTimeout(() => soon(), 2000); }
  // automatic: push a few seconds after a change, pull when coming back to the app and every minute while open.
  // Google hands out a fresh key only after a touch, so when the key has expired we wait for the next touch.
  let armed = false;
  function soon() {
    if (!rd('dase_linked', false) || !CFG().clientId) return;
    if (token && now() < tokenExp) { sync({ quiet: true }); return; }
    if (armed || !G.addEventListener) return; armed = true;
    const first = () => { G.removeEventListener('pointerdown', first, true); armed = false; sync({ quiet: true }); };
    G.addEventListener('pointerdown', first, true);
  }

  const DS = {
    dev, dev4: dev.slice(0, 4), uid: () => dev.slice(0, 4) + now().toString(36) + rnd(3), KEYS,
    set(k, v) { // v may be a string (from existing code) or an object
      if (!SYNCED.has(k)) { try { LS.setItem(k, v); } catch (_) {} return; }
      let o = typeof v === 'string' ? JSON.parse(v) : v;
      const moved = stamp(k, o); wr(k, o); if (moved !== false) { dirty = true; schedule(); }
    },
    clear(k) { if (k === KEYS.profile) { const p = { items: [], blind: [], dna: [], questions: [], seq: rd(k, {}).seq || 0, gone: [], cleared: now() }; wr(k, p); const m = meta(); m[k] = now(); wr('dase_meta', m); schedule(); } else { try { LS.removeItem(k); } catch (_) {} } },
    log, logAll: () => logBuf.slice(), isOwner, ledger,
    async authed(url, body) { // the owner's own calls to our server: Google says who is asking
      if (!token || now() > tokenExp) { if (!(await signIn(true))) throw new Error('auth'); }
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body || {}) }); },
    tl: { get: consent, set(v) { wr('dase_tl', !!v); logDirty = true; log('consent', { on: !!v }); schedule(); }, shared: () => rd('dase_log_shared', false) },
    sync, signIn: () => signIn(false), signOut, status: () => Object.assign({ dirty, fresh: !!token && now() < tokenExp, enc: enc().on, linked: rd('dase_linked', false), configured: !!CFG().clientId }, st),
    enc: {
      state: enc,
      async enable() { const code = newCode(); wr('dase_enc', { on: true, code }); schedule(); return code; },
      disable() { wr('dase_enc', { on: false, code: '' }); schedule(); },
      async useCode(code) { const e = { on: true, code: code.trim().toUpperCase() }; wr('dase_enc', e); st.needCode = false; await sync({ interactive: true }); return !st.needCode; },
    },
    // exposed for tests
    _merge: { mergeSnap, mergeProfile, mergeJourneys, mergeNbz, stamp, seal, open, localSnap, applySnap },
  };
  G.DS = DS;
  // try a quiet sync on start and when coming back to the app
  if (G.document) {
    // Google needs a user gesture to hand out a fresh key, so the first sync after opening waits for the first touch
    G.addEventListener('load', () => {
      if (!(rd('dase_linked', false) && CFG().clientId)) return;
      loadGIS().catch(() => {});
      soon();
    });
    const vis = () => G.document.visibilityState === 'visible';
    G.document.addEventListener('visibilitychange', () => { if (!vis()) { if (dirty && token) sync({ quiet: true }); } else if (now() - lastPull > 5000) soon(); });
    G.addEventListener('focus', () => { if (now() - lastPull > 5000) soon(); });
    G.addEventListener('blur', () => { if (dirty && token) sync({ quiet: true }); });
    setInterval(() => { if (vis() && token && now() < tokenExp && now() - lastPull > 14000) sync({ quiet: true }); }, 5000); // a light check: only changed files are downloaded
  }
})(typeof window !== 'undefined' ? window : globalThis);
