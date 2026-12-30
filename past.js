/* DaSE past (0.2.31): one memory for all the moments of a journey: when she offers words, when she asks, and when she answers. Only the owner.
   Until now she had the past only when she offered words, and was not allowed to say so. When he wrote in his own words, she had nothing.
   What he confirmed in the map comes too (Yuval, 30.12.2026), only with the permission he gave for it, and never what is marked sensitive. An AI worded it and he said yes, so it is never shown as his own words.
   What an old journey brings: where it started, what was picked, and what he wrote in it himself. Never the private area, the journal, or "what is not for sale".
   Hebrew: "התנצלות" and "להתנצל" are the same word here. The search compares roots roughly, and a rare word counts more than a common one.
   This file only gathers and checks. Whether two things belong together is the AI's guess, and he can say "not related". */
(function () {
  'use strict';
  var STOP = {}; 'אני אתה את הוא היא זה זאת זו של שלי שלך על עם גם רק לא כן כי אם או אבל מה מי איך איפה למה יש אין היה הייתה היו להיות עוד כמו כל הכל הכול משהו מישהו יותר פחות קצת מאוד עכשיו פעם אחרי לפני בלי אולי כבר שם פה כאן אז ואז דבר דברים אחד אחת אותו אותה אותי לי לך לו לה בו בה תמיד אף ככה כזה פשוט חלק גדול בעצם העניין מין שוב היום בין אל עד דרך עדיין ועדיין אחר אחרת אחרים הזה הזאת שלא לומר ביד סוף רק כן'.split(' ').forEach(function (w) { STOP[w] = 1; });
  var words = function (t) { return String(t || '').replace(/["'״׳]/g, '').replace(/[^\u05d0-\u05eaa-zA-Z]+/g, ' ').trim().split(' ').filter(function (w) { return w.length > 1; }); };
  var FIN = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ' };
  function root(w) { // rough on purpose: a miss is only a miss, and what it brings too much of is judged later
    if (/[a-z]/i.test(w)) return w.toLowerCase(); if (STOP[w]) return ''; w = w.replace(/[םןץףך]/g, function (c) { return FIN[c]; });
    var t = w.match(/^[ושכלמב]{0,2}(?:הת|מת|ית|נת)(.{3,})$/), a = t ? t[1] : w; // "להתנצל", "מתנצל" and "התנצלות" start from the same three letters
    if (!t) { if (a.length > 4) a = a.replace(/^(וש|כש|שה|וה|ול|וב|ומ|של|שב|שמ|שנ|שי)(?=.{3})/, ''); if (a.length > 3 && a === w) a = a.replace(/^[ושהבלכמ](?=.{3})/, ''); if (STOP[a]) return ''; }
    if (a.length > 4) a = a.replace(/(ויות|יות|ות|ימ|ית|תי|נו|תמ|יי)$/, ''); else if (a.length > 3) a = a.replace(/(ות|ימ|[הית])$/, ''); if (a.length > 3) a = a.replace(/[הית]$/, '');
    var c = a.replace(/[וי]/g, ''); return c.length >= 3 ? c : a.length >= 3 ? a : ''; }
  var roots = function (l) { var o = {}; l.forEach(function (t) { words(t).forEach(function (w) { var r = root(w); if (r) o[r] = 1; }); }); return Object.keys(o); };
  var mine = function (j) { return (j.talk || []).filter(function (x) { return x && x.w === 'me' && x.t; }).map(function (x) { return String(x.t); }); };
  var start = function (j) { return j.kind ? '' : String(j.start || ''); };
  var picks = function (j) { return (j.steps || []).map(function (s) { return s && s.pick; }).filter(Boolean); };
  var felt = function (j) { return ['yes', 'part', 'no'].indexOf(j.accurate) >= 0 ? j.accurate : ['yes', 'part', 'no'].indexOf(j.got) >= 0 ? j.got : ''; };
  function days(a, b) { var d = function (t) { var x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); }; return Math.max(0, Math.round((d(b) - d(a)) / 864e5)); }
  /* all: every journey and game. J: the one that is going on. o.now, o.n (how many), o.skip {id:1} (already used now, or he said it is not related), o.text (what is in front of us right now) */
  function find(all, J, o) { o = o || {}; var now = o.now || Date.now(), skip = o.skip || {}, seen = {};
    var L = all.filter(function (x) { if (!x || x.id === J.id || seen[x.id] || skip[x.id] || x.private || !Array.isArray(x.steps) || (x.ts || 0) > now || now - (x.ts || 0) > 180 * 864e5) return false; seen[x.id] = 1; return x.kind ? (x.game === 'bubbles' || x.game === 'tiles') && picks(x).length > 1 : picks(x).length > 1 || mine(x).length > 0; });
    var R = L.map(function (x) { return roots([start(x)].concat(picks(x), mine(x))); }), df = {}; R.forEach(function (r) { r.forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    var hot = roots([o.text || '']), all_ = roots([start(J)].concat(picks(J), mine(J))), N = L.length + 1;
    var S = L.map(function (x, i) { var s = 0, has = []; R[i].forEach(function (k) { var w = hot.indexOf(k) >= 0 ? 2 : all_.indexOf(k) >= 0 ? 1 : 0; if (w) { s += w * Math.log(N / df[k] + 1); has.push(k); } }); return { x: x, s: s, has: has }; });
    var n = o.n || 24, near = S.filter(function (a) { return a.s > 0; }).sort(function (a, b) { return b.s - a.s || (b.x.ts || 0) - (a.x.ts || 0); }).slice(0, Math.ceil(n * .6)), late = S.slice().sort(function (a, b) { return (b.x.ts || 0) - (a.x.ts || 0); });
    late.forEach(function (a) { if (near.length < n && near.indexOf(a) < 0) near.push(a); });
    return near.map(function (a) { var x = a.x; return { id: x.id, days: days(x.ts || now, now), start: start(x).slice(0, 80), picks: picks(x).slice(-10).map(function (p) { return String(p).slice(0, 130); }), own: mine(x).slice(-4).map(function (t) { return t.slice(0, 220); }), felt: felt(x), near: a.has }; }); }
  var flat = function (t) { return String(t || '').replace(/["'״׳“”„‘’`]/g, '').replace(/[\s.,!?…·:;־–-]+/g, ' ').trim(); };
  function real(q, p) { var f = flat(q); return f.length > 3 && [p.start].concat(p.picks || [], p.own || []).some(function (t) { return (' ' + flat(t) + ' ').indexOf(' ' + f + ' ') >= 0; }); } // the words are really his, in this order
  var ago = function (d) { return d === 0 ? 'היום' : d === 1 ? 'אתמול' : d === 2 ? 'לפני יומיים' : d < 7 ? 'לפני ' + d + ' ימים' : d < 14 ? 'לפני שבוע' : d < 60 ? 'לפני ' + Math.round(d / 7) + ' שבועות' : 'לפני ' + Math.round(d / 30) + ' חודשים'; };
  // ---------- what he confirmed in the map ----------
  // lens and shut are about how to talk to him, not about his matter, so they are not material for a link
  var rd = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, MAP = [];
  function told(l) { return l.filter(function (c) { return (c.state === 'known' || c.state === 'fixed') && !c.sensitive && !c.intimate && c.about === 'me' && c.area !== 'lens' && c.area !== 'shut'; }).sort(function (a, b) { return (b.said || 0) - (a.said || 0) || (a.id < b.id ? -1 : 1); }).slice(0, 60).map(function (c) { return { id: 'm:' + c.id, t: c.kind === 'fact' && c.text ? c.name + ': ' + String(c.text).slice(0, 150) : String(c.name).slice(0, 170), his: c.state === 'fixed' ? 1 : 0 }; }); }
  function load() { var n = rd('dase_nbz_v1', null); if (!window.Know || !(n && n.perm && n.perm.mirror)) { MAP = []; return Promise.resolve(MAP); }
    return Promise.race([window.Know.refresh().then(function () { return window.Know.cards(); }).then(function (l) { return MAP = told(l); }), new Promise(function (y) { setTimeout(function () { y(MAP); }, 1500); })]).catch(function () { return MAP; }); }
  function map() { var no = skip(); return MAP.filter(function (m) { return !no[m.id]; }); }
  function wrote(n) { if (!n) return; var z = rd('dase_nbz_v1', null), day = new Date().toDateString(); if (!z) return; var l = Array.isArray(z.log) ? z.log : []; if (l.some(function (x) { return x.how === 'memory' && new Date(x.ts || 0).toDateString() === day; })) return; // the gate writes down once a day that the map went out
    l.unshift({ at: new Date().toLocaleString('he-IL'), ts: Date.now(), purpose: 'הזיכרון במסע', how: 'memory', chars: 0, inc: ['mirror'], exc: [], masked: 0 }); z.log = l.slice(0, 300); DS.set('dase_nbz_v1', JSON.stringify(z)); }
  var outMap = function (l) { return l.map(function (m) { return m.his ? { t: mask(m.t), his: 1 } : { t: mask(m.t) }; }); };
  // ---------- "not related" ----------
  function skip() { return Object.assign({}, rd('dase_learn_sync', {}).no); }
  function unrelated(id) { var c = rd('dase_learn_sync', {}); c.no = Object.assign({}, c.no); c.no[id] = Date.now(); c.t = c.t || 1; DS.set('dase_learn_sync', JSON.stringify(c)); }
  // the page gives the masking of phone numbers and the like. Without it nothing goes out
  var mask = function () { return ''; };
  var api = { load: load, map: map, wrote: wrote, outMap: outMap, skip: skip, unrelated: unrelated, use: function (m) { mask = m; }, mask: function (t) { return mask(t); }, _told: told, find: find, real: real, ago: ago, root: root, roots: roots }; if (typeof window !== 'undefined') window.Past = api; if (typeof module !== 'undefined') module.exports = api;
})();
