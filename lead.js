/* DaSE|e — "דאסי מובילה": one small helper for every page.
   - direction cards: a world, a first word and a goal. From DaSE (phase "lead"), or built here when she cannot answer.
   - "how much freedom for DaSE": 0 stays close to you, 1 together, 2 surprises you.
   - the chosen card becomes a seed (dase_seed) that the next world opens with. A seed is used once, within 10 minutes.
   Rule: choices from "what is not for sale" and from the private 18+ area never leave the device. */
(function () {
  'use strict';
  if (window.Lead) return;
  var CFG = window.DASE_CFG || {};
  var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, ''), INGAME = /\/games\//.test(location.pathname);
  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  var del = function (k) { try { localStorage.removeItem(k); } catch (_) {} };
  var en = function () { return /^en/.test(document.documentElement.lang || ''); };
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var WORLDS = { bubbles: ['בועות', 'Bubbles'], tiles: ['אריחים', 'Tiles'], values: ['מה לא למכירה', 'Not for sale'], journey: ['מסע', 'Journey'], water: ['המים', 'The water'] };
  var FREE = [['צמודה אליי', 'close to me'], ['ביחד', 'together'], ['תפתיע אותי', 'surprise me']];
  var T = function (he, e) { return en() ? e : he; };
  function free(v) { if (v != null) wr('dase_free', Math.max(0, Math.min(2, Math.round(+v) || 0))); var f = rd('dase_free', 1); return f === 0 || f === 2 ? f : 1; }

  function css() {
    if (document.getElementById('leadCss')) return;
    var s = document.createElement('style'); s.id = 'leadCss';
    s.textContent = '.ld{margin:12px 0;text-align:start;font:14px/1.5 Heebo,Assistant,system-ui,sans-serif}.ld h4{margin:0 0 8px;font-size:15px;font-weight:500}' +
      '.ldc{display:flex;flex-direction:column;gap:8px}.ldc button{display:block;width:100%;text-align:start;color:inherit;font:inherit;background:rgba(128,128,128,.09);border:1px solid rgba(128,128,128,.32);border-radius:14px;padding:10px 13px;cursor:pointer;opacity:0;animation:ldIn .5s forwards}' +
      '.ldc button:hover{border-color:#6fb6d8}.ldc b{font-weight:500;font-size:16px}.ldc i{font-style:normal;font-size:12px;opacity:.65;margin-inline-start:8px}.ldc small{display:block;font-size:13px;opacity:.8}' +
      '.ldw{opacity:.65;padding:6px 0;animation:ldB 1.8s ease-in-out infinite}.ldf{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:13px}.ldf input{flex:1;max-width:150px;accent-color:#6fb6d8}.ldf span{opacity:.8}' +
      '.ldy{opacity:.6!important}.ldq{border-bottom:1px solid rgba(128,128,128,.3);margin:0 0 12px;padding:0 0 12px;font-size:15px}.ldb{display:flex;gap:8px;margin-top:8px}.ldb button{color:inherit;font:inherit;background:none;border:1px solid rgba(128,128,128,.4);border-radius:18px;min-height:40px;padding:4px 16px;cursor:pointer}' +
      '@keyframes ldIn{from{transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes ldB{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.ldc button{opacity:1!important}}';
    document.head.appendChild(s);
  }

  // ---------- the seed ----------
  function take(world) { var s = rd('dase_seed', null); if (!s || s.world !== world) return null; del('dase_seed'); return Date.now() - (s.t || 0) < 6e5 ? s : null; }
  function go(c, from) {
    var s = { t: Date.now(), world: c.world, word: c.word || '', goal: c.goal || '', words: c.words || [], intent: c.intent || 'want', from: from || '' };
    log({ ev: 'lead_go', w: s.world, from: s.from, src: c.src || 'ai' });
    if (s.world === 'water') { location.href = (INGAME ? '../' : '') + 'meet.html?again=1'; return; }
    if (s.world === 'journey' && !INGAME && window.__dase && window.__dase.start) { window.__dase.start(s.word || T('מה בא לי', 'what I feel like')); return; }
    wr('dase_seed', s);
    if (INGAME && s.world === page) { location.replace(location.pathname); return; }
    location.href = s.world === 'journey' ? '../' : (INGAME ? '' : 'games/') + s.world + '.html';
  }

  // ---------- where to? ----------
  function log(e) { e.t = Date.now(); var a = rd('dase_log_x', []); a.push(e); wr('dase_log_x', a.slice(-300)); }
  function recent() {
    return rd('dase_journeys', []).filter(function (j) { return j && j.game !== 'values'; }).slice(-5)
      .map(function (j) { return { world: j.game || 'journey', start: String(j.start || '').slice(0, 40), picks: (j.steps || []).map(function (s) { return s.pick; }).filter(Boolean).slice(-6) }; });
  }
  function local(ctx) {
    var r = recent(), p = (ctx.picks || []).filter(Boolean), last = p[p.length - 1], out = [];
    if (!last && r.length) { var q = r[r.length - 1].picks; last = q[q.length - 1]; }
    if (last) {
      out.push({ world: ctx.world === 'bubbles' ? 'tiles' : 'bubbles', word: last, goal: T('לדייק מה יש בתוך "' + last + '"', 'Find what is inside "' + last + '"'), intent: 'precise', words: p.slice(-6).map(function (x) { return { t: x }; }) });
      out.push({ world: 'journey', word: last, goal: T('לראות לאן זה מוביל', 'See where it leads'), intent: 'assoc' });
    } else {
      out.push({ world: 'tiles', word: '', goal: T('איפה אני עכשיו', 'Where I am now'), intent: 'want' });
      out.push({ world: 'journey', word: T('מה בא לי', 'what I feel like'), goal: T('להתחיל ממילה אחת', 'Start from one word'), intent: 'want' });
    }
    out.push({ world: 'water', word: '', goal: T('רגע בלי מילים', 'A moment without words'), intent: 'want' });
    return out.map(function (c) { c.src = 'local'; return c; });
  }
  function clean(a) {
    return (Array.isArray(a) ? a : []).filter(function (c) { return c && WORLDS[c.world]; }).slice(0, 3).map(function (c) {
      return { world: c.world, word: String(c.word || '').slice(0, 40), goal: String(c.goal || '').slice(0, 90), intent: c.intent || 'want', src: 'ai',
        why: String(c.why || '').slice(0, 70), words: (Array.isArray(c.words) ? c.words : []).filter(function (w) { return w && w.t; }).slice(0, 8) }; });
  }
  // what the user confirmed. Words from the games always may go (the games already do); the mirror only if NBZ allows it, and then it is written there
  function learned(done) {
    if (!window.Know) { done(null); return; }
    var fired = 0, fin = function (k) { if (fired) return; fired = 1; clearTimeout(t); done(k && (k.words.length || k.me.length) ? k : null); }, t = setTimeout(function () { fin(null); }, 1200);
    var n = rd('dase_nbz_v1', null), ok = !!(n && n.perm && n.perm.mirror);
    window.Know.refresh().then(function () { return window.Know.forLead(ok); }).then(function (k) {
      if (!fired && k.me.length) { var d = new Date().toDateString(), l = n.log || []; if (!l.some(function (x) { return x.how === 'lead' && new Date(x.ts || 0).toDateString() === d; })) {
        l.unshift({ at: new Date().toLocaleString('he-IL'), ts: Date.now(), purpose: 'דאסי מציעה לאן ללכת', how: 'lead', chars: k.me.join(' ').length, inc: ['mirror'], exc: [], masked: 0 }); n.log = l.slice(0, 300); if (window.DS && DS.set) DS.set('dase_nbz_v1', JSON.stringify(n)); else wr('dase_nbz_v1', n); } }
      fin(k); }).catch(function () { fin(null); });
  }
  // one question, straight to the user: a word that keeps coming back. Once a day at most, only at the end of a world, and never twice about the same word
  function askBack(box) {
    if (!window.Know) return; var day = new Date().toDateString(); if (rd('dase_know_asked', '') === day) return;
    window.Know.refresh().then(window.Know.askWord).then(function (c) {
      if (!c || !box.isConnected || rd('dase_know_asked', '') === day) return; wr('dase_know_asked', day); log({ ev: 'know_ask', n: c.plus });
      var q = document.createElement('div'); q.className = 'ldq'; q.innerHTML = '<div>' + T('שמתי לב שהמילה "' + esc(c.name) + '" חזרה אצלך ב־' + c.plus + ' משחקים. היא חשובה לך?', 'The word "' + esc(c.name) + '" came back in ' + c.plus + ' of your games. Does it matter to you?') + '</div><div class="ldb"><button type="button" data-k="yes">' + T('כן', 'Yes') + '</button><button type="button" data-k="no">' + T('לא', 'No') + '</button><button type="button" data-k="later">' + T('לא עכשיו', 'Not now') + '</button></div>';
      q.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k'); log({ ev: 'know_say', a: k });
        if (k === 'later') { q.remove(); return; }
        window.Know.say(c.id, k).then(function () { q.innerHTML = '<div>' + (k === 'yes' ? T('תודה. אקח אותה איתי הלאה.', 'Thank you. I will carry it on.') : T('בסדר. לא אביא אותה יותר.', 'All right. I will not bring it back.')) + '</div>'; }, function () { q.innerHTML = '<div>' + T('זה לא נשמר. ננסה בפעם אחרת.', 'It was not saved. Another time.') + '</div>'; }); };
      box.insertBefore(q, box.firstChild); }).catch(function () {});
  }
  function ask(ctx, done) {
    if (!CFG.ai || ctx.noAi) { done(local(ctx)); return; }
    var c = new AbortController(), t0 = Date.now(), st = null, over = 0, t = setTimeout(function () { c.abort(); }, 9000);
    var end = function (j) { if (over) return; over = 1; clearTimeout(t); var u = (j && j.u) || {}, cards = clean(j && j.cards);
      log({ ev: 'ai', ph: 'lead', ok: cards.length || (j && j.care) ? 1 : 0, ms: Date.now() - t0, st: st, k: 'lead', ln: u.line || null, tin: u.in == null ? null : u.in, tout: u.out == null ? null : u.out, usd: u.usd == null ? null : u.usd, cut: u.cut == null ? null : u.cut });
      done(cards.length ? cards : local(ctx), !!(j && j.care)); };
    learned(function (know) { if (over) return; fetch(CFG.ai + '/journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
      body: JSON.stringify({ phase: 'lead', at: ctx.at, game: ctx.world || 'home', picks: (ctx.picks || []).slice(-10), intent: ctx.intent || '', free: free(), recent: recent(), known: know, lang: en() ? 'en' : 'he' }) })
      .then(function (r) { st = r.status; return r.ok ? r.json() : null; }).then(end).catch(function () { end(null); }); });
  }
  function cards(el, list, from) {
    css(); el.className = 'ldc'; el.innerHTML = list.map(function (c, i) {
      return '<button type="button" data-l="' + i + '" style="animation-delay:' + i * .12 + 's"><b>' + esc(c.word || WORLDS[c.world][en() ? 1 : 0]) + '</b>' + (c.word ? '<i>' + esc(WORLDS[c.world][en() ? 1 : 0]) + '</i>' : '') + '<small>' + esc(c.goal) + '</small>' + (c.why ? '<small class="ldy">' + esc(c.why) + '</small>' : '') + '</button>'; }).join('');
    el.onclick = function (e) { var b = e.target.closest('[data-l]'); if (b) go(list[+b.getAttribute('data-l')], from); };
  }
  function slider(onChange) {
    css(); var d = document.createElement('label'); d.className = 'ldf';
    var lab = function () { return FREE[free()][en() ? 1 : 0]; };
    d.innerHTML = '<span>' + T('כמה חופש לדאסי', 'How free is DaSE') + '</span><input type="range" min="0" max="2" step="1" value="' + free() + '"><span>' + lab() + '</span>';
    var i = d.querySelector('input'); i.oninput = function () { free(i.value); d.lastChild.textContent = lab(); clearTimeout(d._t); if (onChange) d._t = setTimeout(onChange, 700); };
    return d;
  }
  // a whole block: title, cards, slider. ctx = {at:'start'|'end', world, picks, intent, noAi}
  var CACHE = null;
  function block(ctx) {
    css(); var w = document.createElement('div'); w.className = 'ld'; w.id = 'leadBlock'; w.dir = en() ? 'ltr' : 'rtl';
    w.innerHTML = '<h4>' + (ctx.at === 'end' ? T('מה הלאה?', 'What next?') : T('דאסי מציעה', 'DaSE suggests')) + '</h4>';
    var c = document.createElement('div'), run = 0; w.appendChild(c);
    var draw = function () {
      var me = ++run, key = ctx.at + '|' + free() + '|' + rd('dase_journeys', []).length;
      if (ctx.at === 'start' && CACHE && CACHE.key === key && Date.now() - CACHE.t < 18e5) { cards(c, CACHE.list, ctx.at); return; }
      c.className = 'ldw'; c.textContent = T('דאסי חושבת לאן…', 'DaSE is thinking where to…');
      ask(ctx, function (list, care) {
        if (me !== run) return;
        if (care) { c.className = ''; c.textContent = T('נשמע שקשה עכשיו. לא חייבים להיות עם זה לבד: ער״ן, 1201, בכל שעה.', 'It sounds hard right now. You do not have to be alone with it: talk to someone you trust, or a local crisis line.'); return; }
        if (ctx.at === 'start' && list[0] && list[0].src === 'ai') CACHE = { key: key, t: Date.now(), list: list };
        cards(c, list, ctx.at); });
    };
    if (!ctx.noAi) w.appendChild(slider(draw));
    draw(); if (ctx.at === 'end' && !ctx.noAi) setTimeout(function () { (window.Acts ? window.Acts.at('end') : Promise.resolve(false)).then(function (shown) { if (!shown) askBack(w); }, function () { askBack(w); }); }, 5000); // first let them see where they arrived
    return w;
  }
  window.Lead = { take: take, go: go, block: block, cards: cards, clean: clean, slider: slider, free: free, local: local };
})();
