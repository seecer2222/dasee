/* DaSEe web — stands in for the Android app's bridge (window.DaseAndroid), so the same game pages
   that run inside DaSE|e on Android run here in any browser, unchanged.
   - AI requests go to our small middleman (api.dasee.me, phase "game"). The player's own typed words are
     already masked by the pages before any request.
   - Full game records stay in this browser (the newest in dase_games_raw, all of them in the large storage, see keep.js).
   - A short summary of every finished game joins dase_journeys, which syncs to the user's own Drive.
   Nothing here invents data: what the page does not report stays empty. */
(function () {
  'use strict';
  var CFG = window.DASE_CFG || {};
  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '') || 'bubbles';
  var GAME = { bubbles: 'בועות', tiles: 'אריחים', values: 'מה לא למכירה' }[page] || page;
  var uid = function () { return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };

  function owner() { var e = String(rd('dase_email', '') || '').toLowerCase(); return !!(CFG.owner && e && e === CFG.owner.toLowerCase()); }

  // full records. Nothing is cut: the small storage is emptied only of what is confirmed in the large one (keep.js)
  function keepRaw(kind, id, obj) {
    var a = rd('dase_games_raw', []), i = -1;
    for (var k = 0; k < a.length; k++) if (a[k].id === id && a[k].kind === kind) { i = k; break; }
    var e = { id: id, kind: kind, game: page, t: Date.now(), data: obj };
    if (i >= 0) a[i] = e; else a.push(e);
    var fit = wr('dase_games_raw', a), K = window.DKeep;
    if (K) K.put(e).then(function () { if (!fit || a.length > 80) return K.mirror(fit ? 80 : 20); }).catch(function () {});
  }
  // tiles used to be written down only at the end. Now also on the way, so a game that was left in the middle is kept (0.2.28)
  var MID = '';
  function midway(leaving) {
    try { var T = window.TILES, S = T && T.state(); if (!S || S.saved || S.status === 'completed' || !S.events || !S.events.length) return;
      var k = S.sid + '|' + S.events.length; if (k === MID && !leaving) return; MID = k;
      var id = 'g_' + S.sid, r = T.record(false); if (leaving) keepRaw('surface', id, r); else if (window.DKeep) window.DKeep.put({ id: id, kind: 'surface', game: 'tiles', t: Date.now(), data: r }).catch(function () {}); } catch (_) {}
  }
  if (page === 'tiles') { setInterval(midway, 5000); document.addEventListener('visibilitychange', function () { if (document.hidden) midway(1); }); window.addEventListener('pagehide', function () { midway(1); }); }
  // one short line per game in the journeys list (this is what reaches Drive)
  function summary(s) {
    var a = rd('dase_journeys', []), i = -1;
    for (var k = 0; k < a.length; k++) if (a[k].id === s.id) { i = k; break; }
    if (i >= 0) a[i] = Object.assign(a[i], s); else a.push(s);
    wr('dase_journeys', a.slice(-200));
  }
  var lab = function (x) { return typeof x === 'string' ? x : (x && (x.label || x.l || x.t)) || null; };
  var picks = function (arr) { return (arr || []).map(lab).filter(Boolean).slice(0, 30).map(function (p) { return { pick: p }; }); };

  // numbers about each AI call (time, size, cost, cut or not), never the words. ds.js adds them to the activity log.
  function used(ph, j, t0, st) { var u = (j && j.u) || {}, a = rd('dase_log_x', []);
    a.push({ t: Date.now(), ev: 'ai', ph: ph, g: page, ok: j && j.text ? 1 : 0, ms: Date.now() - t0, st: st == null ? null : st, k: u.kind || null, ln: u.line || null, tin: u.in == null ? null : u.in, tout: u.out == null ? null : u.out, usd: u.usd == null ? null : u.usd, cut: u.cut == null ? null : u.cut });
    wr('dase_log_x', a.slice(-300)); }
  // a direction that DaSE (or the player, from a card) planted for this world: used once
  var SEED = window.Lead ? window.Lead.take(page) : null; window.DASE_SEED = SEED;
  // the private 18+ topic of bubbles: nothing from it goes to any AI, to Drive or to the talk window
  function priv() { return window.__dasePrivate === true; } // set by bubbles.html startPack
  function wantLine(p) { // tells the word engine what the player said they want. Only for word rounds.
    if (!/"options"|^\[surface:tiles\]/.test(p)) return p;
    var w = { precise: 'to find something precise', assoc: 'a journey of associations', brain: 'a brainstorm: many different directions, unexpected angles', want: 'to see what they feel like' }[INTENT], f = window.Lead ? window.Lead.free() : 1;
    return p + (w ? '\nWhat the player said they want right now: ' + w + '.' : '') + (f === 0 ? '\nStay very close to the player\'s own choices.' : f === 2 ? '\nThe player asked to be surprised: go further from their choices than usual.' : '');
  }
  var AIQ = {}, HOLD = page === 'tiles' && !SEED, HELD = [], INTENT = null, GUESS = { n: 0, hit: 0, mode: null };
  var glow = function (k, n, why) { try { window.Glow && window.Glow.add(k, n, why, page); } catch (_) {} };
  window.DaseAndroid = {
    appBuild: function () { return 'web-' + (CFG.version || ''); },
    edition: function () { return owner() ? 'owner' : 'user'; },
    aiRequest: function (id, prompt) {
      if (!CFG.ai || priv()) { setTimeout(function () { window.__daseAiReply && window.__daseAiReply(id, null); }, 0); return; }
      if (HOLD) { HELD.push(id); return; }
      var c = new AbortController(); AIQ[id] = c; busy(1); var t0 = Date.now(), st = null; var t = setTimeout(function () { c.abort(); }, 44000);
      fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
        body: JSON.stringify({ phase: 'game', game: page, prompt: wantLine(String(prompt)).slice(0, 12000) }) })
        .then(function (r) { st = r.status; return r.ok ? r.json() : null; })
        .then(function (j) { used('game', j, t0, st); var txt = j && j.text ? j.text : null; if (txt) { var m = txt.match(/\{[\s\S]*\}/); txt = m ? m[0] : txt; } window.__daseAiReply && window.__daseAiReply(id, txt); })
        .catch(function () { used('game', null, t0, st); window.__daseAiReply && window.__daseAiReply(id, null); })
        .then(function () { clearTimeout(t); delete AIQ[id]; busy(-1); });
    },
    // bubbles
    saveSession: function (json) {
      try {
        var o = JSON.parse(json), d = o.data || {}, id = 'g_' + (o.sid || uid());
        keepRaw('bubbles_session', id, o);
        if (!o.private) summary({ id: id, ts: Date.now(), at: new Date().toString(), kind: 'game', game: 'bubbles', start: GAME + (d.pack ? ' · ' + d.pack : ''),
          steps: picks(d.final), meta: { rounds: (d.rounds || []).length, precision: d.precision == null ? null : d.precision, ai: !!d.ai, unclear: (d.unclear || []).length, intent: INTENT } });
        ended(id, o.private ? [] : picks(d.final).map(function (x) { return x.pick; }), !!o.private);
        return 'ok';
      } catch (_) { return 'error:parse'; }
    },
    saveBubbleBatch: function (json) { try { var o = JSON.parse(json); var s = o.session || {}; if (s.privacy_scope === 'local_only') return 'ok'; if (window.DKeep && s.session_id) window.DKeep.put({ id: s.session_id, kind: 'bubbles_v12', game: 'bubbles', t: Date.now(), data: o }).catch(function () { keepRaw('bubbles_v12', s.session_id, o); }); else keepRaw('bubbles_v12', s.session_id || uid(), o); return 'ok'; } catch (_) { return 'error:parse'; } },
    // tiles
    saveSurfaceSession: function (local, pc) {
      try {
        try { if (window.TILES) settle(window.TILES.state()); } catch (_) {}
        var r = JSON.parse(local), s = r.session || {}, id = 'g_' + (s.session_id || uid());
        keepRaw('surface', id, r);
        var chosen = (r.items || []).filter(function (i) { return /chos|stay|pick|commit|select|kept/i.test(String(i.outcome || '')); });
        summary({ id: id, ts: Date.now(), at: new Date().toString(), kind: 'game', game: 'tiles', start: GAME, steps: picks(chosen), from: (window.TILES && window.TILES.state() || {}).anchor || undefined,
          meta: { status: s.status || null, commits: s.commits == null ? null : s.commits, modes: s.modes_used || [], ai: !!s.ai_used, intent: INTENT, guess: GUESS.n ? { n: GUESS.n, hit: GUESS.hit, mode: GUESS.mode } : null } });
        if (s.status === 'completed') { glow('s', 1, 'עולם האריחים'); if (GUESS.n >= 3) glow('g', 1, 'נתת לדאסי לנחש'); }
        var n = (+rd('dase_tiles_done', 0) || 0) + (s.status === 'completed' ? 1 : 0); wr('dase_tiles_done', n);
        if (s.status === 'completed') ended(id, chosen.map(lab).filter(Boolean));
        return 'ok';
      } catch (_) { return 'error:parse'; }
    },
    surfaceGames: function () { return +rd('dase_tiles_done', 0) || 0; },
    // values (and later other play packs)
    saveRawBlob: function (kind, id, json) {
      try {
        var x = JSON.parse(json), gid = 'g_' + (id || uid());
        keepRaw(kind || 'blob', gid, x);
        var sacred = (x.items || []).filter(function (i) { return /sacred|not_for_sale|keep/i.test(String(i.final_outcome || '')); })
          .map(function (i) { return (i.attrs && (i.attrs.he || i.attrs.en)) || i.label || null; }).filter(Boolean);
        summary({ id: gid, ts: Date.now(), at: new Date().toString(), kind: 'game', game: page, start: GAME, steps: picks(sacred),
          meta: { items: (x.items || []).length, intent: INTENT } });
        if (x.session && x.session.status === 'completed' && !DONE[gid]) { glow('s', 1, 'עולם ' + GAME); ended(gid, sacred, false, true); }
        return 'ok';
      } catch (_) { return 'error:parse'; }
    },
    // "the door to your AI": paste answers by hand, the web cannot read the clipboard silently
    readClipboard: function () { if (PENDING_PASTE) { var x = PENDING_PASTE; PENDING_PASTE = null; return x; } try { return window.prompt('הדבק כאן את התשובה מהבינה שלך') || ''; } catch (_) { return ''; } },
    saveDoorReply: function (json) { try { keepRaw('door_reply', uid(), JSON.parse(json)); return 'ok'; } catch (_) { return 'error:parse'; } },
    pendingWords: function (n) { try { return JSON.stringify(nextWords(+n || 3)); } catch (_) { return '[]'; } },
    wordResult: function (id, kept) { var u = rd('dase_words_used', {}); u[id] = { kept: !!kept, t: Date.now() }; wr('dase_words_used', u); return 'ok'; },
    pendingQuestion: function () { return ''; },
    questionShown: function () {},
    answerQuestion: function (rid, a) { keepRaw('door_answer', uid(), { reply_id: rid, answer: String(a).slice(0, 2000) }); return 'ok'; }
  };

  // ---------- the end of a world is not a wall: "what next?" ----------
  var DONE = {};
  function ended(id, words, isPriv, noAi) {
    if (DONE[id] || isPriv) return; DONE[id] = 1; var lx = rd('dase_log_x', []); lx.push({ t: Date.now(), ev: 'g_done', g: page }); wr('dase_log_x', lx.slice(-300));
    if (!window.Lead) return;
    setTimeout(function () {
      var c = document.getElementById('copy'), old = document.getElementById('leadBlock'); if (!c) return; if (old) old.remove();
      var at = c.parentNode.id === 'finIn' ? c : c.parentNode;
      at.parentNode.insertBefore(window.Lead.block({ at: 'end', world: page, picks: words, intent: INTENT || '', noAi: !!noAi }), at);
    }, 60);
  }

  // ---------- continuity: words that come back ----------
  var PENDING_PASTE = null, ASKING = 0;
  function hsh(t) { var h = 5381; t = String(t); for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function nextWords(n) {
    var used = rd('dase_words_used', {}), out = [], seen = {}; rd('dase_words_no', []).forEach(function (w) { seen[w] = 1; });
    var add = function (label, src) { if (!label || seen[label] || out.length >= n) return; var id = 'w' + hsh(src + '|' + label); if (used[id]) return; seen[label] = 1; out.push({ id: id, label: String(label).slice(0, 40), ai_name: src }); };
    // 1. words that DaSE or your own AI suggested after an earlier game
    rd('dase_games_raw', []).filter(function (x) { return x.kind === 'door_reply'; }).slice(-4).reverse()
      .forEach(function (x) { ((x.data && x.data.words) || []).forEach(function (w) { add(typeof w === 'string' ? w : w.label, (x.data && x.data.ai_name) || 'דאסי'); }); });
    // 2. one word you chose some days ago and have not met since: the surprise
    var j = rd('dase_journeys', []), now = Date.now(), recent = {}, old = [];
    j.forEach(function (x) { var age = now - (x.ts || 0); (x.steps || []).forEach(function (s) { if (!s.pick) return; if (age < 2 * 864e5) recent[s.pick] = 1; else if (age < 30 * 864e5 && x.game !== 'values' && !x.private) old.push(s.pick); }); }); // never from "what is not for sale" or the private area: these words go on to the AI with the rest of the set (found by the standing check, 31.12.2026)
    old = old.filter(function (w) { return !recent[w]; });
    if (old.length && !out.length) add(old[Math.floor(Math.random() * old.length)], 'זיכרון');
    return out;
  }

  // ---------- "שאל את דאסי": the door, automatic ----------
  function askDase(btn) {
    if (priv()) return;
    var copy = document.getElementById('copy'), paste = document.getElementById('paste'); if (!copy || !paste || !CFG.ai) return;
    var text = null, orig = navigator.clipboard && navigator.clipboard.writeText;
    try { if (navigator.clipboard) navigator.clipboard.writeText = function (t) { text = String(t); return Promise.resolve(); }; } catch (_) {}
    ASKING = Date.now(); try { copy.click(); } catch (_) {}
    try { if (navigator.clipboard) navigator.clipboard.writeText = orig; } catch (_) {}
    if (!text) { try { var o = document.getElementById('jsonOut'); if (o && o.value) text = o.value; } catch (_) {} }
    if (!text) return;
    btn.disabled = true; busy(1); var t0 = Date.now(), st = null;
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 60000);
    fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal, body: JSON.stringify({ phase: 'door', game: page, prompt: text.slice(0, 12000) }) })
      .then(function (r) { st = r.status; return r.ok ? r.json() : null; })
      .then(function (j) { used('door', j, t0, st); if (j && j.text) { PENDING_PASTE = j.text; keepRaw('door_ask', uid(), { game: page, chars: text.length }); glow('g', 1, 'שאלת את דאסי'); paste.click(); fromDase(); } else alert('דאסי לא הצליחה לענות עכשיו. אפשר לנסות שוב, או להעתיק לבינה אחרת.'); })
      .catch(function () { used('door', null, t0, st); alert('אין חיבור כרגע. אפשר לנסות שוב בעוד רגע.'); })
      .then(function () { clearTimeout(t); busy(-1); btn.disabled = false; });
  }
  // the answer came from DaSE herself: no need to ask "which AI?"
  function fromDase() { var a = document.getElementById('pAi'), w = document.getElementById('pAiW'); if (!a || !w || w.style.display === 'none') return; var o = a.querySelector('[data-n="other"]'); if (o && / x\b/.test(o.className)) o.click(); w.style.display = 'none'; }
  function addAsk() {
    var paste = document.getElementById('paste'); if (!paste || document.getElementById('daseAsk') || !CFG.ai) return;
    var b = document.createElement('button'); b.id = 'daseAsk'; b.type = 'button'; b.className = paste.className; b.textContent = '✦ שאל את דאסי';
    b.style.cssText = (paste.getAttribute('style') || '') + ';border-color:rgba(190,160,255,.6)';
    b.onclick = function () { askDase(b); }; paste.parentNode.insertBefore(b, paste);
    var sync = function () { b.style.display = paste.style.display === 'none' || priv() ? 'none' : ''; }; sync();
    new MutationObserver(sync).observe(paste, { attributes: true, attributeFilter: ['style'] });
  }
  new MutationObserver(function () { addAsk(); }).observe(document.documentElement, { childList: true, subtree: true });

  // ---------- while DaSE works: a living sign instead of "the AI is computing" ----------
  var BUSY = 0, LT = null, WORDS = ['מקשיבה', 'מחברת', 'אוספת', 'בונה'];
  function busy(d) { BUSY = Math.max(0, BUSY + d); clearTimeout(LT); if (BUSY) LT = setTimeout(function () { show(true); }, 250); else show(false); }
  function show(on) {
    var el = document.getElementById('daseBusy');
    if (!el) {
      var st = document.createElement('style');
      st.textContent = '#daseBusy{position:fixed;left:50%;top:44%;transform:translate(-50%,-50%) scale(.9);z-index:99998;pointer-events:none;opacity:0;transition:opacity .4s,transform .4s;text-align:center;font:15px Heebo,system-ui,sans-serif;color:var(--d2)}' +
        '#daseBusy.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#daseBusy .r{width:84px;height:84px;margin:0 auto 10px;border-radius:50%;position:relative;filter:drop-shadow(0 0 14px rgba(170,140,255,.55))}' +
        '#daseBusy .r:before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,#7fd6ff,#b98cff,#ff8fd0,#ffd27f,#7fd6ff);-webkit-mask:radial-gradient(circle,transparent 58%,#000 60%,#000 66%,transparent 68%);mask:radial-gradient(circle,transparent 58%,#000 60%,#000 66%,transparent 68%);animation:dsSpin 3.2s linear infinite}' +
        '#daseBusy .r:after{content:"";position:absolute;inset:26px;border-radius:50%;background:radial-gradient(circle,rgba(220,200,255,.9),rgba(160,120,255,.15) 70%,transparent);animation:dsBreath 2.4s ease-in-out infinite}' +
        '#daseBusy b{display:block;font-weight:400;letter-spacing:.5px;text-shadow:0 1px 8px rgba(0,0,0,.6)}#daseBusy small{opacity:.7;text-shadow:0 1px 8px rgba(0,0,0,.6)}' +
        '@keyframes dsSpin{to{transform:rotate(360deg)}}@keyframes dsBreath{0%,100%{transform:scale(.7);opacity:.6}50%{transform:scale(1.05);opacity:1}}';
      document.head.appendChild(st);
      el = document.createElement('div'); el.id = 'daseBusy'; el.innerHTML = '<div class="r"></div><b>דאסי</b><small></small>'; document.body.appendChild(el);
    }
    el.classList.toggle('on', on);
    clearInterval(el._t); if (on) { var k = 0, sm = el.querySelector('small'); sm.textContent = WORDS[0] + '…'; el._t = setInterval(function () { k = (k + 1) % WORDS.length; sm.textContent = WORDS[k] + '…'; }, 1600); }
  }
  // the pages' own "the AI is …" progress lines are hidden: the sign above says it
  var WAIT = /^\s*(הבינה (בונה|מדייקת|פותחת|קוראת|צריכה)|מביא עוד אפשרויות|The AI is (building|sharpening|opening|reading))[^]*…\s*$/;
  new MutationObserver(function (ms) { ms.forEach(function (m) { [m.target].concat([].slice.call(m.addedNodes || [])).forEach(function (n) {
    var t = n.nodeType === 3 ? n : (n.childNodes && n.childNodes.length === 1 && n.childNodes[0].nodeType === 3 ? n.childNodes[0] : null);
    if (t && (WAIT.test(t.textContent) || (Date.now() - ASKING < 1500 && /^\s*(הועתק|Copied)/.test(t.textContent)))) t.textContent = ''; }); }); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  // iPhone / iPad only: a field smaller than 16px makes Safari zoom the page and stay zoomed
  (function () { var st = document.createElement('style'); st.textContent = '@supports (-webkit-touch-callout:none){input,textarea,select{font-size:16px!important}canvas,button{-webkit-user-select:none;-webkit-touch-callout:none}}'; document.head.appendChild(st); })();
  // a way home, on every game page
  function home() {
    if (window.Shell || document.getElementById('daseHome')) return; // the way home is in the top bar (shell.js)
    var b = document.createElement('a'); b.id = 'daseHome'; b.href = '../'; b.textContent = '‹ דאסי';
    b.setAttribute('aria-label', 'חזרה לבית');
    b.style.cssText = 'position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99999;font:14px Heebo,system-ui,sans-serif;color:inherit;opacity:.75;text-decoration:none;border:1px solid rgba(128,128,128,.35);border-radius:18px;padding:6px 12px;background:rgba(127,127,127,.12);backdrop-filter:blur(6px)';
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', home); else home();

  // ================= 0.2.5 =================
  var EN = /^en/.test(document.documentElement.lang || '');
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function css025() {
    if (document.getElementById('d025css')) return;
    var st = document.createElement('style'); st.id = 'd025css';
    st.textContent = '.d5sheet{position:fixed;inset:0;z-index:100001;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.5);font:15px/1.5 Heebo,system-ui,sans-serif}' +
      '.d5box{width:min(520px,100%);max-height:82vh;overflow:auto;background:var(--d1);color:var(--d2);border:1px solid var(--d3);border-radius:18px 18px 0 0;padding:18px 16px 24px}' +
      '.d5box h3{margin:0 0 4px;font-size:18px;font-weight:600}.d5box p{margin:0 0 12px;color:var(--d5);font-size:13px}' +
      '.d5chips{display:flex;flex-wrap:wrap;gap:8px}.d5chips button,.d5btn{background:var(--d4);border:1px solid var(--d3);color:var(--d2);border-radius:18px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer}' +
      '.d5chips button:hover{border-color:#8f7dff}.d5row{display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:8px}' +
      '.d5skip{background:none;border:0;color:var(--d5);font:inherit;font-size:13px;cursor:pointer}.d5talk{border-color:rgba(190,160,255,.7)!important}' +
      '#d5fab{position:fixed;right:10px;bottom:calc(52px + env(safe-area-inset-bottom));z-index:99990;background:var(--d8);backdrop-filter:blur(8px);color:var(--d2);border:1px solid rgba(190,160,255,.55);border-radius:18px;padding:6px 12px;font:13px Heebo,system-ui,sans-serif;cursor:pointer}' +
      '.d5msgs{display:flex;flex-direction:column;gap:8px;margin:10px 0;min-height:40px}.d5m{padding:8px 11px;border-radius:12px;font-size:14px;white-space:pre-wrap}' +
      '.d5m.me{background:var(--d7);align-self:flex-start}.d5m.ds{background:var(--d4);border:1px solid var(--d3);align-self:flex-end}' +
      '.d5in{display:flex;gap:8px}.d5in input{flex:1;background:var(--d6);border:1px solid var(--d3);border-radius:12px;color:var(--d2);padding:9px 11px;font:inherit}' +
      '#d5toast{position:fixed;left:50%;top:calc(66px + env(safe-area-inset-top));transform:translateX(-50%);z-index:99997;background:var(--d8);border:1px solid var(--d3);color:var(--d2);border-radius:16px;padding:7px 14px;font:14px Heebo,system-ui,sans-serif;opacity:0;transition:opacity .4s;pointer-events:none}' +
      '#d5toast.on{opacity:1}#d5trail{position:absolute;inset:0;pointer-events:none;z-index:5;overflow:visible}' +
      '#d5gm{position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99990;background:var(--d8);color:var(--d5);border:1px solid var(--d3);border-radius:14px;padding:4px 10px;font:12px Heebo,system-ui,sans-serif;cursor:pointer}';
    document.head.appendChild(st);
  }
  function toast(t, ms) { css025(); var e = document.getElementById('d5toast'); if (!e) { e = document.createElement('div'); e.id = 'd5toast'; document.body.appendChild(e); } e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('on'); }, ms || 1800); }

  // ---- 1. what do you want right now? (asked once, at the start of every world) ----
  var INTENTS = EN ? [['want', 'What I feel like'], ['precise', 'Looking for precision'], ['assoc', 'A journey of associations, with a summary'], ['brain', 'Brainstorm'], ['suggest', 'Suggest a field'], ['dunno', 'Don\'t know']]
    : [['want', 'מה בא לי'], ['precise', 'מחפש דיוק'], ['assoc', 'מסע הקשרים, עם סיכום בסוף'], ['brain', 'סיעור מוחות'], ['suggest', 'תציעי לי תחום'], ['dunno', 'לא יודע']];
  function release(restart) {
    HOLD = false; LASTB = 0; CUR = null; var h = HELD.splice(0); h.forEach(function (id) { try { window.__daseAiReply && window.__daseAiReply(id, null); } catch (_) {} });
    if (restart && page === 'tiles' && window.TILES && window.TILES.newGame) { try { var S = window.TILES.state(); if (S && !S.commits && !S.ended) window.TILES.newGame(); } catch (_) {} }
  }
  function setIntent(k) { INTENT = k; if (page === 'bubbles' && (k === 'precise' || k === 'brain' || k === 'assoc')) { var d = document.getElementById(k === 'precise' ? 'dDeep' : 'dWide'); if (d) d.click(); } guessChip(); }
  function openSeed() { // the world opens with the direction already planted
    INTENT = SEED.intent || 'want'; setIntent(INTENT); if (SEED.goal) setTimeout(function () { toast('✦ ' + SEED.goal, 3200); }, 700);
    if (page !== 'bubbles' || !SEED.goal) return;
    var q = document.getElementById('mkQ'), o = document.getElementById('mkO'), ok = document.getElementById('mkOk'); if (!q || !o || !ok) return;
    var ws = (SEED.words || []).map(function (w) { return w.t; }).filter(Boolean); if (SEED.word && ws.indexOf(SEED.word) < 0) ws.unshift(SEED.word);
    window.__leadTopic = 1; q.value = SEED.goal; o.value = ws.map(function (w) { return String(w).replace(/[,،]/g, ' '); }).join(', '); ok.click(); q.value = ''; o.value = '';
  }
  function askIntent() {
    if (document.getElementById('d5intent')) return; css025();
    if (page === 'tiles') HOLD = true;
    var w = document.createElement('div'); w.className = 'd5sheet'; w.id = 'd5intent';
    w.innerHTML = '<div class="d5box" dir="' + (EN ? 'ltr' : 'rtl') + '"><h3>' + (EN ? 'What do you want right now?' : 'מה בא לך עכשיו?') + '</h3><p>' + (EN ? 'One tap. It helps DaSE understand where you are heading.' : 'נגיעה אחת. זה עוזר לדאסי להבין לאן אתה הולך.') + '</p>' +
      '<div class="d5chips">' + INTENTS.map(function (x) { return '<button type="button" data-in="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="d5row"><button type="button" class="d5btn d5talk" data-talk="1">💬 ' + (EN ? 'Talk to DaSE' : 'דבר עם דאסי') + '</button><button type="button" class="d5skip" data-skip="1">' + (EN ? 'Skip' : 'דלג') + '</button></div></div>';
    if (window.Lead) w.querySelector('.d5box').insertBefore(window.Lead.slider(), w.querySelector('.d5box > .d5row'));
    w.onclick = function (e) {
      if (e.target.closest('.ldf')) return;
      var b = e.target.closest('[data-in],[data-skip],[data-talk]'); if (!b && e.target !== w) return;
      var k = b && b.getAttribute('data-in'), lbl = b ? b.textContent : '';
      if (b && b.hasAttribute('data-talk')) { INTENT = INTENT || 'talk'; close(); talk(''); return; }
      setIntent(k || 'skip'); keepRaw('intent', uid(), { game: page, intent: INTENT, label: k ? lbl : null });
      if (k) glow('g', 1, EN ? 'said what you want' : 'אמרת מה בא לך');
      if (page === 'tiles' && k === 'precise') { w.remove(); startWord(); return; }
      close();
      if (k === 'suggest' || k === 'dunno') talk('', lbl);
    };
    function close() { w.remove(); release(true); }
    document.body.appendChild(w);
  }

  // "looking for precision" in tiles needs something to be precise about: the player's own word (0.2.9)
  var HARD = /להתאבד|התאבדות|(^|\s)למות(\s|$)|לא לחיות|לא רוצה לחיות|לסיים את החיים|לפגוע בעצמי|להרוג את עצמי|suicid|kill myself|want to die|hurt myself/i;
  function startWord() {
    var old = document.getElementById('d5word'); if (old) old.remove(); css025(); if (window.TILES && !(window.TILES.state() || {}).commits) HOLD = true;
    var seen = {}, sug = []; rd('dase_journeys', []).slice(-12).reverse().forEach(function (j) { if (!j || j.game === 'values') return; var p = (j.steps || []).map(function (s) { return s.pick; }).filter(Boolean).pop(); if (p && !seen[p] && sug.length < 3) { seen[p] = 1; sug.push(p); } });
    var w = document.createElement('div'); w.className = 'd5sheet'; w.id = 'd5word';
    w.innerHTML = '<div class="d5box" dir="' + (EN ? 'ltr' : 'rtl') + '"><h3>' + (EN ? 'What would you like to get precise?' : 'מה בא לך לדייק?') + '</h3><p>' + (EN ? 'A word or a short sentence. DaSE brings words around it, and you get closer each time. The word is sent to DaSE.' : 'מילה או משפט קצר. דאסי מביאה מילים סביב זה, ובכל בחירה מתקרבים. המילה נשלחת לדאסי.') + '</p>' +
      '<div class="d5in"><input type="text" maxlength="60" aria-label="' + (EN ? 'Your word' : 'המילה שלך') + '" placeholder="' + (EN ? 'For example: restless' : 'למשל: חוסר מנוחה') + '"><button type="button" class="d5btn" data-go="1">' + (EN ? 'Start' : 'מתחילים') + '</button></div>' +
      (sug.length ? '<p style="margin:14px 0 6px">' + (EN ? 'Or continue from where you stopped' : 'או להמשיך ממקום שעצרת בו') + '</p><div class="d5chips">' + sug.map(function (x) { return '<button type="button" data-word="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' : '') +
      '<p class="d5care" role="status" style="margin:12px 0 0;color:var(--d2)"></p><div class="d5row"><span></span><button type="button" class="d5skip" data-skip="1">' + (EN ? 'Without a word' : 'בלי מילה') + '</button></div></div>';
    var inp = w.querySelector('input');
    function go(t) { t = String(t || '').trim(); if (!t) { inp.focus(); return; }
      if (HARD.test(t)) { w.querySelector('.d5care').textContent = EN ? 'This does not sound like something for a game, and you should not be alone with it. In Israel ERAN answers at 1201 at any hour. In immediate danger call 101.' : 'זה לא נשמע כמו משהו למשחק, ולא כדאי להישאר עם זה לבד. בער"ן עונים בכל שעה, בטלפון 1201. בסכנה מיידית: 101.'; return; }
      w.remove(); HOLD = false; LASTB = 0; CUR = null; HELD.splice(0).forEach(function (id) { try { window.__daseAiReply && window.__daseAiReply(id, null); } catch (_) {} });
      window.DASE_SEED = { word: t, precise: true }; document.getElementById('app').style.background = 'var(--tb)'; window.TILES.newGame(); }
    w.onclick = function (e) { var b = e.target.closest('[data-go],[data-word],[data-skip]') || (e.target === w ? w.querySelector('[data-skip]') : null); if (!b) return; if (b.hasAttribute('data-word')) go(b.getAttribute('data-word')); else if (b.hasAttribute('data-go')) go(inp.value); else { w.remove(); HOLD = false; var S = window.TILES.state(); if (S.ended || S.commits) window.TILES.newGame(); else release(true); } };
    inp.onkeydown = function (e) { if (e.key === 'Enter') go(inp.value); };
    document.body.appendChild(w); setTimeout(function () { try { inp.focus(); } catch (_) {} }, 60);
  }

  // ---- 2. talk to DaSE ----
  var TALK = [];
  function talk(first, intentLabel) {
    css025(); var old = document.getElementById('d5talk'); if (old) old.remove();
    var w = document.createElement('div'); w.className = 'd5sheet'; w.id = 'd5talk';
    w.innerHTML = '<div class="d5box" dir="' + (EN ? 'ltr' : 'rtl') + '"><div class="d5row" style="margin:0"><h3>💬 ' + (EN ? 'DaSE' : 'דאסי') + '</h3><button type="button" class="d5skip" data-x="1">' + (EN ? 'Close' : 'סגור') + '</button></div>' +
      '<p>' + (EN ? 'What you write here is sent to DaSE (an AI) and not kept there.' : 'מה שתכתוב כאן נשלח לדאסי (בינה) ולא נשמר שם.') + '</p><div class="d5msgs"></div>' +
      '<div class="d5in"><input type="text" maxlength="600" placeholder="' + (EN ? 'Ask, or say what you are looking for…' : 'לשאול, או לספר מה אתה מחפש…') + '"><button type="button" class="d5btn" data-send="1">' + (EN ? 'Send' : 'שלח') + '</button></div></div>';
    if (priv()) { w.innerHTML = ''; return; }
    var box = w.querySelector('.d5msgs'), inp = w.querySelector('input');
    var paint = function () { box.innerHTML = TALK.map(function (m) { return '<div class="d5m ' + m.who + '">' + esc(m.t) + '</div>'; }).join('');
      var last = TALK[TALK.length - 1]; if (window.Lead && last && last.cards && last.cards.length) { var c = document.createElement('div'); box.appendChild(c); window.Lead.cards(c, last.cards, 'talk'); }
      box.scrollTop = 1e6; };
    var send = function (text) {
      if (!CFG.ai) { TALK.push({ who: 'ds', t: EN ? 'No connection to DaSE right now.' : 'אין חיבור לדאסי כרגע.' }); paint(); return; }
      if (text) TALK.push({ who: 'me', t: text }); paint(); busy(1); var t0 = Date.now(), st = null;
      var ctx = '', say = TALK.slice(-7, text ? -1 : undefined).map(function (m) { return (m.who === 'me' ? 'הוא: ' : 'דאסי: ') + m.t.slice(0, 180); }).join(' | '); try { var S = window.TILES && window.TILES.state && window.TILES.state(); if (S && S.picked && S.picked.length) ctx = (EN ? 'picked so far: ' : 'בחר עד עכשיו: ') + S.picked.slice(-6).join(', '); } catch (_) {}
      fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phase: 'talk', game: page, intent: intentLabel || INTENT || '', text: text || '', context: (ctx + (say ? ' | השיחה עד עכשיו: ' + say : '')).slice(0, 1500) }) })
        .then(function (r) { st = r.status; return r.ok ? r.json() : null; })
        .then(function (j) { used('talk', j, t0, st); TALK.push({ who: 'ds', t: j && j.text ? j.text : (EN ? 'DaSE could not answer now. Try again in a moment.' : 'דאסי לא הצליחה לענות עכשיו. אפשר לנסות שוב בעוד רגע.'), cards: j && window.Lead ? window.Lead.clean(j.cards) : [] }); keepRaw('talk', uid(), owner() && !priv() ? { game: page, intent: INTENT, chars: (text || '').length, me: text || '', dase: (j && j.text) || null } : { game: page, intent: INTENT, chars: (text || '').length }); })
        .catch(function () { used('talk', null, t0, st); TALK.push({ who: 'ds', t: EN ? 'No connection right now.' : 'אין חיבור כרגע.' }); })
        .then(function () { busy(-1); paint(); });
    };
    w.onclick = function (e) { if (e.target === w || e.target.closest('[data-x]')) { w.remove(); return; } if (e.target.closest('[data-send]') && inp.value.trim()) { var v = inp.value.trim(); inp.value = ''; send(v); } };
    inp.onkeydown = function (e) { if (e.key === 'Enter' && inp.value.trim()) { var v = inp.value.trim(); inp.value = ''; send(v); } };
    document.body.appendChild(w); paint();
    if (first !== null && (first || intentLabel) && !TALK.length) send(first);
    else if (!TALK.length && first === '') { TALK.push({ who: 'ds', t: EN ? 'Hi. What would you like to look at?' : 'היי. מה בא לך לבדוק?' }); paint(); }
    setTimeout(function () { try { inp.focus(); } catch (_) {} }, 50);
  }
  function fab() {
    if (document.getElementById('d5fab')) return; css025();
    var b = document.createElement('button'); b.id = 'd5fab'; b.type = 'button'; b.textContent = window.Shell ? '💬' : '💬 ' + (EN ? 'DaSE' : 'דאסי'); b.setAttribute('aria-label', EN ? 'Talk with DaSE' : 'לדבר עם דאסי');
    b.onclick = function () { if (priv()) { toast(EN ? 'This area is only yours. DaSE is not here.' : 'האזור הזה רק שלך. דאסי לא נמצאת כאן.', 2400); return; } talk(TALK.length ? null : ''); }; if (window.Shell) window.Shell.end(b); else document.body.appendChild(b);
  }

  // ---- 3. tiles: DaSE guesses before you pick (sealed by default) ----
  var GMODE = rd('dase_guess_mode', 'sealed') === 'open' ? 'open' : 'sealed', CUR = null, LASTB = 0;
  function userColor() { try { var m = JSON.stringify(rd('dase_ring_v2', {})).match(/#[0-9a-fA-F]{6}/); return m ? m[0] : '#c9a7ff'; } catch (_) { return '#c9a7ff'; } }
  function history() {
    var cnt = {}, va = [];
    rd('dase_games_raw', []).forEach(function (x) { if (x.kind !== 'surface' || !x.data) return; (x.data.items || []).forEach(function (i) { if (i.outcome && /chos|stay|pick|commit|select|kept|\d/i.test(String(i.outcome))) { cnt[i.label] = (cnt[i.label] || 0) + 1; if (typeof i.v === 'number' && typeof i.a === 'number') va.push([i.v, i.a]); } }); });
    var m = va.length ? [va.reduce(function (a, c) { return a + c[0]; }, 0) / va.length, va.reduce(function (a, c) { return a + c[1]; }, 0) / va.length] : null;
    return { cnt: cnt, mean: m };
  }
  function guessOf(S) {
    var h = history(), ref = S.lastPick && typeof S.lastPick.v === 'number' ? [S.lastPick.v, S.lastPick.a] : h.mean, best = null, bs = -1e9;
    S.cur.forEach(function (it, i) { var sc = (h.cnt[it.label] || 0) * 0.6; if (ref && typeof it.v === 'number') sc -= Math.hypot(it.v - ref[0], it.a - ref[1]); sc += Math.random() * 0.05; if (sc > bs) { bs = sc; best = i; } });
    return best;
  }
  function settle(S) {
    if (!CUR || !S) return; var last = S.path && S.path[S.path.length - 1];
    if (!last || last.board !== CUR.board) return;
    var hit = last.label === CUR.label; GUESS.n++; if (hit) GUESS.hit++; GUESS.mode = GMODE;
    try { S.events.push({ event: 'dase_guess', board: CUR.board, guess: CUR.label, pick: last.label, hit: hit, mode: GMODE, how: 'local', t: Date.now() }); } catch (_) {}
    toast((EN ? 'DaSE guessed: ' : 'דאסי ניחשה: ') + CUR.label + (hit ? ' ✓' : (EN ? ' · not this time' : ' · לא הפעם')), 2000);
    CUR = null;
  }
  function onBoard() {
    if (!window.TILES) return; var S; try { S = window.TILES.state(); } catch (_) { return; }
    if (!S || S.board === LASTB || !S.cur || !S.cur.length) return;
    settle(S); LASTB = S.board; if (!guessing()) return; if (window.TILES.mode && window.TILES.mode() !== 'tiles') return;
    var gi = guessOf(S); if (gi == null) return; CUR = { board: S.board, label: S.cur[gi].label };
    setTimeout(function () { trail(gi); }, 60);
  }
  // DaSE guesses when you look for something precise or just play; not in a brainstorm or a journey of associations, and not when she stays close
  function guessing() { return INTENT !== 'brain' && INTENT !== 'assoc'; }
  function mix() { // how many of the 12 words are near / opposite (the rest come from the side)
    var m = { precise: [7, 2], brain: [2, 4], assoc: [4, 2] }[INTENT] || [4, 4], f = window.Lead ? window.Lead.free() : 1;
    return f === 0 ? [Math.min(8, m[0] + 1), Math.max(1, m[1] - 1)] : f === 2 ? [Math.max(1, m[0] - 1), Math.min(5, m[1] + 1)] : m;
  }
  function trail(gi) {
    var grid = document.getElementById('grid'), stage = document.getElementById('stage') || (grid && grid.parentNode); if (!grid || !stage) return;
    var tiles = [].slice.call(grid.querySelectorAll('.tile')); if (!tiles.length) return;
    var col = userColor(), sr = stage.getBoundingClientRect();
    tiles.forEach(function (t) { t.style.boxShadow = ''; });
    if (GMODE === 'open' && tiles[gi]) { tiles[gi].style.boxShadow = '0 0 0 2px ' + col + ', 0 0 22px ' + col; return; }
    // sealed: a path that wanders through several tiles, then fades. It does not show which one.
    var order = tiles.map(function (_, i) { return i; }).sort(function () { return Math.random() - .5; }).slice(0, Math.min(5, tiles.length));
    // soft light that drifts between the tiles and fades: no line
    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';
    var old = document.getElementById('d5trail'); if (old) old.remove();
    var box = document.createElement('div'); box.id = 'd5trail'; stage.appendChild(box);
    order.forEach(function (i, k) {
      var r = tiles[i].getBoundingClientRect(), z = Math.max(r.width, r.height) * 1.5, o = document.createElement('div');
      o.style.cssText = 'position:absolute;border-radius:50%;opacity:0;filter:blur(14px);width:' + z + 'px;height:' + z + 'px;left:' + (r.left - sr.left + r.width / 2 - z / 2) + 'px;top:' + (r.top - sr.top + r.height / 2 - z / 2) + 'px;background:radial-gradient(circle,' + col + ' 0%,transparent 65%)';
      box.appendChild(o);
      try { o.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: .42, transform: 'scale(1)', offset: .45 }, { opacity: 0, transform: 'scale(1.15)' }], { duration: 1500, delay: k * 330, easing: 'ease-in-out', fill: 'both' }); } catch (_) {}
    });
    setTimeout(function () { box.remove(); }, 1600 + order.length * 330);
  }
  function guessChip() {
    var g0 = document.getElementById('d5gm'); if (page !== 'tiles') return; if (g0) { g0.style.display = guessing() ? '' : 'none'; return; } css025();
    var b = document.createElement('button'); b.id = 'd5gm'; b.type = 'button';
    var lab = function () { b.textContent = (EN ? 'DaSE\'s guess: ' : 'הניחוש של דאסי: ') + (GMODE === 'open' ? (EN ? 'shown' : 'גלוי') : (EN ? 'sealed' : 'חתום')); };
    b.onclick = function () { GMODE = GMODE === 'open' ? 'sealed' : 'open'; wr('dase_guess_mode', GMODE); lab(); toast(GMODE === 'open' ? (EN ? 'Shown: DaSE\'s guess lights up before you pick.' : 'גלוי: הניחוש של דאסי מואר לפני שאתה בוחר.') : (EN ? 'Sealed: you see the guess only after you pick.' : 'חתום: את הניחוש רואים רק אחרי שבוחרים.'), 2600); };
    lab(); document.body.appendChild(b);
  }
  function watchTiles() {
    var grid = document.getElementById('grid'); if (!grid) return;
    new MutationObserver(function () { onBoard(); }).observe(grid, { childList: true });
    var end = document.getElementById('end');
    if (end) new MutationObserver(function () { if (end.style.display === 'flex') { try { settle(window.TILES.state()); } catch (_) {} } }).observe(end, { attributes: true, attributeFilter: ['style'] });
    onBoard();
  }

  function start025() {
    css025(); fab();
    if (page === 'tiles') { guessChip(); watchTiles(); }
    if (page === 'bubbles' || page === 'tiles') { var pb = document.createElement('style'); pb.textContent = '.sheet{padding-bottom:calc(118px + env(safe-area-inset-bottom))!important}'; document.head.appendChild(pb); } // buttons stay clear of the chips
    if (SEED) openSeed(); else if (location.hash !== '#fantasy') askIntent();
    door026();
  }
  // the door's opening line says which game this was
  function door026() {
    if (!window.DOOR || page !== 'tiles') return; var h = DOOR.header;
    DOOR.header = function () { return h.apply(null, arguments).replace('(משחק בועות לגילוי עצמי)', '(משחק אריחים: שש בחירות מהירות בין מילים של תחושה)').replace('(a self-discovery bubble game)', '(a tiles game: six fast picks between feeling words)'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start025); else start025();
  window.__dase025 = { talk: talk, intent: function () { return INTENT; }, guess: function () { return GUESS; }, mix: mix, again: function () { if (page !== 'tiles' || INTENT !== 'precise') return false; startWord(); return true; } };
})();
