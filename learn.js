/* DaSE|e — learning the person, on the person's own device (0.2.26). Only the owner for now.
   One small thing: before every pick in a journey she writes down what she thinks will be picked, and later checks herself.
   She learns only from this person. Nothing is compared to anyone, nothing here is sent to the server or to the AI, and for now nothing here changes what is offered.
   The prediction is stored in the journey before the pick (J.seal), and moves to the step itself after it (step.pr). It is never shown during the journey.
   k: by the kind of phrase (feeling, thing, opening, connection). s: by the place on the screen only, the rival she must beat, because a hand can have a favourite corner. */
(function () {
  'use strict';
  if (window.Learn) return;
  var CK = 'dase_learn_sync', NEED = 5, LN3 = Math.log(3); // 5 journeys at least, and three to one for or against
  var rd = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var own = function () { try { return !!(window.DS && DS.isOwner()); } catch (_) { return false; } };
  var on = function (k) { return own() && !(rd(CK, {}).off || {})[k]; };
  function set(k, v) { var c = rd(CK, {}), off = Object.assign({}, c.off); if (v) delete off[k]; else off[k] = 1; DS.set(CK, JSON.stringify(Object.assign({}, c, { t: Date.now(), off: off }))); DS.log('learn_set', { k: k, on: v ? 1 : 0 }); }
  var words = function () { return rd('dase_journeys', []).filter(function (j) { return j && !j.kind && !j.private && Array.isArray(j.steps); }); };
  // only journeys whose order was mixed: before that, the kind and the place were the same thing
  function past(J) { var out = []; words().filter(function (j) { return j.mem === 1 && j.id !== J.id; }).concat([J]).forEach(function (j) { var K = j.kinds || {}; j.steps.forEach(function (s) { var o = s.options || [], c = o.indexOf(s.pick), ks = o.map(function (x) { return K[x]; }); if (s.src === 'ai' && c >= 0 && ks.every(Boolean)) out.push({ ks: ks, c: c }); }); }); return out; }
  function share(keys, hist, of) { // how often each was taken, out of how often it could have been. The 2 keeps a few picks from deciding everything
    var off = {}, got = {}; hist.forEach(function (h) { var l = of(h); l.forEach(function (k, i) { off[k] = (off[k] || 0) + 1 / l.length; if (i === h.c) got[k] = (got[k] || 0) + 1; }); });
    var w = keys.map(function (k) { return ((got[k] || 0) + 2) / ((off[k] || 0) + 2); }), t = w.reduce(function (a, b) { return a + b; }, 0); return w.map(function (x) { return +(x / t).toFixed(4); }); }
  function seal(J) { // called when the options are ready and before they can be touched
    try { delete J.seal; if (!on('predict') || J.src !== 'ai') return; var ks = J.opts.map(function (o) { return J.kinds[o]; }); if (ks.length < 3 || !ks.every(Boolean)) return;
      var h = past(J), pl = function (l) { return l.map(function (_, i) { return 'p' + i; }); };
      J.seal = { v: 1, n: J.steps.length + 1, of: h.length, k: share(ks, h, function (x) { return x.ks; }), s: share(pl(ks), h, function (x) { return pl(x.ks); }) }; } catch (_) {} }
  function pull(J) { var p = J.seal; delete J.seal; return p && p.n === J.steps.length + 1 ? { pr: { v: p.v, of: p.of, k: p.k, s: p.s } } : {}; }
  // how she is doing. Counted only from what was written down before the pick
  function judge() { var js = 0, n = 0, a = 0, b = 0; words().forEach(function (j) { var m = 0; j.steps.forEach(function (s) { var p = s.pr, c = (s.options || []).indexOf(s.pick); if (!p || !p.k || !(p.k[c] > 0) || !(p.s[c] > 0)) return; m++; n++; a += Math.log(p.k[c] * p.k.length); b += Math.log(p.s[c] * p.s.length); }); if (m > 1) js++; });
    return { journeys: js, picks: n, kind: a, place: b, left: Math.max(0, NEED - js), is: js < NEED ? 'early' : a <= -LN3 ? 'no' : a < LN3 ? 'open' : b >= a ? 'place' : 'yes' }; }
  function links() { var n = 0, got = 0, ex = 0; words().forEach(function (j) { j.steps.forEach(function (s) { if (!s.link) return; n++; ex += 1 / Math.max(1, (s.options || []).length); if (s.linked) got++; }); }); return { n: n, got: got, ex: ex }; }
  // ---------- the day after: one question, and once more if it was not answered ----------
  var day = function (t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  function due() { if (!on('next')) return null; var now = Date.now(), l = words().filter(function (j) { var d = Math.round((day(now) - day(j.ts || 0)) / 864e5); return d >= 1 && d <= 3 && j.steps.length >= 3; }).sort(function (a, b) { return b.ts - a.ts; })[0]; // the last journey from before today
    return l && (!l.after || (l.after.a == null && (l.after.n || 1) < 2)) && now - l.ts > 6 * 36e5 ? l : null; }
  function write(id, a) { var l = rd('dase_journeys', []), j = l.filter(function (x) { return x && x.id === id; })[0]; if (!j) return; j.after = { at: Date.now(), a: a, n: ((j.after && (j.after.n || 1)) || 0) + (a === null ? 1 : 0) }; if (j.up) j.up = Date.now(); DS.set('dase_journeys', JSON.stringify(l)); }
  function ask(box, busy, then) { var j = due(); if (!j || busy() || box.children.length) return false;
    box.innerHTML = '<p id="lnQ" style="flex-basis:100%;text-align:center;margin:0 0 2px">נשאר איתך משהו מהמסע "' + esc(String(j.start || '').slice(0, 40)) + '"?</p>' + [['yes', 'כן'], ['no', 'לא'], ['changed', 'משהו השתנה']].map(function (x) { return '<button data-after="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    var t = setTimeout(function () { if (document.getElementById('lnQ') && !document.hidden) { write(j.id, null); DS.log('j_after', { a: 'show' }); } }, 2500); // seen and not answered: it comes back once more, and then no more (Yuval, 30.12.2026, 14:39)
    [].forEach.call(box.querySelectorAll('[data-after]'), function (b) { b.onclick = function (e) { e.stopPropagation(); clearTimeout(t); write(j.id, b.dataset.after); DS.log('j_after', { a: b.dataset.after }); box.innerHTML = ''; if (then) then(); }; });
    return true; }
  // ---------- the creator's room, "what she learned": plain words, one word for each ability ----------
  var ST = { ok: 'עובדת', try: 'נבדקת', wait: 'עוד לא', no: 'לא עוזרת', off: 'כבויה', bad: 'תקלה' };
  function when(t) { var d = Math.round((day(Date.now()) - day(t)) / 864e5); return d === 0 ? 'היום' : d === 1 ? 'אתמול' : 'לפני ' + d + ' ימים'; }
  function state() { var LK = { s: 0, o: 0, n: 0 }; words().forEach(function (j) { (j.look || []).forEach(function (x) { if (x.shown) LK.s++; if (x.opened) LK.o++; if (x.no) LK.n++; }); }); var J = judge(), L = links(), S = (function () { var g = rd('dase_games_sent', {}), t = rd('dase_trace_sent', {}); return Object.assign({}, g, { wait: (g.wait || 0) + (t.wait || 0) }); })(), af = words().filter(function (j) { return j.after && j.after.a; }).sort(function (a, b) { return b.after.at - a.after.at; })[0], raw = rd('dase_games_raw', []).length;
    var m = J.left === 1 ? 'עוד מסע אחד ונדע' : 'עוד ' + J.left + ' מסעות ונדע';
    return [
      { k: 'save', t: 'שומרת את כל מה שעשית', s: S.err || S.wait ? 'bad' : S.last ? 'ok' : 'wait', w: S.err ? 'לא הצליח להגיע לדרייב. היא מנסה שוב' : S.wait ? S.wait + ' רישומים מחכים יותר מיום ועוד לא הגיעו לדרייב' : S.last ? (S.have ? S.there + ' מתוך ' + S.have + ' רישומים בדרייב. ' : '') + 'עודכן ' + when(S.last) : raw ? 'מחכה לסנכרון הבא' : 'עוד לא שיחקת במכשיר הזה' },
      { k: 'predict', t: 'מנבאת לפני שאתה בוחר', s: J.is === 'yes' ? 'ok' : J.is === 'no' || J.is === 'place' ? 'no' : 'try', w: { early: m, open: 'עוד לא ברור. צריך עוד מסעות', yes: 'צודקת יותר מהמקרה', no: 'טועה יותר מהמקרה. צריך לנסות משהו אחר', place: 'צודקת, אבל רק לפי המקום על המסך' }[J.is] },
      { k: 'past', t: 'מתחברת למסע קודם', s: L.n < 12 ? 'try' : L.got > L.ex * 1.5 ? 'ok' : L.got < L.ex ? 'no' : 'try', w: L.n < 12 ? 'עוד מוקדם לדעת' : L.got > L.ex * 1.5 ? 'אתה לוקח את החיבורים האלה יותר מהמקרה' : L.got < L.ex ? 'אתה כמעט לא לוקח אותם' : 'עוד לא ברור' },
      { k: 'link', t: 'מזכירה לך מילים שלך מפעם', s: LK.s ? (LK.o ? 'ok' : 'try') : 'wait', w: LK.s ? 'הראתה ' + LK.s + ', פתחת ' + LK.o + (LK.n ? ', לא קשור ' + LK.n : '') : 'רק כשהיא בטוחה, פעם אחת במסע' },
      { k: 'next', t: 'שואלת למחרת', s: af ? 'ok' : 'wait', w: af ? { yes: 'בפעם האחרונה נשאר משהו', no: 'בפעם האחרונה לא נשאר', changed: 'בפעם האחרונה משהו השתנה' }[af.after.a] : 'תשאל ביום שאחרי מסע, ואם לא ענית, עוד פעם אחת' },
      { t: 'מציעה לפי מה שלמדה', s: 'wait', w: J.is === 'yes' ? 'הניבוי עובד. אפשר לפתוח, כשתגיד' : 'תיפתח רק אם הניבוי יצליח' },
      { t: 'רואה איך אתה משתנה', s: 'wait', w: 'צריך כמה שבועות' }]; }
  function room() { return '<h3 style="margin-top:0">מה היא לומדת עליך</h3>' + state().map(function (x) { var off = x.k && !on(x.k), s = off ? 'off' : x.s; return '<label class="lnr"><input type="checkbox"' + (x.k ? ' data-ln="' + x.k + '"' + (off ? '' : ' checked') : ' disabled') + '><span><b>' + x.t + '</b><small>' + (off ? 'לא עובדת עכשיו' : x.w) + '</small></span><i class="ln-' + s + '">' + ST[s] + '</i></label>'; }).join('') + '<h3>המפה</h3>'; }
  var CSS = '#creator .lnr{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);min-height:44px;margin:0}#creator .lnr input{width:20px;height:20px;flex:none;margin:0}#creator .lnr span{flex:1;min-width:0}#creator .lnr b{font-weight:500}#creator .lnr small{display:block}#creator .lnr i{font-style:normal;font-size:13px;color:var(--mut);white-space:nowrap}#creator .lnr .ln-ok{color:var(--ink);font-weight:500}#creator .lnr .ln-no,#creator .lnr .ln-bad{color:var(--ink);text-decoration:underline;text-underline-offset:3px}';
  window.Learn = { on: on, set: set, seal: seal, pull: pull, judge: judge, state: state, ask: ask, due: due, room: room, css: CSS };
})();
