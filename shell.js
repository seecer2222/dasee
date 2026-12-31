/* DaSE|e — one frame for every screen (0.2.10): the same top bar, the same side menu, one light/dark setting.
   Loaded first on every page. A page's own controls are not rebuilt: they are moved into the frame, or pressed from the menu, so they keep working as they are.
   What is opened from the menu is counted (never words), so that what nobody uses can leave. */
(function () {
  'use strict';
  if (window.Shell) return;
  var R = document.documentElement, P = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index', GAME = /\/games\//.test(location.pathname), UP = GAME ? '../' : '', K = 'dase_theme';
  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  var $ = function (i) { return document.getElementById(i); }, EN = false, T = function (h, e) { return EN ? e : h; };
  var note = function (o) { var a = rd('dase_log_x', []); if (!Array.isArray(a)) a = []; o.t = Date.now(); a.push(o); wr('dase_log_x', a.slice(-300)); };

  // ---------- light / dark ----------
  var sys = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
  var mode = function () { var m = rd(K, null); return m === 'light' || m === 'dark' || m === 'auto' ? m : 'dark'; };
  var light = function () { var m = mode(); return m === 'light' || (m === 'auto' && !!sys && sys.matches); };
  function mark(l) { R.setAttribute('data-th', l ? 'light' : 'dark'); R.setAttribute('data-theme', l ? 'light' : 'dark'); R.style.colorScheme = l ? 'light' : 'dark'; var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = l ? '#f4f1ec' : '#07090f'; }
  function theme() { mark(light()); try { window.dispatchEvent(new CustomEvent('dase-theme', { detail: { light: light() } })); } catch (_) {} icons(); }
  function set(m) { wr(K, m); note({ ev: 'theme', a: m }); theme(); }
  mark(light());
  if (sys) { var ch = function () { if (mode() === 'auto') theme(); }; if (sys.addEventListener) sys.addEventListener('change', ch); else if (sys.addListener) sys.addListener(ch); }
  window.addEventListener('storage', function (e) { if (e.key === K) theme(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) theme(); });

  // ---------- how long each page is really looked at ----------
  var t0 = document.hidden ? 0 : Date.now(), PG = { index: 'home', meet: 'water' }[P] || P;
  function stay() { if (!t0) return; var ms = Date.now() - t0; t0 = 0; if (ms > 1500) note({ ev: 'stay', s: PG, ms: Math.min(ms, 36e5) }); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stay(); else t0 = Date.now(); });
  window.addEventListener('pagehide', stay);

  // ---------- the look ----------
  var st = document.createElement('style'); st.id = 'shellCss';
  st.textContent = ':root{--d1:#151922;--d2:#eceff5;--d3:#33405a;--d4:#1e2533;--d5:#9aa6b8;--d6:#0f1218;--d7:#26304a;--d8:rgba(16,18,24,.62);--dbar:rgba(12,14,20,.6)}' +
    ':root[data-th=light]{--d1:#fbf8f3;--d2:#1b2230;--d3:#cfc7ba;--d4:#efe9df;--d5:#5d6675;--d6:#ffffff;--d7:#dde6f5;--d8:rgba(251,248,243,.86);--dbar:rgba(251,248,243,.72)}' +
    '#d5bar{position:fixed;top:0;left:0;right:0;z-index:99980;display:flex;align-items:center;gap:4px;height:calc(52px + env(safe-area-inset-top));padding:env(safe-area-inset-top) 8px 0;color:var(--d2);font:15px Heebo,Assistant,system-ui,sans-serif;pointer-events:none}' +
    '#d5bar.solid{background:var(--dbar);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}#d5bar>*,#d5bar .m>*{pointer-events:auto}#d5bar .m{flex:1;display:flex;justify-content:center;align-items:center;gap:6px;min-width:0;pointer-events:none}' +
    '#d5bar .k{all:unset;pointer-events:auto;box-sizing:border-box;position:relative;width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:var(--d2);font-size:18px;line-height:1;-webkit-tap-highlight-color:transparent}#d5bar .k:hover{background:rgba(128,128,128,.16)}#d5bar .k:focus-visible,#d5side button:focus-visible{outline:2px solid #e0a03a;outline-offset:1px}#d5bar .k svg{width:20px;height:20px;display:block}#d5bar .k .hidden{display:none}' +
    '#d5bar .k[data-dot]::after{content:"";position:absolute;top:8px;left:8px;width:7px;height:7px;border-radius:50%;background:var(--sd)}' +
    '#d5bar .p{all:unset;pointer-events:auto;box-sizing:border-box;min-height:40px;padding:0 14px;display:inline-flex;align-items:center;border-radius:20px;border:1px solid rgba(128,128,128,.32);color:var(--d2);cursor:pointer;font-size:14px;white-space:nowrap}#d5bar .p:focus-visible{outline:2px solid #e0a03a}' +
    '#d5veil{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.42);opacity:0;pointer-events:none;transition:opacity .25s}#d5side{position:fixed;top:0;bottom:0;inset-inline-start:0;z-index:100000;width:min(300px,84vw);background:var(--d1);color:var(--d2);border-inline-end:1px solid var(--d3);transform:translateX(105%);visibility:hidden;transition:transform .28s,visibility 0s .28s;overflow-y:auto;overscroll-behavior:contain;padding:calc(10px + env(safe-area-inset-top)) 12px calc(20px + env(safe-area-inset-bottom));font:16px/1.4 Heebo,Assistant,system-ui,sans-serif;display:flex;flex-direction:column}' +
    '#d5side[dir=ltr]{transform:translateX(-105%)}#d5veil.on{opacity:1;pointer-events:auto}#d5side.on{transform:none;visibility:visible;transition:transform .28s}' +
    '#d5side h3{font:500 13px Heebo,Assistant,system-ui,sans-serif;color:var(--d5);margin:16px 10px 4px}#d5side button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 10px;border-radius:12px;cursor:pointer;color:var(--d2)}#d5side button:hover{background:var(--d4)}#d5side button[aria-current]{background:var(--d4);font-weight:500}#d5side .hd{display:flex;align-items:center;justify-content:space-between;font-weight:500;font-size:18px;padding-inline-start:10px}#d5side .hd button{width:44px;justify-content:center;font-size:22px;padding:0}' +
    '#d5side .sd{width:8px;height:8px;border-radius:50%;margin-inline-start:auto}#d5side .vl{display:flex;align-items:center;gap:12px;padding:6px 10px;min-height:44px}#d5side .vl input{flex:1;min-width:0;width:auto!important}' +
    '#d5side .th{display:flex;flex:none;margin:8px 6px 0;border:1px solid var(--d3);border-radius:22px;padding:3px}#d5side .th button{flex:1;justify-content:center;min-height:40px;border-radius:19px;font-size:14px;padding:0 6px}#d5side .th button[aria-pressed=true]{background:var(--d2);color:var(--d1)}' +
    '#d5side .hd{position:sticky;top:0;z-index:2;background:var(--d1);flex:none}#d5out{position:fixed;inset:0;display:none;background:transparent;-webkit-tap-highlight-color:transparent}' +
    '.d5box>.d5row:first-child{position:sticky;top:-18px;z-index:2;background:var(--d1);padding:6px 0}#glowSheet .x{position:sticky;top:0;z-index:2;background:var(--d1);min-height:40px}' +
    ({ index: '.sheet>.ph,.sheet2>.ph,#mirror>.ph,#panel>.ph,#acct>.ph,#worlds>.ph,#creator>.ph{position:sticky;top:-16px;z-index:5;margin-top:-16px;margin-bottom:8px;padding:12px 0 6px;background:var(--bg)}.sheet>.ph,.sheet2>.ph,#mirror>.ph,#panel>.ph,#acct>.ph,#worlds>.ph{margin-inline:-18px;padding-inline:18px;border-radius:18px 18px 0 0}#creator>.ph{top:-16px}', bubbles: '.sheet>.row:first-child,#pMain>.row:first-child{position:sticky;top:-18px;z-index:5;background:var(--c1);margin:-18px -16px 8px;padding:12px 16px 6px;border-radius:24px 24px 0 0}' }[P] || '') +
    '#d5tip{all:unset;box-sizing:border-box;position:fixed;top:calc(56px + env(safe-area-inset-top));inset-inline-end:10px;z-index:99981;min-height:44px;padding:0 16px;display:flex;align-items:center;border-radius:22px;background:var(--d1);color:var(--d2);border:1px solid var(--d3);font:15px Heebo,Assistant,system-ui,sans-serif;cursor:pointer}#d5tip:focus-visible{outline:2px solid #e0a03a}body:has(#invite.on) #d5snd{visibility:hidden}' +
    '@media (prefers-reduced-motion:reduce){#d5side,#d5veil{transition:none!important}}@media print{#d5bar,#d5side,#d5veil{display:none}}';
  document.head.appendChild(st);

  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>',
    MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z"/></svg>',
    MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 11.2 12 4l8 7.2V20h-5.4v-5.4H9.4V20H4z"/></svg>';
  function icons() { var b = $('d5th'); if (b) { b.innerHTML = light() ? MOON : SUN; b.setAttribute('aria-label', light() ? T('למסך כהה', 'Dark screen') : T('למסך בהיר', 'Light screen')); } }

  // ---------- sound: one engine, one button, one panel, on every page ----------
  // Snd is always here and light. The engine itself (sound.js) is loaded only when sound is wanted. A user who turned it off is never surprised by it.
  var MU = 'dase_sound_off', LV = 'dase_sound_live', ctx = null, want = false, lq = null, sb = null, tipT = 0;
  var ss = function (v) { try { if (v == null) return sessionStorage.getItem(LV) === '1'; if (v) sessionStorage.setItem(LV, '1'); else sessionStorage.removeItem(LV); } catch (_) {} return false; };
  function lib(cb) { if (window.DSound) { if (cb) cb(window.DSound); return; } if (lq) { if (cb) lq.push(cb); return; } lq = cb ? [cb] : []; var s = document.createElement('script'); s.src = UP + 'sound.js'; s.onload = function () { var l = lq; lq = null; if (window.DSound) l.forEach(function (f) { f(window.DSound); }); }; s.onerror = function () { lq = null; want = false; s.remove(); sbtn(); }; document.head.appendChild(s); }
  // everything the engine makes is below 5 kHz, so half the usual rate sounds the same and costs half. A longer buffer keeps a busy phone from choking. Apple keeps its own rate
  var CTX = /iP(hone|ad|od)|Mac OS.*Version\/.*Safari/.test(navigator.userAgent) ? { latencyHint: 'playback' } : { latencyHint: matchMedia('(pointer:coarse)').matches ? 'playback' : 'balanced', sampleRate: 24000 };
  // a full screen over the page: what is underneath does not need to be drawn. And when the phone is short of breath, the page draws every second frame
  Object.defineProperty(window, '__covered', { get: function () { return !!(window.DSound && window.DSound.isOpen) || ['here', 'jour', 'rball', 'rmix', 'heart', 'rbody'].some(function (i) { var h = document.getElementById(i); return !!h && h.classList.contains('on'); }); } });
  var fr = 0; window.__rest = function () { return window.__covered || (Snd.tight && want && (fr = 1 - fr) === 1); };
  var Snd = window.Snd = { tight: false, load: function (cb) { lib(cb); },
    get on() { return want; }, get off() { return rd(MU, 0) === 1; },
    start: function () { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; want = true; wr(MU, 0); ss(true); if (!ctx) try { ctx = new AC(CTX); } catch (_) { try { ctx = new AC(); } catch (e) { want = false; return; } } wake(); sbtn(); lib(function (d) { if (want) d.run(true, ctx); }); },
    stop: function () { want = false; wr(MU, 1); ss(false); sbtn(); if (window.DSound) window.DSound.run(false); setTimeout(function () { if (!want && ctx && ctx.state === 'running') ctx.suspend(); }, 1500); },
    auto: function () { if (!want && !Snd.off) Snd.start(); }, // a touch that used to start the sound by itself
    toggle: function () { if (want) Snd.stop(); else Snd.start(); },
    open: function () { note({ ev: 'menu', k: 'sound' }); tip(0); lib(function (d) { d.open(); }); },
    hit: function (k, x, v) { if (want && window.DSound) window.DSound.hit(k, x, v); },
    get vol() { return window.DSound ? window.DSound.vol : rd('dase_sound_v2', {}).vol; }, set vol(v) { if (window.DSound) window.DSound.vol = v; else { var s = rd('dase_sound_v2', {}) || {}; s.vol = v; wr('dase_sound_v2', s); } },
    words: function () { return window.DSound ? window.DSound.words() : ''; } };
  function wake() { if (ctx && want && !document.hidden && ctx.state !== 'running') ctx.resume().catch(function () {}); }
  ['touchend', 'click', 'keydown'].forEach(function (k) { document.addEventListener(k, function (e) { if (want) wake(); else if (ss() && !Snd.off && !(sb && e.target && sb.contains(e.target))) Snd.start(); }, { passive: true, capture: true }); }); // it was playing on the screen before: the first touch brings it here too
  document.addEventListener('visibilitychange', function () { if (ctx && document.hidden) ctx.suspend(); else wake(); });
  if (ss() && !Snd.off) { if (document.body) lib(); else document.addEventListener('DOMContentLoaded', function () { lib(); }); }
  var NOTE = function (on) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.6L12 18.5v-13L7.6 9.5z"/>' + (on ? '<path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>' : '<path d="m16 9.8 4.4 4.4M20.4 9.8 16 14.2"/>') + '</svg>'; };
  function sbtn() { if (!sb) return; sb.innerHTML = NOTE(want); sb.setAttribute('aria-pressed', want); sb.setAttribute('aria-label', T('צליל. נגיעה: ', 'Sound. Touch: ') + (want ? T('לכבות', 'turn off') : T('להפעיל', 'turn on')) + T('. לחיצה ארוכה: הפאנל', '. Hold: the panel')); }
  function tip(ms, t) { var e = $('d5tip'); clearTimeout(tipT); if (!ms) { if (e) e.remove(); return; } if (!e) { e = document.createElement('button'); e.type = 'button'; e.id = 'd5tip'; e.onclick = Snd.open; document.body.appendChild(e); } e.textContent = t || T('לפאנל הצליל', 'Sound panel'); tipT = setTimeout(function () { e.remove(); }, ms); }
  function soundBtn() { // tap: on and off. Drag sideways: volume. Hold: the panel
    var g = null, h = 0; sb = btn('', '', null); sb.id = 'd5snd'; sb.style.touchAction = 'none'; sbtn();
    sb.addEventListener('pointerdown', function (e) { g = { x: e.clientX, v: null, m: 0 }; try { sb.setPointerCapture(e.pointerId); } catch (_) {} h = setTimeout(function () { if (g && !g.m) { g.m = 2; Snd.open(); } }, 480); });
    sb.addEventListener('pointermove', function (e) { if (!g || g.m === 2) return; var dx = e.clientX - g.x; if (!g.m && Math.abs(dx) < 8) return; if (!g.m) { g.m = 1; clearTimeout(h); if (!want) Snd.start(); var v = Snd.vol; g.v = typeof v === 'number' ? v : .4; } Snd.vol = Math.max(0, Math.min(1, g.v + dx / 220)); tip(1400, T('עוצמה ', 'Volume ') + Math.round(Snd.vol * 100) + '%'); });
    sb.addEventListener('pointercancel', function () { clearTimeout(h); g = null; });
    sb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    sb.addEventListener('click', function () { clearTimeout(h); var m = g && g.m; g = null; if (m) return; Snd.toggle(); if (want) tip(5000); else tip(0); });
    return sb; }

  // ---------- what this page puts in the frame ----------
  // slot: moved into the middle. end: moved to the end of the bar. here: rows of the menu that press a control of the page itself
  var press = function (id) { return function () { var e = $(id); if (e) e.click(); }; };
  function page() { return {
    index: { slot: ['tagw', 'tagm'], here: [[T('כוונון הדמות'), press('tune'), 'tune'], [T('שליטה מהירה בטבעת'), press('handle'), 'dock']], vol: 1 },
    meet: { solid: 0, here: [['מה נמדד במים', press('drawerToggleBtn'), 'measure']] },
    tiles: { solid: 1, slot: ['modeSeg'], here: [[T('הגדרות המשחק', 'Game settings'), press('set'), 'set'], [T('English', 'עברית'), press('lng'), 'lang']] },
    bubbles: { solid: 1, slot: ['.ttl'], end: ['groundBtn'], here: [[T('עוד מילים · ✦1', 'More words · ✦1'), press('more'), 'more'], [T('לשלב שתי בחירות · ✦1', 'Blend two picks · ✦1'), press('mix'), 'mix'], [T('תצוגה, כיוון וכוונון', 'View, direction, tuning'), press('menuBtn'), 'view'], [T('כל הנושאים', 'All topics'), press('homeBtn'), 'topics']] },
    values: { solid: 1, slot: ['dots'], here: [[T('English', 'עברית'), press('lang'), 'lang']] }
  }[P] || {}; }
  var owner = function () { var c = window.DASE_CFG || {}, e = String(rd('dase_email', '') || '').toLowerCase(); return !!(c.owner && e && e === c.owner.toLowerCase()); };
  var go = function (u) { return function () { location.href = UP + u; }; };
  function mine(k) { return function () { if (P === 'index' && window.daseOpen) window.daseOpen(k); else location.href = UP + '#open=' + k; }; }

  var side, veil, menuB, last = null, WAIT = [];
  function end(e) { var t = $('d5th'); if (!t) { WAIT.push(e); return; } e.className = 'k'; t.parentNode.insertBefore(e, t); } // a page adds a control of its own at the end of the bar
  function rows(l) { return l.map(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; if (x[3]) b.setAttribute('aria-current', 'page'); b.onclick = function () { note({ ev: 'menu', k: x[2] }); close(); x[1](); }; b.dataset.k = x[2]; return b; }); }
  function open() {
    var h = page(), add = function (t, l) { if (!l.length) return; var e = document.createElement('h3'); e.textContent = t; side.appendChild(e); rows(l).forEach(function (b) { side.appendChild(b); }); };
    var vm = $('vmini'), keep = vm && side.contains(vm) ? vm.parentNode : null; if (keep) keep.remove();
    side.innerHTML = ''; side.dir = EN ? 'ltr' : 'rtl';
    var hd = document.createElement('div'); hd.className = 'hd'; hd.innerHTML = '<span>' + T('דאסי', 'DaSE') + '</span><button type="button" aria-label="' + T('סגור', 'Close') + '">×</button>'; hd.querySelector('button').onclick = close; side.appendChild(hd);
    var th = document.createElement('div'); th.className = 'th'; th.setAttribute('role', 'group'); th.setAttribute('aria-label', T('בהיר או כהה', 'Light or dark'));
    [['light', T('בהיר', 'Light')], ['dark', T('כהה', 'Dark')], ['auto', T('כמו המכשיר', 'As device')]].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[1]; b.dataset.th = x[0]; b.setAttribute('aria-pressed', mode() === x[0]); b.onclick = function () { set(x[0]); [].forEach.call(th.children, function (c) { c.setAttribute('aria-pressed', c === b); }); }; th.appendChild(b); }); side.appendChild(th);
    if (P !== 'index' && h.here) add(T('כאן', 'Here'), h.here);
    add(T('לאן', 'Go to'), [[T('הטבעת', 'The ring'), P === 'index' ? function () { window.daseOpen && window.daseOpen(''); } : go(''), 'home', P === 'index'], [T('בועות', 'Bubbles'), go('games/bubbles.html'), 'bubbles', P === 'bubbles'], [T('אריחים', 'Tiles'), go('games/tiles.html'), 'tiles', P === 'tiles'], [T('המים', 'The water'), go('meet.html?again=1'), 'water', P === 'meet'], [T('מה לא למכירה', 'Not for sale'), go('games/values.html'), 'values', P === 'values']]);
    add(T('צליל', 'Sound'), [[T('פאנל הצליל', 'Sound panel'), function () { Snd.open(); }, 'soundrow']].concat(owner() ? [['מיקסים', mine('mix'), 'mix']] : []));
    add(T('שלי', 'Mine'), [[T('המראה: איך דאסי מבינה אותי', 'My mirror'), mine('mirror'), 'mirror'], [T('להביא תשובה מבינה', 'Bring an AI answer'), mine('bring'), 'bring'], [T('NBZ: מה יוצא ממני', 'NBZ: what leaves me'), mine('nbz'), 'nbz']].concat(window.Glow ? [[T('הזוהרים', 'Glows'), function () { window.Glow.open(); }, 'glow']] : [], [[T('מה נרשם', 'What is recorded'), mine('jl'), 'jl'], [T('החשבון והסנכרון', 'Account and sync'), mine('acct'), 'acct'], [T('לכתוב ליובל', 'Write to Yuval'), mine('fb'), 'fb']], owner() ? [['משחקי שאלה', mine('play'), 'play'], ['הגוף', mine('body'), 'body'], ['הכדור', mine('ball'), 'ball'], ['היומן', mine('jour'), 'jour'], ['המקום השקט', mine('here'), 'here'], ['חדר היוצר', mine('creator'), 'creator']] : []));
    if (P === 'index') { add('הטבעת', h.here); if (keep) side.appendChild(keep); else if (vm) { var v = document.createElement('label'); v.className = 'vl'; v.innerHTML = '<span>עוצמה</span>'; v.appendChild(vm); side.appendChild(v); } }
    var ab = side.querySelector('[data-k=acct]'), ac = $('acctb'); if (ab && ac && ac.dataset.s) { var sd = document.createElement('i'); sd.className = 'sd'; sd.style.background = ac.style.getPropertyValue('--sd'); ab.appendChild(sd); }
    last = document.activeElement; side.scrollTop = 0; side.classList.add('on'); veil.classList.add('on'); menuB.setAttribute('aria-expanded', 'true'); hd.querySelector('button').focus({ preventScroll: true });
  }
  function close() { if (!side || !side.classList.contains('on')) return; side.classList.remove('on'); veil.classList.remove('on'); menuB.setAttribute('aria-expanded', 'false'); if (last && last.focus) try { last.focus({ preventScroll: true }); } catch (_) {} }
  function btn(html, label, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'k'; b.innerHTML = html; b.setAttribute('aria-label', label); b.onclick = fn; return b; }
  function build() {
    if ($('d5bar')) return; EN = /^en|^ru/.test(R.lang || ''); var h = page(), bar = document.createElement('nav'); bar.id = 'd5bar'; bar.dir = EN ? 'ltr' : 'rtl'; bar.setAttribute('aria-label', T('הסרגל העליון', 'Top bar')); if (h.solid) bar.className = 'solid';
    menuB = btn(MENU, T('תפריט', 'Menu'), open); menuB.id = 'd5menu'; menuB.setAttribute('aria-expanded', 'false'); bar.appendChild(menuB);
    if (P !== 'index') { var a = $('homeLink') || document.createElement('a'); if (!a.id) a.id = 'daseHome'; a.href = UP || 'index.html'; a.className = 'k'; a.style.cssText = ''; a.innerHTML = HOME; a.setAttribute('aria-label', T('חזרה לבית', 'Home')); bar.appendChild(a); }
    var m = document.createElement('div'); m.className = 'm'; (h.slot || []).forEach(function (q) { var e = q[0] === '.' ? document.querySelector(q) : $(q); if (!e) return; if (e.tagName === 'BUTTON') { e.className = 'p'; e.style.cssText = ''; } m.appendChild(e); }); bar.appendChild(m); bar.appendChild(soundBtn());
    var t = btn('', '', function () { set(light() ? 'dark' : 'light'); }); t.id = 'd5th'; bar.appendChild(t);
    veil = document.createElement('div'); veil.id = 'd5veil'; veil.onclick = close; side = document.createElement('aside'); side.id = 'd5side'; side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); side.setAttribute('aria-label', T('תפריט', 'Menu')); side.dir = bar.dir;
    document.body.appendChild(bar); document.body.appendChild(veil); document.body.appendChild(side); icons(); (h.end || []).map($).concat(WAIT).forEach(function (e) { if (e) end(e); });
    outside(); document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var ac = $('acctb'); if (ac) new MutationObserver(function () { var c = ac.dataset.s ? ac.style.getPropertyValue('--sd') : ''; if (c && !/4fd18b/.test(c)) { menuB.dataset.dot = 1; menuB.style.setProperty('--sd', c); } else delete menuB.dataset.dot; }).observe(ac, { attributes: true }); // only when something waits
  }
  // ---------- a panel closes by a touch anywhere outside it, always through its own close button ----------
  // Not here on purpose: a screen that asks for an answer, and the one that offers help in a hard moment.
  var OUT = { index: [['on'], { mirror: 'mclose', nbz: 'nclose', gate: 'gclose', panel: 'close', dock: 'dclose', acct: 'aclose', worlds: 'wclose', fb: 'fbx', jl: 'jlx', tlask: 'tlx' }], meet: [['open'], { telemetryDrawer: 'drawerCloseBtn' }],
    bubbles: [['open'], { rec: 'recX', ownS: 'ownX', mkS: 'mkX', pick: 'pickX', groundS: 'groundX', tune: 'tuneX', paint: '#pMain #pX', ctxS: 'ctxX', myCol: 'myX', menuS: 'menuX', helpS: 'helpX', toneS: 'toneX', presS: 'presX', balS: 'balX' }] }[P];
  function outside() {
    if (!OUT) return; var cls = OUT[0][0], map = OUT[1], v = document.createElement('div'), at = 0, top = null; v.id = 'd5out'; document.body.appendChild(v);
    var look = function () { var was = top, z = -1; top = null; Object.keys(map).forEach(function (id) { var e = $(id); if (!e || !e.classList.contains(cls)) return; var k = +getComputedStyle(e).zIndex || 0; if (k >= z) { z = k; top = e; } });
      if (top !== was) at = Date.now(); v.style.display = top ? 'block' : 'none'; if (top) { v.style.zIndex = z; if (v.nextSibling !== top) top.parentNode.insertBefore(v, top); } };
    var shut = function () { if (!top || Date.now() - at < 350) return; var q = map[top.id], b = q[0] === '#' ? document.querySelector(q) : $(q); if (b) b.click(); };
    v.onclick = shut; document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !(side && side.classList.contains('on'))) shut(); });
    var mo = new MutationObserver(look); Object.keys(map).forEach(function (id) { var e = $(id); if (e) mo.observe(e, { attributes: true, attributeFilter: ['class'] }); }); look();
  }
  window.Shell = { light: light, mode: mode, set: set, mark: mark, open: open, close: close, build: build, end: end };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(build, 0); }); else build();
})();
