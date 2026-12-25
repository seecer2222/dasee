/* DaSE|e — the pipe: small offers from the creator or from DaSE, to everyone. The list is activities.json, the same for all.
   Whether an offer fits is decided here, on the person's own device. Nobody is told who fits.
   At most one window a day, together with the question about a word. "Not now" waits 3 days, "do not offer" is for good. */
(function () {
  'use strict';
  if (window.Acts) return;
  var IN = /\/games\//.test(location.pathname), ROOT = IN ? '../' : '', DAY = 864e5;
  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var log = function (e) { e.t = Date.now(); var a = rd('dase_log_x', []); a.push(e); wr('dase_log_x', a.slice(-300)); };
  var KNOW = { lens: 'איך דברים נכנסים אצלך', shut: 'מה סוגר אותך', belief: 'במה אתה מאמין', words: 'מה המילים שלך', now: 'מה מעסיק אותך' };
  var MISS = { lens: 'איך דברים נכנסים אצלך. דוגמה, תמונה, ניסיון', shut: 'מה סוגר אותך, כדי שאדע להיזהר', belief: 'במה אתה מאמין. מה אצלך מובן מאליו', words: 'אילו מילים הן באמת שלך', now: 'מה מעסיק אותך עכשיו' };
  function gapText(g) { return (g.strong ? 'אני כבר מתחילה להבין ' + KNOW[g.strong] + '. ' : '') + (g.level === 1 ? 'חסר לי להבין ' + MISS[g.area] + '.' : 'הייתי רוצה לדייק ' + KNOW[g.area] + '.') + ' הבינה שאתה מדבר איתה אולי כבר שמה לב לזה. לשאול אותה?'; }
  function worlds() { return rd('dase_journeys', []).filter(function (j) { return j && (j.game || (j.steps || []).length >= 4); }).length; }
  var gapNow = function () { return window.Know ? window.Know.refresh().then(function () { return window.Know.gap(rd('dase_ix_done', {})); }) : Promise.resolve(null); };
  function list() { return fetch(ROOT + 'activities.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return (j && Array.isArray(j.list) ? j.list : []).filter(function (a) { return a && a.id && a.text && a.do; }); }, function () { return []; }); }
  function fits(a, at, g) {
    var w = a.when || {}, m = rd('dase_acts', {})[a.id] || {}, t = Date.now(), asked = !!rd('dase_ix_sent', 0);
    if ((w.at || 'end') !== at || m.never || (m.next && t < m.next) || (m.done && !a.again)) return false;
    if (a.until && t > Date.parse(a.until)) return false;
    if (w.worlds && worlds() < w.worlds) return false;
    if (w.asked != null && w.asked !== asked) return false;
    return !((w.gap || a.do === 'ask') && !g);
  }
  function mark(id, o) { var s = rd('dase_acts', {}); s[id] = Object.assign({}, s[id], o); wr('dase_acts', s); }
  function css() { if (document.getElementById('actCss')) return; var s = document.createElement('style'); s.id = 'actCss';
    s.textContent = '#act{position:fixed;inset-inline:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:100002;max-width:460px;margin-inline:auto;background:var(--d1);color:var(--d2);border:1px solid var(--d3);border-radius:18px;padding:18px 18px 14px;font:16px/1.55 Assistant,Heebo,system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.5);animation:actIn .5s}#act .w{color:var(--d5);font-size:14px;margin-bottom:6px}#act p{margin:0}#act .ag{color:#8fd6a8;font-size:14px;margin-top:8px}#act .ab{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;align-items:center}#act button{font:inherit;color:inherit;background:none;border:1px solid var(--d3);border-radius:22px;min-height:44px;padding:4px 18px;cursor:pointer}#act .y{background:var(--d2);color:var(--d1);border-color:var(--d2)}#act .n{border:0;padding:4px 8px;color:var(--d5);font-size:14px}@keyframes actIn{from{transform:translateY(14px);opacity:0}}@media (prefers-reduced-motion:reduce){#act{animation:none}}'; document.head.appendChild(s); }
  function run(a) { if (a.do === 'ask') { if (IN) { location.href = '../#ask'; return; } if (window.DMap) window.DMap.ask(); return; } if (/^(bubbles|tiles|values)$/.test(a.do)) { location.href = ROOT + 'games/' + a.do + '.html'; return; } if (a.do === 'water') location.href = ROOT + 'meet.html?again=1'; }
  function show(a, text, test) {
    css(); var old = document.getElementById('act'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'act'; d.dir = 'rtl'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'הצעה');
    d.innerHTML = '<div class="w">' + (a.from === 'yuval' ? 'הודעה מיובל' : 'דאסי') + (test ? ' · תצוגה מקדימה' : '') + '</div><p>' + esc(text) + '</p>' + (a.glow && a.do !== 'none' ? '<div class="ag">' + (a.do === 'ask' ? 'בסוף מחכה לך זוהר ירוק אחד' : 'ותקבל זוהר ירוק אחד') + '</div>' : '') +
      '<div class="ab">' + (a.do !== 'none' ? '<button type="button" class="y" data-a="yes">' + esc(a.yes || 'בוא ננסה') + '</button><button type="button" data-a="later">לא עכשיו</button><button type="button" class="n" data-a="never">אל תציעי לי את זה</button>' : '<button type="button" class="y" data-a="never">קראתי</button>') + '</div>';
    d.onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; var k = b.getAttribute('data-a'); d.remove(); if (test) return;
      log({ ev: 'act', id: a.id, a: k }); mark(a.id, k === 'never' ? { never: 1 } : k === 'later' ? { next: Date.now() + 3 * DAY } : { done: 1, next: Date.now() + (a.again || 0) * DAY }); if (k === 'yes') { if (a.glow && a.do !== 'ask' && window.Glow) window.Glow.add('g', 1, 'ניסית משהו חדש', 'act'); run(a); } };
    document.body.appendChild(d);
  }
  function at(where) {
    var day = new Date().toDateString(); if (rd('dase_know_asked', '') === day || document.getElementById('act')) return Promise.resolve(false);
    return Promise.all([list(), gapNow().catch(function () { return null; })]).then(function (r) {
      var a = r[0].filter(function (x) { return fits(x, where, r[1]); })[0]; if (!a || rd('dase_know_asked', '') === day) return false;
      wr('dase_know_asked', day); log({ ev: 'act', id: a.id, a: 'show' }); show(a, a.text === '@gap' ? gapText(r[1]) : a.text); return true; });
  }
  window.Acts = { at: at, list: list, gap: gapNow, gapText: gapText, preview: function (a) { (a.text === '@gap' ? gapNow() : Promise.resolve(null)).then(function (g) { show(a, a.text === '@gap' ? (g ? gapText(g) : 'כרגע לא חסר לי כלום. כשיחסר, אבקש כאן.') : a.text, true); }); }, _fits: fits };
})();
