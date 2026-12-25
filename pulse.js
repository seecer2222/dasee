/* DaSE|e — the pulse: a few numbers a day for the creator's room. Sent only by people who agreed to help (and by the creator himself).
   What is sent: how many times the app was opened and at what hour, seconds on each screen, which worlds were entered and finished, how many things were confirmed in the map, faults, and answers to offers as counts.
   Hours, screens and the map go out only from someone who agreed to the text that names them (0.2.10).
   Never: a word, a choice, a name, a mail address. When the person takes the agreement back, the row is deleted from the server. */
(function () {
  'use strict';
  var CFG = window.DASE_CFG || {}, DS = window.DS; if (!DS || window.Pulse) return;
  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  var fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }), dayOf = function (t) { return fmt.format(new Date(t)); };
  function key() { var k = rd('dase_pulse_key', null); if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), function (b) { return (b % 36).toString(36); }).join(''); wr('dase_pulse_key', k); } return k; }
  function build() { // from this device's own activity log, the last 14 days
    var since = rd('dase_pulse_from', 0); if (!since) wr('dase_pulse_from', since = Date.now()); // worlds are counted from the version that also records a finish: before it, every world would look abandoned
    var from = Date.now() - 14 * 864e5, D = {}, W = ['bubbles', 'tiles', 'values', 'water', 'journey'];
    var day = function (t) { var k = dayOf(t); return D[k] || (D[k] = { o: 0, e: 0, f: 0, w: {}, a: {}, m: [0, 0, 0, 0], s: {}, h: Array(24).fill(0), p: [0, 0, 0, 0] }); }, world = function (t, w, i) { if (W.indexOf(w) < 0 || t < since) return; var d = day(t); (d.w[w] || (d.w[w] = [0, 0]))[i]++; };
    var SC = ['worlds', 'mirror', 'nbz', 'gate', 'panel', 'dock', 'acct', 'cw', 'fb', 'jl'], hr = function (t) { return +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', hourCycle: 'h23' }).format(new Date(t)); };
    var scr = function (t, k, ms) { var d = day(t), x = d.s[k] || (d.s[k] = [0, 0]); x[0]++; x[1] += Math.min(3600, Math.round((+ms || 0) / 1000)); };
    var all = DS.logAll().filter(function (e) { return e && e.t > from; }).sort(function (a, b) { return a.t - b.t; }), V = null, lastT = 0;
    all.forEach(function (e) { // a visit: everything with no break of half an hour. How far did it go: came, entered a world, finished, went on to another
      if (/^(sync_err|away)$/.test(e.ev)) return; var d; if (!V || e.t - lastT > 18e5) { d = day(e.t); V = { d: d, at: 0 }; d.p[0]++; d.h[hr(e.t)]++; } lastT = e.t; if (e.t < since) return;
      var inW = e.ev === 'world' || e.ev === 'lead_go' || e.ev === 'j_start', fin = e.ev === 'g_done' || (e.ev === 'j_end' && e.steps >= 4);
      if (inW && V.at === 0) { V.at = 1; V.d.p[1]++; } else if (fin && V.at < 2) { if (!V.at) V.d.p[1]++; V.at = 2; V.d.p[2]++; } else if (inW && V.at === 2) { V.at = 3; V.d.p[3]++; } });
    all.forEach(function (e) { var d = day(e.t);
      if (e.ev === 'app') d.o++; else if (e.ev === 'err') d.e++; else if (e.ev === 'ai') { if (!e.ok) d.f++; }
      else if (e.ev === 'world') world(e.t, e.g, 0); else if (e.ev === 'lead_go') { if (e.w !== 'journey') world(e.t, e.w, 0); }
      else if (e.ev === 'j_start') world(e.t, 'journey', 0); else if (e.ev === 'j_end') { if (e.steps >= 4) world(e.t, 'journey', 1); } else if (e.ev === 'g_done') world(e.t, e.g, 1);
      else if (e.ev === 'act') { var i = ['show', 'yes', 'later', 'never'].indexOf(e.a), id = String(e.id || ''); if (i >= 0 && /^[a-z0-9-]{2,24}$/.test(id)) (d.a[id] || (d.a[id] = [0, 0, 0, 0]))[i]++; }
      else if (e.ev === 'close') { if (SC.indexOf(e.s) >= 0) scr(e.t, e.s, e.ms); } else if (e.ev === 'stay') scr(e.t, e.s, e.ms);
      else if (e.ev === 'ix_say') d.m[{ yes: 0, no: 1, save: 2 }[e.a] || 0]++; else if (e.ev === 'ix_apply') { if (e.ok) d.m[3]++; } });
    Object.keys(D).forEach(function (k) { var s = D[k].s; if (s.home) { var o = 0; SC.forEach(function (x) { if (s[x]) o += s[x][1]; }); s.home[1] = Math.max(0, s.home[1] - o); } }); // what opens over the home screen is counted by itself
    return D;
  }
  var full = function () { return DS.isOwner() || localStorage.getItem('dase_tl_v') === '2'; };
  function ready() { // the days, with what DaSE knows today: how many things were confirmed in each area, and how many guesses wait
    var D = build(); if (!full()) { Object.keys(D).forEach(function (k) { delete D[k].s; delete D[k].h; delete D[k].p; }); return Promise.resolve(D); }
    if (!window.Know || !Know.map) return Promise.resolve(D);
    return Know.map().then(function (m) { var t = dayOf(Date.now()), g = 0, k = Know.AREAS.map(function (a) { g += m[a].guess.length; return m[a].known.length; }); if (D[t]) D[t].k = k.concat(g); return D; }, function () { return D; });
  }
  var may = function () { return DS.tl.get() === true || DS.isOwner(); }, busy = false;
  function post(b) { return fetch(CFG.ai + '/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  function send(force) {
    if (!CFG.ai || !CFG.hosted || busy) return Promise.resolve(false);
    if (!may()) { if (!rd('dase_pulse_on', false)) return Promise.resolve(false); return post({ key: key(), del: 1 }).then(function (r) { if (r.ok) wr('dase_pulse_on', false); return r.ok; }, function () { return false; }); }
    if (!force && Date.now() - rd('dase_pulse_at', 0) < 6e5) return Promise.resolve(false); busy = true; var u = navigator.userAgent;
    return ready().then(function (D) { return post({ key: key(), own: DS.isOwner() ? 1 : 0, v: CFG.version || '', plat: /android/i.test(u) ? 'android' : /iphone|ipad|ipod/i.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : 'desktop', days: D }); })
      .then(function (r) { if (r.ok) { wr('dase_pulse_at', Date.now()); wr('dase_pulse_on', true); } return r.ok; }, function () { return false; }).then(function (x) { busy = false; return x; });
  }
  if (!rd('dase_pulse_from', 0)) wr('dase_pulse_from', Date.now());
  setTimeout(function () { send(); }, 20000); setInterval(function () { if (!document.hidden) send(); }, 3e5);
  window.addEventListener('dase-log', function (e) { if (e.detail && e.detail.ev === 'consent') setTimeout(function () { send(true); }, 300); });
  window.Pulse = { send: send, build: build, ready: ready };
})();
