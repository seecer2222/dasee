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
      var c = new AbortController(); AIQ[id] = c; var t = setTimeout(function () { c.abort(); }, 44000);
      fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
        body: JSON.stringify({ phase: 'game', game: page, prompt: String(prompt).slice(0, 14000) }) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { var txt = j && j.text ? j.text : null; if (txt) { var m = txt.match(/\{[\s\S]*\}/); txt = m ? m[0] : txt; } window.__daseAiReply && window.__daseAiReply(id, txt); })
        .catch(function () { window.__daseAiReply && window.__daseAiReply(id, null); })
        .then(function () { clearTimeout(t); delete AIQ[id]; });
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
    readClipboard: function () { try { return window.prompt('הדבק כאן את התשובה מהבינה שלך') || ''; } catch (_) { return ''; } },
    saveDoorReply: function (json) { try { keepRaw('door_reply', uid(), JSON.parse(json)); return 'ok'; } catch (_) { return 'error:parse'; } },
    pendingWords: function () { return '[]'; },
    wordResult: function () { return 'ok'; },
    pendingQuestion: function () { return ''; },
    questionShown: function () {},
    answerQuestion: function (rid, a) { keepRaw('door_answer', uid(), { reply_id: rid, answer: String(a).slice(0, 2000) }); return 'ok'; }
  };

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
