/* DaSE keep (0.2.28): nothing that was done is thrown away.
   localStorage is small, so the game records used to be cut to the newest 80. Here every record is copied to the browser's large
   storage (IndexedDB "dase_keep") first, and only a record that is confirmed there may leave the small one.
   This file only adds. It has no way to delete a record. It sends nothing: ds.js carries the records to the person's own Drive. */
(function () {
  'use strict';
  if (window.DKeep) return;
  var DBN = 'dase_keep', RAW = 'dase_games_raw', LSN = 80, db = null, last = Promise.resolve();
  var rd = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  function open() { return db || (db = new Promise(function (ok, no) { var q = indexedDB.open(DBN, 1); q.onupgradeneeded = function () { q.result.createObjectStore('r', { keyPath: 'k' }); }; q.onsuccess = function () { q.result.onversionchange = function () { q.result.close(); db = null; }; ok(q.result); }; q.onerror = function () { db = null; no(q.error); }; })); }
  var size = function (r) { var d = r.data || {}, e = d.events || (d.v12 || {}).events; return Array.isArray(e) ? e.length : 0; };
  function join(o, n) { // two versions of one record: what one of them has and the other lacks, stays
    if (!o) return n; var a = o.data || {}, b = n.data || {}, out = Object.assign({}, (n.t || 0) >= (o.t || 0) ? n : o);
    if (n.kind === 'bubbles_v12') { // arrives in pieces
      var ev = {}, ob = {}; [a, b].forEach(function (x) { (x.events || []).forEach(function (e) { ev[e.event_id || JSON.stringify(e)] = e; }); var O = x.objects || {}; (Array.isArray(O) ? O : Object.keys(O).map(function (k) { return O[k]; })).forEach(function (v) { ob[v.instance_id] = Object.assign({}, ob[v.instance_id], v); }); });
      out.data = Object.assign({}, a, b, { events: Object.keys(ev).map(function (k) { return ev[k]; }).sort(function (x, y) { return (x.seq || 0) - (y.seq || 0); }), objects: ob });
      if (a.session && b.session && (a.session.last_heartbeat_utc_ms || 0) > (b.session.last_heartbeat_utc_ms || 0)) out.data.session = a.session; return out; }
    if (n.kind === 'log') { var s = {}, l = []; (a.events || []).concat(b.events || []).forEach(function (e) { var k = JSON.stringify(e); if (!s[k]) { s[k] = 1; l.push(e); } }); out.data = { events: l.sort(function (x, y) { return x.t - y.t; }) }; return out; }
    if (n.kind === 'lines') { var q = {}, m = []; (b.items || []).concat(a.items || []).forEach(function (e) { var k = JSON.stringify(e); if (!q[k]) { q[k] = 1; m.push(e); } }); out.data = Object.assign({}, b, { items: m }); return out; }
    return size(o) > size(n) ? o : out; }
  function put(list) { list = (Array.isArray(list) ? list : [list]).filter(function (r) { return r && r.id && r.kind; }); if (!list.length) return Promise.resolve(0);
    var run = function () { return open().then(function (d) { return new Promise(function (ok, no) { var n = 0, t = d.transaction('r', 'readwrite'), s = t.objectStore('r');
      list.forEach(function (r) { var k = r.kind + '|' + r.id, g = s.get(k); g.onsuccess = function () { var o = g.result, x = join(o, r), b = Object.assign({ k: k }, x, { k: k }); if (o && JSON.stringify(o.data) === JSON.stringify(b.data)) return; if (o && b.t === o.t) b.t = Math.max(Date.now(), (o.t || 0) + 1); if (!o) b.t = b.t || Date.now(); s.put(b); n++; }; });
      t.oncomplete = function () { if (n) wr('dase_keep_n', (+rd('dase_keep_n', 0) || 0) + n); ok(n); }; t.onerror = t.onabort = function () { no(t.error || new Error('keep')); }; }); }); };
    return last = last.then(run, run); }
  // the movement records (trace.js) are many, so they are read apart, from a given day on
  function traces(from) { return read(IDBKeyRange.bound('trace|' + (from || ''), 'trace|\uffff')); }
  function all() { return Promise.all([read(IDBKeyRange.upperBound('trace|', true)), read(IDBKeyRange.lowerBound('trace|\uffff', true))]).then(function (x) { return x[0].concat(x[1]); }); }
  function read(range) { return open().then(function (d) { return new Promise(function (ok, no) { var q = d.transaction('r').objectStore('r').getAll(range); q.onsuccess = function () { ok(q.result.map(function (r) { var x = Object.assign({}, r); delete x.k; return x; })); }; q.onerror = function () { no(q.error); }; }); }); }
  // the small storage: copy everything over, and only then let the oldest go from it
  function mirror(to) { to = to || LSN; var a = rd(RAW, []); return put(a).then(function () { if (a.length <= to) return; return all().then(function (l) { var have = {}; l.forEach(function (r) { have[r.kind + '|' + r.id] = 1; }); var now = rd(RAW, []), cut = now.length - to, i = 0;
    wr(RAW, now.filter(function (r) { if (i < cut && have[r.kind + '|' + r.id]) { i++; return false; } return true; })); }); }); }
  var day = function (t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  // the other lists that have a ceiling: they are copied long before they reach it
  function gather() { var out = [], days = {}, push = function (kind, id, game, t, data) { out.push({ kind: kind, id: String(id), game: game, t: t || Date.now(), data: data }); };
    rd('dase_log', []).forEach(function (e) { var k = day(e.t); (days[k] || (days[k] = [])).push(e); }); Object.keys(days).forEach(function (k) { push('log', k, 'site', days[k][days[k].length - 1].t, { events: days[k] }); });
    rd('dase_journeys', []).forEach(function (j) { if (j && j.id) push('journey', j.id, j.game || 'journey', j.up || j.ts, Object.assign({}, j, j.private ? { private: true } : {})); });
    [['dase_water_sessions', 'water'], ['dase_liquid_baselines_v1', 'water_base']].forEach(function (w) { rd(w[0], []).forEach(function (x) { if (x && x.id) push(w[1], x.id, 'water', Date.parse(x.createdAt) || Date.now(), x); }); });
    [['dase_glow_v1', 'glow'], ['dase_nbz_v1', 'nbz']].forEach(function (w) { var x = rd(w[0], null); if (x && Array.isArray(x.log) && x.log.length) push('lines', w[1], 'site', x.log[0].t || x.log[0].ts, { items: x.log }); });
    var b = rd('dase_ball', null); if (b) push('ball', day(Date.now()), 'ball', Date.now(), { tr: b.tr || {}, lk: b.lk || {}, ses: b.ses || [], ans: b.ans || {}, mixes: b.mixes || [], places: b.places || [] });
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('bub_dl_s_') !== 0) continue; var s = rd(k, null); if (s && s.session && s.events) push('bubbles_v12', s.session.session_id, 'bubbles', s.session.ended_utc_ms || s.session.last_heartbeat_utc_ms || s.session.started_utc_ms, { session: s.session, objects: s.objects, events: s.events }); }
    return mirror().then(function () { return put(out); }); }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (_) {}
  window.DKeep = { put: put, all: all, traces: traces, mirror: mirror, gather: gather, join: join };
})();
