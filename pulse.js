/* DaSE|e — the pulse: a few numbers a day for the creator's room. Sent only by people who agreed to help (and by the creator himself).
   What is sent: how many times the app was opened, which worlds were entered and finished, faults, and answers to offers as counts.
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
    var day = function (t) { var k = dayOf(t); return D[k] || (D[k] = { o: 0, e: 0, f: 0, w: {}, a: {}, m: [0, 0, 0, 0] }); }, world = function (t, w, i) { if (W.indexOf(w) < 0 || t < since) return; var d = day(t); (d.w[w] || (d.w[w] = [0, 0]))[i]++; };
    DS.logAll().forEach(function (e) { if (!e || !(e.t > from)) return; var d = day(e.t);
      if (e.ev === 'app') d.o++; else if (e.ev === 'err') d.e++; else if (e.ev === 'ai') { if (!e.ok) d.f++; }
      else if (e.ev === 'world') world(e.t, e.g, 0); else if (e.ev === 'lead_go') { if (e.w !== 'journey') world(e.t, e.w, 0); }
      else if (e.ev === 'j_start') world(e.t, 'journey', 0); else if (e.ev === 'j_end') { if (e.steps >= 4) world(e.t, 'journey', 1); } else if (e.ev === 'g_done') world(e.t, e.g, 1);
      else if (e.ev === 'act') { var i = ['show', 'yes', 'later', 'never'].indexOf(e.a), id = String(e.id || ''); if (i >= 0 && /^[a-z0-9-]{2,24}$/.test(id)) (d.a[id] || (d.a[id] = [0, 0, 0, 0]))[i]++; }
      else if (e.ev === 'ix_say') d.m[{ yes: 0, no: 1, save: 2 }[e.a] || 0]++; else if (e.ev === 'ix_apply') { if (e.ok) d.m[3]++; } });
    return D;
  }
  var may = function () { return DS.tl.get() === true || DS.isOwner(); }, busy = false;
  function post(b) { return fetch(CFG.ai + '/pulse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  function send(force) {
    if (!CFG.ai || !CFG.hosted || busy) return Promise.resolve(false);
    if (!may()) { if (!rd('dase_pulse_on', false)) return Promise.resolve(false); return post({ key: key(), del: 1 }).then(function (r) { if (r.ok) wr('dase_pulse_on', false); return r.ok; }, function () { return false; }); }
    if (!force && Date.now() - rd('dase_pulse_at', 0) < 6e5) return Promise.resolve(false); busy = true; var u = navigator.userAgent;
    return post({ key: key(), own: DS.isOwner() ? 1 : 0, v: CFG.version || '', plat: /android/i.test(u) ? 'android' : /iphone|ipad|ipod/i.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : 'desktop', days: build() })
      .then(function (r) { if (r.ok) { wr('dase_pulse_at', Date.now()); wr('dase_pulse_on', true); } return r.ok; }, function () { return false; }).then(function (x) { busy = false; return x; });
  }
  if (!rd('dase_pulse_from', 0)) wr('dase_pulse_from', Date.now());
  setTimeout(function () { send(); }, 20000); setInterval(function () { if (!document.hidden) send(); }, 3e5);
  window.addEventListener('dase-log', function (e) { if (e.detail && e.detail.ev === 'consent') setTimeout(function () { send(true); }, 300); });
  window.Pulse = { send: send, build: build };
})();
