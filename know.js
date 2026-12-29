/* DaSE|e knowledge store: what DaSE knows, where it came from, and what the user said about it.
   Layers:
     0 raw      - an AI's answer exactly as it arrived. Stays on this device only.
     1 events   - append only: "an AI claimed", "a game hinted", "the user said". The single source of truth.
     2 cards    - one card per thing. Always rebuilt from the events, never edited by hand.
     3 context  - a small pack picked for one task. The only layer a page may hand to an AI.
   Rules in code: an AI's claim is a hypothesis; a game choice is a hint; only the user's answer is knowledge.
   Sensitive cards leave in a context only when asked for by name. Intimate ones never do, and are never synced.
   Merging two devices = joining their events. Unknown fields are kept, so a richer question later loses nothing. */
(function (G) {
  'use strict';
  if (G.Know) return;
  var DB = 'dase_know', VER = 1, DAY = 864e5, db = null, mem = null;
  var STORES = { events: 'id', cards: 'id', snaps: 'id' };
  var now = function () { return Date.now(); };
  var hash = function (s) { var a = 5381, b = 52711; s = String(s); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36); };
  var dev = function () { try { return JSON.parse(localStorage.getItem('dase_dev')) || 'x'; } catch (_) { return 'x'; } };
  var seq = 0, uid = function () { return dev() + '-' + now().toString(36) + '-' + (++seq) + Math.random().toString(36).slice(2, 6); };
  var str = function (x, n) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n || 400); };
  var words = function (s) { return str(s, 600).replace(/[^\u0590-\u05FFa-zA-Z0-9\u0400-\u04FF ]/g, ' ').toLowerCase().split(/\s+/).map(function (w) { return w.length > 3 ? w.replace(/^[הוב]/, '') : w; }).filter(function (w) { return w.length > 1 || /\d/.test(w); }); };
  var sim = function (a, b) { var A = new Set(words(a)), B = new Set(words(b)), n = 0; if (!A.size || !B.size) return 0; A.forEach(function (w) { if (B.has(w)) n++; }); return n / (A.size + B.size - n); };
  var norm = function (s) { return words(s).sort().join(' '); };
  var cardId = function (kind, name) { return 'k' + hash(kind + '|' + (norm(name) || str(name))); };

  // ---------- storage ----------
  function open() {
    if (db || mem) return Promise.resolve();
    return new Promise(function (ok) {
      var fall = function () { if (!db && !mem) mem = { events: new Map(), cards: new Map(), snaps: new Map() }; ok(); };
      try {
        var r = G.indexedDB.open(DB, VER);
        r.onupgradeneeded = function () { Object.keys(STORES).forEach(function (s) { if (!r.result.objectStoreNames.contains(s)) { var o = r.result.createObjectStore(s, { keyPath: STORES[s] }); if (s === 'events') { o.createIndex('card', 'card'); o.createIndex('snap', 'snap'); } } }); };
        r.onsuccess = function () { db = r.result; db.onversionchange = function () { db.close(); db = null; }; ok(); };
        r.onerror = fall; r.onblocked = fall;
      } catch (_) { fall(); }
    });
  }
  function tx(mode, stores, fn) { // one transaction: everything in it is saved, or nothing is
    return open().then(function () {
      if (mem) { var o = {}; stores.forEach(function (s) { o[s] = { put: function (x) { mem[s].set(x.id, x); }, delete: function (k) { mem[s].delete(k); }, clear: function () { mem[s].clear(); } }; }); fn(o); return; }
      return new Promise(function (ok, no) {
        var t = db.transaction(stores, mode), o = {}; stores.forEach(function (s) { o[s] = t.objectStore(s); });
        t.oncomplete = function () { ok(); }; t.onerror = t.onabort = function () { no(t.error || new Error('know: not saved')); };
        try { fn(o); } catch (e) { t.abort(); no(e); }
      });
    });
  }
  function all(store) {
    return open().then(function () {
      if (mem) return Array.from(mem[store].values());
      return new Promise(function (ok, no) { var q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; });
    });
  }
  var LOCK = Promise.resolve();
  function serial(fn) { var p = LOCK.then(fn, fn); LOCK = p.catch(function () {}); return p; }

  // ---------- events -> cards (pure, so every device reaches the same result) ----------
  // what the user asked to forget stays forgotten. Only the user can bring it back, by writing it again
  function graves(events) {
    var d = {}, back = {};
    events.forEach(function (e) { if (e.type === 'forget') d[e.card] = Math.max(d[e.card] || 0, e.t); });
    events.forEach(function (e) { if (e.type === 'claim' && d[e.card] && e.t > d[e.card] && e.data && e.data.ai === 'me') back[e.card] = 1; });
    return { shut: function (id) { return !!d[id] && !back[id]; }, dead: function (e) { return e.type !== 'forget' && !!d[e.card] && (!back[e.card] || e.t <= d[e.card]); } };
  }
  function build(events) {
    var cards = {}, g = graves(events);
    events.slice().sort(function (a, b) { return (b.type === 'claim') - (a.type === 'claim') || a.t - b.t || (a.id < b.id ? -1 : 1); }).forEach(function (e) {
      if (!e.card || e.type === 'forget' || g.dead(e)) return;
      var c = cards[e.card], d = e.data || {};
      if (!c) { if (e.type !== 'claim') return; c = cards[e.card] = { id: e.card, kind: d.kind, name: d.name, text: '', state: 'hyp', first: e.t, last: e.t, claims: [], hints: [], says: [], sensitive: false, intimate: false, about: 'me', when: '', maybe: d.maybe || [] }; }
      c.last = Math.max(c.last, e.t);
      if (e.type === 'claim') {
        c.claims.push({ ev: e.id, snap: e.snap, ai: d.ai, t: e.t, value: d.value, conf: d.conf, origin: d.origin, quote: d.quote, said_at: d.said_at, link: d.link });
        c.sensitive = c.sensitive || !!d.sensitive; c.intimate = c.intimate || !!d.intimate;
        if (d.about && d.about !== 'me') c.about = d.about; if (d.when) c.when = d.when;
        if (d.area) c.area = d.area; ['text', 'evidence', 'falsifier', 'trigger', 'cost', 'cat', 'topic', 'a', 'b', 'extra'].forEach(function (k) { if (!c[k] && d[k]) c[k] = d[k]; });
      } else if (e.type === 'hint') c.hints.push({ ev: e.id, t: e.t, world: d.world, ref: d.ref, dir: d.dir === -1 ? -1 : 1 });
      else if (e.type === 'say') { c.says.push({ t: e.t, a: d.a, text: d.text || '', value: d.value }); }
    });
    return Object.keys(cards).map(function (k) { return judge(cards[k]); });
  }
  function judge(c) {
    var ais = new Set(c.claims.map(function (x) { return x.ai; }).filter(function (a) { return a !== 'games' && a !== 'me'; })).size, plus = c.hints.filter(function (h) { return h.dir > 0; }), minus = c.hints.filter(function (h) { return h.dir < 0; });
    var days = new Set(plus.map(function (h) { return Math.floor(h.t / DAY); })).size, last = c.says[c.says.length - 1];
    var vals = c.claims.map(function (x) { return x.value; }).filter(function (v) { return v != null; });
    c.value = vals.length ? Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : null;
    c.spread = vals.length > 1 ? Math.max.apply(null, vals) - Math.min.apply(null, vals) : 0; // how much the AIs disagree
    c.ais = ais; c.days = days; c.plus = plus.length; c.minus = minus.length;
    c.state = days >= 2 || ais >= 2 ? 'repeat' : 'hyp';
    if (minus.length > plus.length) c.state = 'hyp';
    if (last) {
      c.state = { yes: 'known', edit: 'fixed', no: 'wrong', past: 'past', unsure: c.state }[last.a] || c.state;
      if (last.a === 'edit') { if (last.text) c.name = last.text; if (last.value != null) c.value = last.value; }
      c.said = last.t; c.against = minus.filter(function (h) { return h.t > last.t; }).length; // what happened since the user answered
    }
    return c;
  }
  var isKnown = function (c) { return c.state === 'known' || c.state === 'fixed'; };
  var recheck = function (c, t) { return isKnown(c) && (c.against >= 3 || (t || now()) - c.said > 180 * DAY); };

  function add(evs, snap) { // save new events, then rebuild the cards in the same transaction
    return all('events').then(function (old) {
      var have = new Set(old.map(function (e) { return e.id; })), fresh = evs.filter(function (e) { if (have.has(e.id)) return false; have.add(e.id); return true; });
      if (!fresh.length && !snap) return 0;
      var cs = build(old.concat(fresh));
      return tx('readwrite', ['events', 'cards', 'snaps'], function (s) { fresh.forEach(function (e) { s.events.put(e); }); if (snap) s.snaps.put(snap); s.cards.clear(); cs.forEach(function (c) { s.cards.put(c); }); }).then(function () { return fresh.length; });
    });
  }

  // ---------- an AI's answer -> claims. Reads baseline v2 and v3 ----------
  var KNOWN = 'id key name value origin source confidence sensitive intimate category evidence quote said_at link trigger shadow_cost falsifier same_as pole_a pole_b current_lean why topic status blocker text about when level'.split(' ');
  function claims(j) {
    var out = [], put = function (kind, x, name, o) {
      name = str(name, 90); if (!name) return; var extra = {}; Object.keys(x).forEach(function (k) { if (KNOWN.indexOf(k) < 0 && x[k] != null && x[k] !== '') extra[k] = x[k]; });
      var num = function (v) { v = +v; return isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null; };
      out.push(Object.assign({ kind: kind, name: name, text: str(x.text), value: null, conf: Math.max(1, Math.min(3, Math.round(+x.confidence || 1))), origin: str(x.origin, 12), source: str(x.source, 12), topic: str(x.topic && kind !== 'loop' ? x.topic : '', 30),
        quote: str(x.quote, 200), said_at: str(x.said_at, 20), link: /^https:\/\//.test(x.link || '') ? str(x.link, 300) : '', evidence: str(x.evidence || x.why), falsifier: str(x.falsifier), trigger: str(x.trigger), cost: str(x.shadow_cost), cat: str(x.category, 20),
        when: /^(now|past|unknown)$/.test(x.when) ? x.when : '', about: str(x.about, 30) || 'me', sensitive: !!x.sensitive, intimate: !!x.intimate, same: str(x.same_as, 40), extra: Object.keys(extra).length ? extra : null }, o ? o(num) : {}));
    };
    var arr = function (k) { return Array.isArray(j[k]) ? j[k].filter(function (x) { return x && typeof x === 'object'; }) : []; };
    arr('facts').forEach(function (x) { put('fact', x, x.key || x.value, function () { return { text: str(x.value) }; }); });
    arr('patterns').forEach(function (x) { put('pattern', x, x.name, function (n) { return { value: x.value == null ? null : n(x.value) }; }); });
    arr('tensions').forEach(function (x) { if (x.pole_a && x.pole_b) put('tension', x, x.pole_a + ' ↔ ' + x.pole_b, function (n) { return { a: str(x.pole_a, 60), b: str(x.pole_b, 60), value: x.current_lean == null ? null : n(x.current_lean) }; }); });
    arr('active_loops').forEach(function (x) { put('loop', x, x.topic, function () { return { evidence: str(x.blocker) }; }); });
    arr('interests').forEach(function (x) { put('interest', x, x.name); });
    arr('words').forEach(function (x) { put('word', x, x.name); });
    return out;
  }
  // meta = {ai, req, at}. skip = indexes the user chose not to keep. Nothing here is knowledge yet.
  function ingest(j, meta, skip) {
    meta = meta || {}; skip = skip || [];
    return serial(function () {
      var list = claims(j), raw = JSON.stringify(j), ai = str(meta.ai, 40) || 'AI', at = meta.at || now(), sid = 's' + hash(ai + '|' + raw);
      return Promise.all([all('events'), all('snaps')]).then(function (r) {
        if (r[1].some(function (s) { return s.id === sid; })) return { snap: sid, dup: true, added: 0, merged: 0 };
        var cards = build(r[0]), gone = graves(r[0]), res = { snap: sid, dup: false, added: 0, merged: 0, blocked: 0, unsure: 0 }, evs = [];
        list.forEach(function (c, i) {
          if (skip.indexOf(i) >= 0) return;
          var id = cardId(c.kind, c.name), hit = cards.find(function (k) { return k.id === c.same || k.id === id; }), maybe = [];
          if (gone.shut(id)) { res.blocked++; return; } // the user asked to forget this: it does not come back by itself
          if (!hit) cards.forEach(function (k) { if (k.kind !== c.kind) return; var s = sim(k.name, c.name); if (s >= .75 && !hit) hit = k; else if (s >= .4) maybe.push(k.id); });
          if (hit) { res.merged++; id = hit.id; } else { res.added++; if (maybe.length) res.unsure++; cards.push({ id: id, kind: c.kind, name: c.name }); }
          delete c.same; c.ai = ai; if (maybe.length && !hit) c.maybe = maybe.slice(0, 3);
          evs.push({ id: sid + '.' + i, t: at, type: 'claim', card: id, snap: sid, data: c });
        });
        return add(evs, { id: sid, ai: ai, at: at, req: str(meta.req, 30), n: list.length, bytes: raw.length, raw: skip.length || res.blocked ? null : raw }).then(function () { return res; }); // something was refused or forgotten: the raw copy is not kept
      });
    });
  }
  // ---------- what happens afterwards ----------
  var KS = 'dase_know_sync', LS = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  function put(k, v) { try { if (G.DS && G.DS.set) G.DS.set(k, v); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  // what the user said is kept twice: in the store, and in a short list that syncs to the user's own Drive with the rest
  function told(evs) { var d = LS(KS, null), l = (d && d.events) || []; var dead = {}; evs.forEach(function (e) { if (e.type === 'forget') dead[e.card] = 1; }); put(KS, { events: l.filter(function (e) { return !dead[e.card]; }).concat(evs).slice(-1500) }); return evs; }
  function say(card, a, o) { if (['yes', 'no', 'edit', 'past', 'unsure'].indexOf(a) < 0) return Promise.reject(new Error('know: bad answer')); o = o || {}; return serial(function () { return add(told([{ id: uid(), t: now(), type: 'say', card: card, data: { a: a, text: str(o.text, 160), value: o.value } }])).then(noWords); }); }
  function hint(card, world, ref, dir) { return serial(function () { return add([{ id: uid(), t: now(), type: 'hint', card: card, data: { world: str(world, 20), ref: str(ref, 60), dir: dir === -1 ? -1 : 1 } }]); }); }
  function own(kind, name, o) { o = o || {}; var id = cardId(kind, name), t = now(); return serial(function () { return add(told([{ id: uid(), t: t, type: 'claim', card: id, data: Object.assign({ kind: kind, name: str(name, 90), ai: 'me', origin: 'explicit', conf: 3 }, o) }, { id: uid(), t: t + 1, type: 'say', card: id, data: { a: 'yes' } }])).then(function () { return id; }); }); }
  function forget(card) { // really removes the words: its events and the raw answers that held it. Only the empty id stays, so it does not return.
    return serial(function () {
      return Promise.all([all('events'), all('snaps')]).then(function (r) {
        var mine = r[0].filter(function (e) { return e.card === card; }), hit = new Set(mine.map(function (e) { return e.snap; }).filter(Boolean)), f = { id: uid(), t: now(), type: 'forget', card: card }; told([f]);
        var rest = r[0].filter(function (e) { return e.card !== card; }).concat(f), cs = build(rest);
        return tx('readwrite', ['events', 'cards', 'snaps'], function (s) { mine.forEach(function (e) { s.events.delete(e.id); }); s.events.put(f); r[1].forEach(function (x) { if (hit.has(x.id) && x.raw) s.snaps.put(Object.assign({}, x, { raw: null })); }); s.cards.clear(); cs.forEach(function (c) { s.cards.put(c); }); });
      });
    });
  }
  function wipe() { SIG = ''; return serial(function () { return tx('readwrite', ['events', 'cards', 'snaps'], function (s) { s.events.clear(); s.cards.clear(); s.snaps.clear(); }); }); }

  // ---------- reading ----------
  function cards(f) { return all('cards').then(function (l) { return f ? l.filter(f) : l; }); }
  function where(id) { // the way back to the source
    return Promise.all([all('events'), all('snaps')]).then(function (r) { var sn = new Map(r[1].map(function (s) { return [s.id, s]; }));
      return r[0].filter(function (e) { return e.card === id && e.type !== 'forget'; }).sort(function (a, b) { return a.t - b.t; }).map(function (e) { var s = sn.get(e.snap), d = e.data || {}; return { t: e.t, type: e.type, ai: d.ai || '', quote: d.quote || '', said_at: d.said_at || '', link: d.link || '', world: d.world || '', a: d.a || '', asked: s ? s.at : null }; }); });
  }
  function toAsk(max) { // at most 3 open guesses at a time: first what games can test, then what repeats
    return cards(function (c) { return ((c.state === 'hyp' || c.state === 'repeat') && !c.says.length || recheck(c)) && !c.sensitive && !c.intimate && c.about === 'me' && c.kind !== 'fact'; })
      .then(function (l) { var w = function (c) { return (c.state === 'repeat' ? 4 : 0) + (c.falsifier ? 2 : 0) + (c.spread > 30 ? 2 : 0) + Math.min(3, c.plus + c.minus); }; return l.sort(function (a, b) { return w(b) - w(a) || a.first - b.first || (a.id < b.id ? -1 : 1); }).slice(0, Math.min(3, max || 3)); });
  }
  // the pack for one task. o = {max, sensitive:[ids the user approved now]}. Returns short lines and the ids behind them.
  function context(o) {
    o = o || {}; var okS = new Set(o.sensitive || []);
    return cards(function (c) { return !c.intimate && c.about === 'me' && c.state !== 'wrong' && c.state !== 'past' && (!c.sensitive || okS.has(c.id)); }).then(function (l) {
      var rank = function (c) { return isKnown(c) ? 0 : c.state === 'repeat' ? 1 : 2; };
      l.sort(function (a, b) { return rank(a) - rank(b) || b.last - a.last || (a.id < b.id ? -1 : 1); }); l = l.slice(0, o.max || 12);
      return { ids: l.map(function (c) { return c.id; }), known: l.filter(isKnown).map(line), guess: l.filter(function (c) { return !isKnown(c); }).map(line) }; });
  }
  var line = function (c) { return c.name + (c.text && c.text !== c.name && c.state !== 'fixed' ? ': ' + c.text.slice(0, 120) : ''); };
  function compare(a, b) { // two answers over time. "missing" means it was not said again, not that it stopped being true
    return all('events').then(function (ev) {
      var of = function (s) { var m = new Map(); ev.forEach(function (e) { if (e.snap === s && e.type === 'claim') m.set(e.card, e.data); }); return m; }, A = of(a), B = of(b), r = { fresh: [], missing: [], moved: [], same: [] };
      B.forEach(function (d, id) { var p = A.get(id); if (!p) r.fresh.push(id); else if (p.value != null && d.value != null && Math.abs(p.value - d.value) >= 15) r.moved.push({ id: id, from: p.value, to: d.value }); else r.same.push(id); });
      A.forEach(function (_, id) { if (!B.has(id)) r.missing.push(id); }); return r; });
  }
  function snaps() { return all('snaps').then(function (l) { return l.sort(function (a, b) { return a.at - b.at; }).map(function (s) { return { id: s.id, ai: s.ai, at: s.at, req: s.req, n: s.n, bytes: s.bytes, raw: !!s.raw }; }); }); }

  // ---------- between devices ----------
  function out() { return Promise.all([all('events'), all('cards')]).then(function (r) { var no = new Set(r[1].filter(function (c) { return c.intimate; }).map(function (c) { return c.id; })); return { v: 1, events: r[0].filter(function (e) { return !no.has(e.card) && !/^[mg]\./.test(e.id); }) }; }); }
  function join(doc) {
    var ok = function (e) { return e && typeof e.id === 'string' && typeof e.card === 'string' && isFinite(e.t) && /^(claim|hint|say|forget)$/.test(e.type); };
    var evs = ((doc && doc.events) || []).filter(ok);
    return serial(function () { return all('events').then(function (old) { var g = graves(old.concat(evs)); return add(evs.filter(function (e) { return !g.dead(e); })); }); })
      .then(function (n) { // a "forget" from another device clears the words here too
        return serial(function () { return Promise.all([all('events'), all('snaps')]).then(function (r) { var g = graves(r[0]), rm = r[0].filter(g.dead); if (!rm.length) return n; var hit = new Set(rm.map(function (e) { return e.snap; }));
          return tx('readwrite', ['events', 'snaps'], function (s) { rm.forEach(function (e) { s.events.delete(e.id); }); r[1].forEach(function (x) { if (hit.has(x.id) && x.raw) s.snaps.put(Object.assign({}, x, { raw: null })); }); }).then(function () { return n; }); }); }); });
  }
  // ---------- what already exists is read, never changed: the mirror (m.) and the finished games (g.) ----------
  // Their events are rebuilt from the source each time, so a correction or a deletion there is a correction here.
  // A choice in "what is not for sale" and in the private area never gets here.
  function mirrorEvents(p) {
    var evs = [], K = { fact: 1, pattern: 1, tension: 1, loop: 1 };
    ((p && p.items) || []).forEach(function (x) {
      if (!x || !K[x.kind] || !x.name) return; var id = cardId(x.kind, x.name), t = +x.t || 1, src = x.src && x.src.length ? x.src : [{ ai: 'AI' }];
      src.forEach(function (s, i) { evs.push({ id: 'm.' + x.id + '.' + i, t: t, type: 'claim', card: id, data: { kind: x.kind, name: str(x.name, 90), text: str(x.text), a: x.a, b: x.b, value: s.value == null ? (x.value == null ? null : x.value) : s.value, conf: s.conf || x.aiConf || 1, origin: s.origin || '', source: s.source || '', ai: s.ai || 'AI', evidence: str(x.evidence), falsifier: str(x.falsifier), trigger: str(x.trigger), cost: str(x.cost), cat: x.cat || '', sensitive: !!x.sensitive, about: 'me' } }); });
      var a = { confirmed: 'yes', corrected: 'edit', rejected: 'no' }[x.state];
      if (a) evs.push({ id: 'm.' + x.id + '.say', t: t + 1, type: 'say', card: id, data: { a: a, text: '', value: a === 'edit' ? x.value : undefined } });
    });
    // "how to talk to me" and "what annoys me", as the AIs already answered: guesses for the index
    ((p && p.dna) || []).forEach(function (x, i) {
      [['lens', 'what_works'], ['shut', 'what_annoys']].forEach(function (q) { pieces(x && x[q[1]]).forEach(function (w, k) { evs.push(ixEvent('m.dna.' + i + q[0] + k, 1, q[0], w, { ai: str(x.ai, 40) || 'AI', origin: 'inferred', conf: 2 })); }); });
    });
    return evs;
  }
  // ---------- the index: not who the person is, but how they see the world. Five places, each made of guesses until the person says so ----------
  var AREAS = ['lens', 'shut', 'belief', 'words', 'now'];
  var pieces = function (t) { return str(t, 600).replace(/[.]+$/, '').split(/\s*[,،;]\s*/).map(function (w) { return w.trim(); }).filter(function (w) { return w.length > 2 && w.length < 90; }).slice(0, 6); };
  var ixId = function (area, text) { return cardId('index:' + area, text); };
  function ixEvent(id, t, area, text, d) { return { id: id, t: t, type: 'claim', card: ixId(area, text), data: Object.assign({ kind: 'index', area: area, name: str(text, 160), about: 'me' }, d) }; }
  var areaOf = function (c) { return c.area || (c.kind === 'word' ? 'words' : c.kind === 'loop' ? 'now' : c.kind === 'pattern' && c.cat === 'thinking' ? 'lens' : ''); };
  function map() { // what is shown, and what is still missing
    return all('cards').then(function (l) {
      var m = {}, t = now(), rank = function (c) { return c.state === 'repeat' ? 0 : 1; };
      AREAS.forEach(function (a) { m[a] = { known: [], guess: [] }; });
      l.forEach(function (c) { var a = areaOf(c); if (!a || c.intimate || c.about !== 'me' || c.state === 'wrong' || c.state === 'past') return;
        if (a === 'words' && c.kind === 'word' && !isKnown(c) && c.plus < 3) return; // one or two choices in a game say nothing yet
        c.old = a === 'now' && t - Math.max(c.said || 0, c.last || 0) > 21 * DAY; if (c.old) return;
        (isKnown(c) ? m[a].known : m[a].guess).push(c); });
      AREAS.forEach(function (a) { m[a].known.sort(function (x, y) { return y.said - x.said || (x.id < y.id ? -1 : 1); }); m[a].guess.sort(function (x, y) { return rank(x) - rank(y) || y.last - x.last || (x.id < y.id ? -1 : 1); }); });
      return m; });
  }
  // what would sharpen the map most. Something waiting for the person's own answer is not a gap: they come before any AI
  function gap(done) {
    return map().then(function (m) {
      var best = null; done = done || {};
      AREAS.forEach(function (a, i) { var k = m[a].known.length, g = m[a].guess.length, s = !k && !g ? 3 : k && k < 3 && !g ? 2 : k >= 3 && !g ? 1 : 0; if (done[a] && now() - done[a] < 7 * DAY && (k || g)) s = 0;
        if (s && (!best || s > best.s)) best = { area: a, s: s, level: k ? 2 : 1, known: m[a].known.map(function (c) { return c.name; }).slice(0, 5) }; });
      if (best) { var top = AREAS.filter(function (a) { return a !== best.area && m[a].known.length; }).sort(function (x, y) { return m[y].known.length - m[x].known.length; })[0]; best.strong = top || ''; }
      return best; });
  }
  function keepRaw(raw, ai, req) { raw = String(raw || ''); var id = 'r' + hash(ai + raw); return serial(function () { return tx('readwrite', ['snaps'], function (s) { s.snaps.put({ id: id, ai: str(ai, 40) || 'AI', at: now(), req: str(req, 30), n: 0, bytes: raw.length, raw: raw.slice(0, 200000) }); }).then(function () { return id; }); }); } // the whole answer, as it arrived. This device only
  function learn(j, ai, snap) { // an AI's answer about one place in the index
    return serial(function () {
      var area = AREAS.indexOf(j && j.area) >= 0 ? j.area : null, t = now(), res = { added: 0, same: 0, past: 0 }; if (!area) return Promise.reject(new Error('area'));
      return all('events').then(function (old) {
        var g = graves(old), cs = build(old).filter(function (c) { return areaOf(c) === area; }), evs = [];
        (Array.isArray(j.items) ? j.items : []).slice(0, 5).forEach(function (x) { var w = str(x && x.text, 160), past = !!x && x.when === 'past'; if (w.length < 3) return; if (past) res.past++;
          var id = ixId(area, w), hit = cs.filter(function (c) { return c.id === id || sim(c.name, w) >= .75; })[0]; if (g.shut(id)) return; if (hit) { id = hit.id; res.same++; } else { res.added++; cs.push({ id: id, name: w, kind: 'index', area: area }); }
          evs.push({ id: 'x.' + hash(ai + '|' + area + '|' + w), t: t, type: 'claim', card: id, snap: snap || undefined, data: { kind: 'index', area: area, name: w, ai: str(ai, 40) || 'AI', origin: str(x.said, 12), conf: Math.max(1, Math.min(3, Math.round(+x.confidence || 1))), quote: str(x.quote, 200), said_at: str(x.said_at, 20), falsifier: str(x.falsifier), when: past ? 'past' : '', sensitive: !!x.sensitive, about: 'me' } }); });
        return add(told(evs)).then(function () { return res; }); }); });
  }
  function gameEvents(js) {
    var evs = [], seen = {};
    (Array.isArray(js) ? js : []).filter(function (j) { return j && j.id && j.game !== 'values'; }).sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); }).forEach(function (j) {
      var once = {}, t = +j.ts || 1;
      (j.steps || []).reduce(function (l, s) { return l.concat((s && s.picks) || [s && s.pick]); }, []).forEach(function (x) { // words marked together count one by one
        var w = str(x, 40); if (w.length < 2 || w.split(' ').length > 4) return; var id = cardId('word', w); if (once[id]) return; once[id] = 1;
        if (!seen[id]) { seen[id] = 1; evs.push({ id: 'g.' + id, t: t, type: 'claim', card: id, data: { kind: 'word', name: w, ai: 'games', origin: 'observed', conf: 1, about: 'me' } }); }
        evs.push({ id: 'g.' + id + '.' + str(j.id, 40), t: t, type: 'hint', card: id, data: { world: j.game || 'journey', ref: str(j.id, 40), dir: 1 } }); });
    });
    return evs;
  }
  var noWords = function (x) { return all('cards').then(function (l) { try { localStorage.setItem('dase_words_no', JSON.stringify(l.filter(function (c) { return c.kind === 'word' && c.state === 'wrong'; }).map(function (c) { return c.name; }))); } catch (_) {} return x; }); };
  var SIG = '';
  function sources(p, js, own) {
    return serial(function () {
      var evs = mirrorEvents(p).concat(gameEvents(js)), sig = hash(JSON.stringify([evs, own]));
      if (sig === SIG) return false;
      return all('events').then(function (old) {
        var der = function (e) { return /^[mg]\./.test(e.id); }, base = old.filter(function (e) { return !der(e); }), have = new Set(base.map(function (e) { return e.id; }));
        var ok = function (e) { return e && typeof e.id === 'string' && typeof e.card === 'string' && isFinite(e.t) && /^(claim|say|forget)$/.test(e.type) && !der(e); };
        var add2 = (own || []).filter(function (e) { return ok(e) && !have.has(e.id); }), every = base.concat(add2), g = graves(every);
        var live = every.concat(evs).filter(function (e) { return !g.dead(e); }), cs = build(live), keepId = new Set(live.map(function (e) { return e.id; })), oldBy = new Map(old.map(function (e) { return [e.id, JSON.stringify(e)]; }));
        return tx('readwrite', ['events', 'cards'], function (s) { old.forEach(function (e) { if (!keepId.has(e.id)) s.events.delete(e.id); }); live.forEach(function (e) { if (oldBy.get(e.id) !== JSON.stringify(e)) s.events.put(e); }); s.cards.clear(); cs.forEach(function (c) { s.cards.put(c); }); })
          .then(function () { SIG = sig; return true; }).then(noWords);
      });
    });
  }
  function refresh() { var d = LS(KS, null); return sources(LS('dase_profile_v1', null), LS('dase_journeys', []), (d && d.events) || []); }
  // one word to ask about: it came back in at least 3 games on 2 days, and the user never said anything about it
  function askWord() { return cards(function (c) { return c.kind === 'word' && c.state === 'repeat' && !c.says.length && c.plus >= 3; }).then(function (l) { return l.sort(function (a, b) { return b.days - a.days || b.plus - a.plus || (a.id < b.id ? -1 : 1); })[0] || null; }); }
  // what may go with a "where next" request: words the user said yes to; and, only if allowed, what the user confirmed in the mirror
  function forLead(mirror) { return cards(function (c) { return isKnown(c) && !c.sensitive && !c.intimate && c.about === 'me' && (c.kind === 'word' || (mirror && c.kind !== 'fact')); }).then(function (l) {
    l.sort(function (a, b) { return b.last - a.last || (a.id < b.id ? -1 : 1); }); var n = function (c) { return c.name; };
    return { words: l.filter(function (c) { return c.kind === 'word'; }).slice(0, 8).map(n), me: l.filter(function (c) { return c.kind !== 'word'; }).slice(0, 6).map(n) }; }); }
  function room() { // how much space there is, and a request that the browser will not clear it
    var s = G.navigator && G.navigator.storage; if (!s || !s.estimate) return Promise.resolve({ used: null, quota: null, kept: null, lasting: !mem });
    return open().then(function () { return Promise.all([s.estimate(), s.persisted ? s.persisted() : null]); }).then(function (r) { return { used: r[0].usage, quota: r[0].quota, kept: r[1], lasting: !mem }; });
  }
  function keep() { var s = G.navigator && G.navigator.storage; return s && s.persist ? s.persist() : Promise.resolve(false); }

  G.Know = { ingest: ingest, claims: claims, say: say, hint: hint, own: own, forget: forget, wipe: wipe, cards: cards, where: where, toAsk: toAsk, context: context, compare: compare, snaps: snaps, out: out, join: join, refresh: refresh, sources: sources, askWord: askWord, forLead: forLead, map: map, gap: gap, learn: learn, keepRaw: keepRaw, AREAS: AREAS, room: room, keep: keep, _build: build, _recheck: recheck };
})(typeof window !== 'undefined' ? window : globalThis);
