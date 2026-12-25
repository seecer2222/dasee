/* DaSE|e — הזוהרים: three kinds of glow that grow from doing, shown at the bottom of every screen.
   ✦ sparks   (amber)  — inside use. Later: buy a test or a small game someone else connected, in the market.
   ● greens   (green)  — advanced use. Later: advanced things in the market. Grows from helping DaSE learn.
   ◉ world    (blue)   — a currency for the real world. LOCKED: no money value, cannot be converted.
   Rule: a glow depends only on THAT you did something, never on WHAT you answered.
   ✦ shares its count with the bubbles game (localStorage bub_spark), so the two never disagree.
   Everything stays on this device. */
(function () {
  'use strict';
  if (window.Glow) return;
  var K = 'dase_glow_v1';
  var EN = /^en/.test(document.documentElement.lang || '') || (function () { try { return localStorage.getItem('dase_lang') === 'en'; } catch (_) { return false; } })();
  var T = EN ? {
    s: 'Sparks', g: 'Greens', w: 'World', title: 'Your glows', close: 'Close',
    sUse: 'Inside use. Later: get a test or a small game that someone else connected, in the market.',
    gUse: 'Advanced use. Later: advanced things in the market, like building a small game of your own with DaSE.',
    wUse: 'A currency for the real world. Locked for now: it has no money value and cannot be converted.',
    sEarn: 'Grows from doing: finishing a journey, playing a world, colouring words, reaching precision in bubbles.',
    gEarn: 'Grows from helping DaSE learn: saying what you want at the start of a world, letting DaSE guess, asking DaSE.',
    wEarn: 'Does not grow yet.',
    rule: 'Glows depend only on what you did, never on what you answered. So there is never a reason to answer "right".',
    market: 'Market', soon: 'Soon', example: 'example', hist: 'What happened', none: 'Nothing yet.', locked: 'Locked', now: 'Grows now',
    mk: [['A test someone connected', 's', 5], ['Build a small game with DaSE', 'g', 3], ['Use in the real world', 'w', 0]],
    mock: 'This panel is a mock-up: the market is not open yet.'
  } : {
    s: 'ניצוצות', g: 'ירוקים', w: 'עולמי', title: 'הזוהרים שלך', close: 'סגור',
    sUse: 'לשימוש פנימי. בהמשך: לקבל מבדק או משחקון שמישהו אחר חיבר, במרקט.',
    gUse: 'לשימוש מתקדם. בהמשך: דברים מתקדמים במרקט, למשל לבנות משחקון משלך עם דאסי.',
    wUse: 'מטבע לעולם האמיתי. כרגע נעול: אין לו ערך כספי, ואי אפשר להמיר אותו.',
    sEarn: 'נצברים מעשייה: סיום מסע, משחק בעולם, צביעת מילים, דיוק בבועות.',
    gEarn: 'נצברים מעזרה לדאסי ללמוד: לומר מה בא לך בתחילת עולם, לתת לדאסי לנחש, לשאול את דאסי.',
    wEarn: 'עוד לא נצבר.',
    rule: 'הזוהרים תלויים רק בזה שעשית, אף פעם לא במה שענית. כך אף פעם אין סיבה לענות "נכון".',
    market: 'מרקט', soon: 'בקרוב', example: 'דוגמה', hist: 'מה קרה', none: 'עוד כלום.', locked: 'נעול', now: 'נצבר עכשיו',
    mk: [['מבדק שמישהו חיבר', 's', 5], ['לבנות משחקון עם דאסי', 'g', 3], ['שימוש בעולם האמיתי', 'w', 0]],
    mock: 'הפאנל הזה הוא הדמיה: המרקט עוד לא פתוח.'
  };
  var C = { s: '#ffc857', g: '#5be39b', w: '#9db4ff' }, SYM = { s: '✦', g: '●', w: '◉' };

  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  function st() { var o = rd(K, null); if (!o || typeof o !== 'object') o = {}; o.g = +o.g || 0; o.w = +o.w || 0; o.log = Array.isArray(o.log) ? o.log : []; return o; }
  function spark() { var v = rd('bub_spark', null); return typeof v === 'number' ? v : 3; }
  function bal() { var o = st(); return { s: spark(), g: o.g, w: o.w }; }
  function note(k, n, why, src) { var o = st(); o.log.unshift({ t: Date.now(), k: k, n: n, why: String(why || '').slice(0, 60), src: src || '' }); o.log = o.log.slice(0, 80); wr(K, o); }

  // ---------- one balance on every device ----------
  // each device writes only what grew on it; the balance is 3 + the sum of all devices. ds.js carries it through the user's own Drive.
  var KS = 'dase_glow_sync';
  function devId() { var d = rd('dase_dev', null); if (!d) { d = Math.random().toString(36).slice(2, 12); wr('dase_dev', d); } return d; }
  function shared() { var o = rd(KS, null), d = devId(); if (!o || !o.devs) o = { devs: {} }; if (!o.devs[d]) { o.devs[d] = { s: spark() - 3, g: st().g, t: 1 }; wr(KS, o); } return o; }
  function mine(k, n) { var o = shared(), e = o.devs[devId()]; e[k] = (+e[k] || 0) + n; e.t = Date.now(); if (window.DS && DS.set) DS.set(KS, o); else wr(KS, o); }
  function refresh() { // after a sync: show the shared balance here too
    var o = shared(), s = 3, g = 0; Object.keys(o.devs).forEach(function (d) { s += +o.devs[d].s || 0; g += +o.devs[d].g || 0; });
    SELF = 1; try { wr('bub_spark', Math.max(0, s)); } catch (_) {} SELF = 0; var x = st(); x.g = Math.max(0, g); wr(K, x); draw();
  }
  // bubbles keeps its own ✦ count: learn about its changes without changing the game
  var SELF = 0;
  try {
    var _set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === window.localStorage && k === 'bub_spark' && !SELF) {
        shared(); var before = spark(); _set.call(this, k, v); var d = spark() - before;
        if (d) { mine('s', d); note('s', d, EN ? 'bubbles' : 'בועות', 'bubbles'); draw(); pulse('s'); }
        return;
      }
      return _set.call(this, k, v);
    };
  } catch (_) {}

  function add(k, n, why, src) {
    n = +n || 0; if (!n || !C[k] || k === 'w') return;
    shared(); mine(k, n);
    if (k === 's') {
      SELF = 1;
      try { if (typeof window.setSpark === 'function' && document.getElementById('wallet')) window.setSpark(n, why); else wr('bub_spark', Math.max(0, spark() + n)); } catch (_) {}
      SELF = 0;
    } else { var o = st(); o[k] = Math.max(0, o[k] + n); wr(K, o); }
    note(k, n, why, src); draw(); pulse(k);
  }

  // ---------- the strip at the bottom ----------
  var bar = null, sheet = null;
  function css() {
    if (document.getElementById('glowCss')) return;
    var s = document.createElement('style'); s.id = 'glowCss';
    s.textContent = '#glowBar{position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99990;display:flex;gap:4px;padding:3px;border-radius:18px;border:1px solid rgba(128,128,128,.3);background:var(--d8);backdrop-filter:blur(8px);cursor:pointer;font:13px Heebo,system-ui,sans-serif;direction:ltr}' +
      '#glowBar span{display:flex;align-items:center;gap:3px;padding:2px 7px;border-radius:14px;color:var(--d2);transition:box-shadow .5s,background .5s}' +
      '#glowBar span i{font-style:normal}#glowBar span.lock{opacity:.45}#glowBar span.hi{background:rgba(255,255,255,.12)}' +
      '#glowSheet{position:fixed;inset:0;z-index:99995;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45)}#glowSheet.on{display:flex}' +
      '#glowSheet .gs{width:min(560px,100%);max-height:86vh;overflow:auto;background:var(--d1);color:var(--d2);border:1px solid var(--d3);border-radius:18px 18px 0 0;padding:16px 16px 26px;font:14px/1.55 Heebo,system-ui,sans-serif}' +
      '#glowSheet h3{margin:0 0 4px;font-size:17px;font-weight:600}#glowSheet h4{margin:16px 0 6px;font-size:14px;font-weight:600;color:var(--d5)}' +
      '#glowSheet .gc{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}#glowSheet .gk{border:1px solid var(--d3);border-radius:14px;padding:10px;text-align:center}' +
      '#glowSheet .gk b{display:block;font-size:24px;font-weight:600}#glowSheet .gk small{color:var(--d5)}' +
      '#glowSheet .gr{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--d3);font-size:13px}#glowSheet .gr:last-child{border:0}' +
      '#glowSheet .mk{display:flex;justify-content:space-between;align-items:center;border:1px dashed var(--d3);border-radius:12px;padding:8px 10px;margin:6px 0;opacity:.7;font-size:13px}' +
      '#glowSheet .rule{background:var(--d4);border-radius:10px;padding:8px 10px;font-size:13px;color:var(--d5);margin-top:10px}' +
      '#glowSheet .x{float:left;background:none;border:1px solid var(--d3);color:var(--d2);border-radius:16px;padding:3px 12px;cursor:pointer;font:inherit}' +
      '#glowSheet .mut{color:var(--d5);font-size:12px}';
    document.head.appendChild(s);
  }
  function draw() {
    if (!bar) return; var b = bal();
    bar.innerHTML = ['s', 'g', 'w'].map(function (k) { return '<span data-k="' + k + '" class="' + (k === 'w' ? 'lock' : '') + '"><i style="color:' + C[k] + '">' + SYM[k] + '</i>' + b[k] + '</span>'; }).join('');
    bar.title = T.title; if (sheet && sheet.classList.contains('on')) fill();
  }
  function pulse(k) {
    if (!bar) return; var e = bar.querySelector('[data-k="' + k + '"]'); if (!e) return;
    e.classList.add('hi'); e.style.boxShadow = '0 0 14px ' + C[k]; setTimeout(function () { e.classList.remove('hi'); e.style.boxShadow = ''; }, 1400);
  }
  function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fill() {
    var b = bal(), log = st().log;
    var card = function (k, use, earn) { return '<div class="gk"><span style="color:' + C[k] + ';font-size:18px">' + SYM[k] + '</span><b>' + b[k] + '</b><small>' + T[k] + ' · ' + (k === 'w' ? T.locked : T.now) + '</small></div>'; };
    var row = function (k, use, earn) { return '<div class="gr"><span style="color:' + C[k] + '">' + SYM[k] + '</span><div><b>' + T[k] + '</b> · ' + use + '<div class="mut">' + earn + '</div></div></div>'; };
    sheet.querySelector('.gs').innerHTML = '<button class="x" type="button">' + T.close + '</button><h3>' + T.title + '</h3>' +
      '<div class="gc">' + card('s') + card('g') + card('w') + '</div>' +
      '<div class="rule">' + T.rule + '</div>' +
      '<h4>' + (EN ? 'What each one is' : 'מה כל אחד') + '</h4>' + row('s', T.sUse, T.sEarn) + row('g', T.gUse, T.gEarn) + row('w', T.wUse, T.wEarn) +
      '<h4>' + T.market + ' <span class="mut">· ' + T.soon + '</span></h4>' +
      T.mk.map(function (m) { return '<div class="mk"><span>' + m[0] + ' <span class="mut">(' + T.example + ')</span></span><span style="color:' + C[m[1]] + '">' + SYM[m[1]] + ' ' + (m[2] || '—') + '</span></div>'; }).join('') +
      '<div class="mut">' + T.mock + '</div>' +
      '<h4>' + T.hist + '</h4>' + (log.length ? log.slice(0, 20).map(function (e) { var d = new Date(e.t); return '<div class="gr"><span class="mut" style="min-width:70px">' + d.getDate() + '.' + (d.getMonth() + 1) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '</span><span style="color:' + C[e.k] + '">' + SYM[e.k] + ' ' + (e.n > 0 ? '+' : '') + e.n + '</span><span>' + esc(e.why) + '</span></div>'; }).join('') : '<div class="mut">' + T.none + '</div>');
  }
  function open() { if (!sheet) return; fill(); sheet.classList.add('on'); try { window.DS && DS.log && DS.log('glow_open', {}); } catch (_) {} }
  function mount() {
    if (bar || !document.body) return; css();
    bar = document.createElement('div'); bar.id = 'glowBar'; bar.setAttribute('role', 'button'); bar.onclick = open; document.body.appendChild(bar);
    sheet = document.createElement('div'); sheet.id = 'glowSheet'; sheet.innerHTML = '<div class="gs" dir="' + (EN ? 'ltr' : 'rtl') + '"></div>';
    sheet.onclick = function (e) { if (e.target === sheet || e.target.closest('.x')) sheet.classList.remove('on'); };
    document.body.appendChild(sheet); draw();
    window.addEventListener('storage', function (e) { if (e.key === K || e.key === 'bub_spark') draw(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.Glow = { refresh: refresh, add: add, balance: bal, open: open, log: function () { return st().log.slice(); } };
})();
