/* DaSEe web — stands in for the Android app's bridge (window.DaseAndroid), so the same game pages
   that run inside DaSE|e on Android run here in any browser, unchanged.
   - AI requests go to our small middleman (api.dasee.me, phase "game"). The player's own typed words are
     already masked by the pages before any request.
   - Full game records stay in this browser (dase_games_raw).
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

  // full records, kept on this device only (bounded, oldest finished ones go first)
  function keepRaw(kind, id, obj) {
    var a = rd('dase_games_raw', []), i = -1;
    for (var k = 0; k < a.length; k++) if (a[k].id === id && a[k].kind === kind) { i = k; break; }
    var e = { id: id, kind: kind, game: page, t: Date.now(), data: obj };
    if (i >= 0) a[i] = e; else a.push(e);
    while (a.length > 80) a.shift();
    while (!wr('dase_games_raw', a) && a.length > 5) a.splice(0, 5);
  }
  // one short line per game in the journeys list (this is what reaches Drive)
  function summary(s) {
    var a = rd('dase_journeys', []), i = -1;
    for (var k = 0; k < a.length; k++) if (a[k].id === s.id) { i = k; break; }
    if (i >= 0) a[i] = Object.assign(a[i], s); else a.push(s);
    wr('dase_journeys', a.slice(-200));
  }
  var lab = function (x) { return typeof x === 'string' ? x : (x && (x.label || x.l || x.t)) || null; };
  var picks = function (arr) { return (arr || []).map(lab).filter(Boolean).slice(0, 30).map(function (p) { return { pick: p }; }); };

  var AIQ = {};
  window.DaseAndroid = {
    appBuild: function () { return 'web-' + (CFG.version || ''); },
    edition: function () { return owner() ? 'owner' : 'user'; },
    aiRequest: function (id, prompt) {
      if (!CFG.ai) { setTimeout(function () { window.__daseAiReply && window.__daseAiReply(id, null); }, 0); return; }
      var c = new AbortController(); AIQ[id] = c; busy(1); var t = setTimeout(function () { c.abort(); }, 44000);
      fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
        body: JSON.stringify({ phase: 'game', game: page, prompt: String(prompt).slice(0, 12000) }) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { var txt = j && j.text ? j.text : null; if (txt) { var m = txt.match(/\{[\s\S]*\}/); txt = m ? m[0] : txt; } window.__daseAiReply && window.__daseAiReply(id, txt); })
        .catch(function () { window.__daseAiReply && window.__daseAiReply(id, null); })
        .then(function () { clearTimeout(t); delete AIQ[id]; busy(-1); });
    },
    // bubbles
    saveSession: function (json) {
      try {
        var o = JSON.parse(json), d = o.data || {}, id = 'g_' + (o.sid || uid());
        keepRaw('bubbles_session', id, o);
        if (!o.private) summary({ id: id, ts: Date.now(), at: new Date().toString(), kind: 'game', game: 'bubbles', start: GAME + (d.pack ? ' · ' + d.pack : ''),
          steps: picks(d.final), meta: { rounds: (d.rounds || []).length, precision: d.precision == null ? null : d.precision, ai: !!d.ai, unclear: (d.unclear || []).length } });
        return 'ok';
      } catch (_) { return 'error:parse'; }
    },
    saveBubbleBatch: function (json) { try { var o = JSON.parse(json); var s = o.session || {}; if (s.privacy_scope === 'local_only') return 'ok'; keepRaw('bubbles_v12', s.session_id || uid(), o); return 'ok'; } catch (_) { return 'error:parse'; } },
    // tiles
    saveSurfaceSession: function (local, pc) {
      try {
        var r = JSON.parse(local), s = r.session || {}, id = 'g_' + (s.session_id || uid());
        keepRaw('surface', id, r);
        var chosen = (r.items || []).filter(function (i) { return /chos|pick|commit|select|kept/i.test(String(i.outcome || '')); });
        summary({ id: id, ts: Date.now(), at: new Date().toString(), kind: 'game', game: 'tiles', start: GAME, steps: picks(chosen),
          meta: { status: s.status || null, commits: s.commits == null ? null : s.commits, modes: s.modes_used || [], ai: !!s.ai_used } });
        var n = (+rd('dase_tiles_done', 0) || 0) + (s.status === 'completed' ? 1 : 0); wr('dase_tiles_done', n);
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
          meta: { items: (x.items || []).length } });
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

  // ---------- continuity: words that come back ----------
  var PENDING_PASTE = null, ASKING = 0;
  function hsh(t) { var h = 5381; t = String(t); for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function nextWords(n) {
    var used = rd('dase_words_used', {}), out = [], seen = {};
    var add = function (label, src) { if (!label || seen[label] || out.length >= n) return; var id = 'w' + hsh(src + '|' + label); if (used[id]) return; seen[label] = 1; out.push({ id: id, label: String(label).slice(0, 40), ai_name: src }); };
    // 1. words that DaSE or your own AI suggested after an earlier game
    rd('dase_games_raw', []).filter(function (x) { return x.kind === 'door_reply'; }).slice(-4).reverse()
      .forEach(function (x) { ((x.data && x.data.words) || []).forEach(function (w) { add(typeof w === 'string' ? w : w.label, (x.data && x.data.ai_name) || 'דאסי'); }); });
    // 2. one word you chose some days ago and have not met since: the surprise
    var j = rd('dase_journeys', []), now = Date.now(), recent = {}, old = [];
    j.forEach(function (x) { var age = now - (x.ts || 0); (x.steps || []).forEach(function (s) { if (!s.pick) return; if (age < 2 * 864e5) recent[s.pick] = 1; else if (age < 30 * 864e5) old.push(s.pick); }); });
    old = old.filter(function (w) { return !recent[w]; });
    if (old.length && out.length >= n) out.pop();
    if (old.length) add(old[Math.floor(Math.random() * old.length)], 'זיכרון');
    return out;
  }

  // ---------- "שאל את דאסי": the door, automatic ----------
  function askDase(btn) {
    var copy = document.getElementById('copy'), paste = document.getElementById('paste'); if (!copy || !paste || !CFG.ai) return;
    var text = null, orig = navigator.clipboard && navigator.clipboard.writeText;
    try { if (navigator.clipboard) navigator.clipboard.writeText = function (t) { text = String(t); return Promise.resolve(); }; } catch (_) {}
    ASKING = Date.now(); try { copy.click(); } catch (_) {}
    try { if (navigator.clipboard) navigator.clipboard.writeText = orig; } catch (_) {}
    if (!text) { try { var o = document.getElementById('jsonOut'); if (o && o.value) text = o.value; } catch (_) {} }
    if (!text) return;
    btn.disabled = true; busy(1);
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 60000);
    fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal, body: JSON.stringify({ phase: 'door', game: page, prompt: text.slice(0, 12000) }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.text) { PENDING_PASTE = j.text; keepRaw('door_ask', uid(), { game: page, chars: text.length }); paste.click(); } else alert('דאסי לא הצליחה לענות עכשיו. אפשר לנסות שוב, או להעתיק לבינה אחרת.'); })
      .catch(function () { alert('אין חיבור כרגע. אפשר לנסות שוב בעוד רגע.'); })
      .then(function () { clearTimeout(t); busy(-1); btn.disabled = false; });
  }
  function addAsk() {
    var paste = document.getElementById('paste'); if (!paste || document.getElementById('daseAsk') || !CFG.ai) return;
    var b = document.createElement('button'); b.id = 'daseAsk'; b.type = 'button'; b.className = paste.className; b.textContent = '✦ שאל את דאסי';
    b.style.cssText = (paste.getAttribute('style') || '') + ';border-color:rgba(190,160,255,.6)';
    b.onclick = function () { askDase(b); }; paste.parentNode.insertBefore(b, paste);
    var sync = function () { b.style.display = paste.style.display === 'none' ? 'none' : ''; }; sync();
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
      st.textContent = '#daseBusy{position:fixed;left:50%;top:44%;transform:translate(-50%,-50%) scale(.9);z-index:99998;pointer-events:none;opacity:0;transition:opacity .4s,transform .4s;text-align:center;font:15px Heebo,system-ui,sans-serif;color:#e9e2ff}' +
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

  // a way home, on every game page
  function home() {
    if (document.getElementById('daseHome')) return;
    var b = document.createElement('a'); b.id = 'daseHome'; b.href = '../'; b.textContent = '‹ דאסי';
    b.setAttribute('aria-label', 'חזרה לבית');
    b.style.cssText = 'position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99999;font:14px Heebo,system-ui,sans-serif;color:inherit;opacity:.75;text-decoration:none;border:1px solid rgba(128,128,128,.35);border-radius:18px;padding:6px 12px;background:rgba(127,127,127,.12);backdrop-filter:blur(6px)';
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', home); else home();
})();
