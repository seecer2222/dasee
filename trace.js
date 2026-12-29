/* DaSE trace (0.2.28): the whole movement, not a summary of it.
   Yuval, 29.12.2026: everything is kept, not only summaries. Every touch, move and release on every screen, with its time and place, and what the
   ball and the water were doing at that moment. Only on the owner's devices. Kept in keep.js, carried by ds.js to his own Drive.
   Never: what is typed, and anything from the private 18+ area (there the recording stops and what was not yet written is dropped). It only listens: it changes nothing. */
(function () {
  'use strict';
  if (window.DTrace || !window.DKeep) return;
  var K = window.DKeep, rd = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
  var own = String((window.DASE_CFG || {}).owner || '').toLowerCase(), who = function () { return String(rd('dase_email', '') || '').toLowerCase(); }, me = function () { return own ? who() === own : !!who() && rd('dase_trace_on', '') === who(); };
  if (own) try { var y = me() ? who() : ''; if (rd('dase_trace_on', '') !== y) localStorage.setItem('dase_trace_on', JSON.stringify(y)); } catch (_) {} // the water page has no settings file, so it goes by this
  var page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index', TAIL = 'dase_trace_tail', MAX = 1500, off = false, R = null, saved = 0, last = {}, n = 0, tag = Math.random().toString(36).slice(2, 7);
  var two = function (x) { return ('0' + x).slice(-2); }, day = function () { var d = new Date(); return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()); };
  function fresh() { var d = day(); R = { id: d + '_' + Date.now().toString(36) + tag + '_' + two(n++), kind: 'trace', game: page, t: Date.now(), day: d, data: { v: 1, page: page, start: Date.now(), w: innerWidth, h: innerHeight, dpr: window.devicePixelRatio || 1, app: (window.DASE_CFG || {}).version || null, events: [] } }; saved = 0; }
  function secret() { if (window.__dasePrivate && !off) { off = true; R = null; } return off; }
  function add(a) { if (secret() || !me()) return; if (!R || R.data.events.length >= MAX || R.day !== day()) { write(); fresh(); } a.unshift(Date.now() - R.data.start); R.data.events.push(a); }
  function copy() { return { id: R.id, kind: R.kind, game: R.game, t: Date.now(), data: Object.assign({}, R.data, { events: R.data.events.slice() }) }; }
  function write(leaving) { if (secret() || !R || R.data.events.length === saved) return; var c = copy(), m = c.data.events.length, r = R; saved = m; if (leaving) try { localStorage.setItem(TAIL, JSON.stringify(c)); } catch (_) {} K.put(c).catch(function () { if (R === r) saved = 0; }); }
  var on = function (k, f, o) { (o && o.doc ? document : window).addEventListener(k, function (e) { try { f(e); } catch (_) {} }, { capture: true, passive: true }); };
  // which button or board was touched, by its name in the page. In the bubbles only where on the screen: what was there is in the game's own record
  function what(e) { var t = e.target; if (!t || !t.closest || page === 'bubbles') return ''; var b = t.closest('button,a,input,textarea,[data-a],[data-o],[data-g],[role=button]') || t, s = b.id ? '#' + b.id : b.tagName.toLowerCase() + (typeof b.className === 'string' && b.className ? '.' + b.className.split(' ')[0] : ''); ['a', 'o', 'g', 'bd'].forEach(function (k) { if (b.dataset && b.dataset[k]) s += '[' + k + '=' + String(b.dataset[k]).slice(0, 24) + ']'; }); return s; }
  var p2 = function (e) { return Math.round((e.pressure || 0) * 100); }, xy = function (v) { return Math.round(v * 10) / 10; };
  on('pointerdown', function (e) { add(['d', xy(e.clientX), xy(e.clientY), e.pointerId, p2(e), (e.pointerType || '')[0] || '', what(e)]); });
  on('pointermove', function (e) { add(['m', xy(e.clientX), xy(e.clientY), e.pointerId, p2(e)]); });
  on('pointerup', function (e) { add(['u', xy(e.clientX), xy(e.clientY), e.pointerId]); });
  on('pointercancel', function (e) { add(['c', xy(e.clientX), xy(e.clientY), e.pointerId]); });
  on('wheel', function (e) { add(['w', Math.round(e.deltaX), Math.round(e.deltaY)]); });
  on('scroll', function (e) { var t = e.target; add(['s', t && t.id ? '#' + t.id : '', Math.round(t && t.scrollTop != null ? t.scrollTop : window.scrollY)]); });
  on('resize', function () { add(['z', innerWidth, innerHeight]); });
  on('keydown', function (e) { if (e.key && e.key.length > 1 && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) add(['k', e.key]); }); // arrows and the like. Letters are never recorded
  on('visibilitychange', function () { add(['v', document.hidden ? 0 : 1]); if (document.hidden) write(1); }, { doc: 1 });
  on('pagehide', function () { write(1); });
  // what the ball, the mixes and the water were doing: five times a second, only when something changed
  var r3 = function (v) { return typeof v === 'number' ? Math.round(v * 1000) / 1000 : v == null ? null : v; };
  function look(k, a) { var s = JSON.stringify(a); if (last[k] === s) return; last[k] = s; add([k].concat(a)); }
  function ball(B, id) { var e = B && document.getElementById(id); while (e && e.parentElement && !e.classList.contains('on') && e.parentElement !== document.body) e = e.parentElement; if (!e || !e.classList.contains('on')) return null; var s = B._s, P = s.P, S = s.S; return [s.M, P.kit, r3(S.dir), r3(S.pace), r3(S.depth), r3(S.near), r3(S.busy), r3(S.sink), s.KEEP ? 1 : 0].concat(s.MX ? [s.MX.play ? 1 : 0, s.MX.layers.length, r3(s.MX.bpm)] : []); }
  setInterval(function () { if (off || document.hidden || !me()) return; try { var b = ball(window.Ball, 'blS'), m = ball(window.Mixer, 'bmS'), w = window.DASE_WATER && window.DASE_WATER(); if (b) look('ball', b); if (m) look('mix', m); if (w) look('water', w.map(r3)); } catch (_) {} }, 200);
  setInterval(function () { write(); }, 5000);
  window.DTrace = { note: function (k, x) { add(['n', String(k).slice(0, 20), String(x).slice(0, 120)]); }, write: write, get now() { return R; }, get off() { return off; } };
  var t = rd(TAIL, null); if (t && t.id && t.kind) K.put(t).catch(function () {}); // what the last page did not have time to write
})();
