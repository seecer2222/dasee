/* DaSE: the quiet place (0.2.14). One sentence in, one sentence out. For now only for the creator: the server asks Google who is there.
   DaSE does not analyse. She puts two things side by side that the person already said or chose, and says what stands between them.
   straight: what she sees. shadow: the side that was not taken speaks for itself.
   Nothing of the talk is kept when leaving. What the person chose to keep stays on this device only and never enters the map by itself. */
(function () {
  'use strict';
  if (window.Here) return;
  var K = 'dase_here', S = null, MODE = 'straight', TALK = [], LAST = null, BUSY = false, RUN = 0;
  var rd = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  var mem = function () { var m = rd(K, {}); return { mode: m.mode === 'shadow' ? 'shadow' : 'straight', kept: Array.isArray(m.kept) ? m.kept : [], no: Array.isArray(m.no) ? m.no : [] }; };
  var $ = function (q) { return S.querySelector(q); }, str = function (t, n) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, n); };
  var HARD = /להתאבד|התאבדות|אתאבד|(^|\s)למות(\s|$|[.,!?])|לא לחיות|לא רוצה לחיות|לסיים את החיים|לפגוע בעצמי|אפגע בעצמי|להרוג את עצמי|suicid|kill myself|want to die|hurt myself/i;
  var INTIMATE = /סקס|מיניות|אורגזמ|פורנו|לאונן|אוננות|זיון|לזיין|פטיש(?:ים|יזם)|סאדו|מזוכיז|bdsm|\bsex|porn|orgasm|fetish/i;
  var CARE = 'את זה לא כדאי להחזיק לבד. בער"ן עונים בכל שעה, בטלפון 1201. בסכנה מיידית: 101.';

  // ---------- the dots: only what the person already said or chose ----------
  function dots() {
    var n = rd('dase_nbz_v1', null), ok = !!(n && n.perm && n.perm.mirror), out = [], seen = {};
    var put = function (t, from, c) { t = str(t, 110); if (t.length < 2 || seen[t] || HARD.test(t) || INTIMATE.test(t)) return; seen[t] = 1; out.push({ t: t, from: from, c: c }); };
    mem().kept.slice(0, 5).forEach(function (x) { put(x.t, 'שמרת כאן', 'kept'); });
    var js = rd('dase_journeys', []); js = (Array.isArray(js) ? js : []).filter(function (j) { return j && j.game !== 'values' && Array.isArray(j.steps); }).slice(-7).reverse();
    js.forEach(function (j) { j.steps.slice(-4).forEach(function (s) { ((s && s.picks) || [s && s.pick]).forEach(function (w) { put(w, 'בחרת במשחק', 'took'); }); }); });
    js.forEach(function (j) { j.steps.forEach(function (s) { if (!s || !Array.isArray(s.options) || !(s.ms >= 6000)) return; s.options.filter(function (o) { return typeof o === 'string' && o !== s.pick && (s.picks || []).indexOf(o) < 0; }).slice(0, 2).forEach(function (o) { put(o, 'היה מולך כשהתעכבת, ולא לקחת', 'left'); }); }); });
    var fin = function (l) { var lim = { kept: 5, map: 12, took: 14, left: 8, no: 6 }, c = {}; return l.filter(function (x) { c[x.c] = (c[x.c] || 0) + 1; return c[x.c] <= lim[x.c]; }).map(function (x, i) { x.i = i + 1; return x; }); };
    if (!ok || !window.Know) return Promise.resolve({ list: fin(out), map: 0 });
    return Know.refresh().catch(function () {}).then(function () { return Know.cards(function (c) { return !c.sensitive && !c.intimate && c.about === 'me' && c.kind !== 'fact' && /^(known|fixed|wrong)$/.test(c.state); }); }).then(function (l) {
      l.sort(function (a, b) { return (b.said || b.last) - (a.said || a.last); }).forEach(function (c) { if (c.state === 'wrong') put(c.name, 'אמרת על זה: לא נכון', 'no'); else put(c.name, c.kind === 'word' ? 'מילה שאמרת שחשובה לך' : 'אישרת במפה', 'map'); });
      return { list: fin(out), map: out.filter(function (x) { return x.c === 'map' || x.c === 'no'; }).length }; }, function () { return { list: fin(out), map: 0 }; });
  }
  function told(n) { // NBZ writes down once each sitting that things from the mirror went out
    if (!n || told.done) return; told.done = 1; var z = rd('dase_nbz_v1', null); if (!z) return; var l = Array.isArray(z.log) ? z.log : [];
    l.unshift({ at: new Date().toLocaleString('he-IL'), ts: Date.now(), purpose: 'המקום השקט', how: 'here', chars: 0, inc: ['mirror'], exc: [], masked: 0 }); z.log = l.slice(0, 300); if (window.DS && DS.set) DS.set('dase_nbz_v1', JSON.stringify(z)); else wr('dase_nbz_v1', z); }

  // ---------- one line of water: it moves while she listens, and rests ----------
  var cv, g, raf = 0, amp = 0, aim = 0, T = 0, last = 0;
  function stir(a) { aim = a; if (!raf && S.classList.contains('on')) { last = performance.now(); raf = requestAnimationFrame(line); } }
  function line(t) {
    raf = 0; if (!S.classList.contains('on')) return; var dt = Math.min(.05, (t - last) / 1000); last = t; T += dt; amp += (aim - amp) * Math.min(1, dt * 2.2); if (!BUSY) aim *= 1 - Math.min(1, dt * .9);
    var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    var cs = getComputedStyle(S), sh = MODE === 'shadow'; for (var k = 0; k < 3; k++) { g.beginPath(); for (var x = 0; x <= w; x += 4) { var e = Math.sin(Math.PI * x / w), y = h / 2 + e * e * amp * (sh ? -1 : 1) * (Math.sin(x * .021 + T * 2.1 + k * .7) * 9 + Math.sin(x * .047 - T * 1.6 + k) * 4) * (1 - k * .28); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = cs.getPropertyValue(sh ? '--hs' : '--hl'); g.globalAlpha = k ? .22 * amp : .75; g.lineWidth = 1.2; g.stroke(); } g.globalAlpha = 1;
    if (BUSY || amp > .015) raf = requestAnimationFrame(line);
  }
  // ---------- the talk ----------
  function show(mine, hers, info) {
    var a = $('#hrMe'), b = $('#hrShe'); a.textContent = mine || ''; b.textContent = hers || ''; b.hidden = !hers; $('#hrDo').hidden = !LAST; $('#hrFrom').hidden = true; $('#hrFrom').textContent = ''; $('#hrInfo').textContent = info || '';
    b.classList.remove('in'); if (hers) { void b.offsetWidth; b.classList.add('in'); }
    b.disabled = !(LAST && LAST.from.length); b.setAttribute('aria-expanded', 'false'); $('#hrKeep').textContent = 'לשמור'; $('#hrKeep').disabled = false;
  }
  function send() {
    var box = $('#hrIn'), t = str(box.value, 400); if (BUSY || !t) return;
    if (HARD.test(t)) { LAST = null; show(t, '', CARE); box.value = ''; grow(); return; }
    if (INTIMATE.test(t)) { LAST = null; show('', '', 'את זה אני לא שולחת לבינה. זה נשאר אצלך, במכשיר.'); return; }
    BUSY = true; var run = ++RUN, md = MODE; LAST = null; show(t, '', ''); box.value = ''; grow(); $('#hrGo').disabled = true; stir(1); if (window.Snd) Snd.hit('touch', md === 'shadow' ? .1 : .5, .14);
    var back = function (m) { if (run !== RUN) return; BUSY = false; $('#hrGo').disabled = false; if (!box.value) box.value = t; grow(); show('', '', m); };
    dots().then(function (d) {
      var c = new Promise(function (_, no) { setTimeout(function () { no(new Error('slow')); }, 60000); });
      return Promise.race([DS.authed((window.DASE_CFG || {}).ai + '/here', { mode: md, now: t, talk: TALK.slice(-6), no: mem().no.slice(0, 12), dots: d.list.map(function (x) { return { i: x.i, t: x.t, c: x.c }; }) }), c]).then(function (r) { if (r.ok) return r.json(); throw new Error(r.status === 403 ? 'who' : r.status === 429 ? 'many' : 'net'); })
        .then(function (j) { if (run !== RUN) return; BUSY = false; $('#hrGo').disabled = false; told(d.map);
          if (j.care) { show(t, '', CARE); return; }
          var s = str(j.line, 220); if (!s) { back('לא יצא לי משפט. אפשר לנסות שוב.'); return; }
          LAST = { t: s, from: (Array.isArray(j.dots) ? j.dots : []).map(function (i) { return d.list.filter(function (x) { return x.i === i; })[0]; }).filter(Boolean).slice(0, 2), m: md };
          TALK.push({ me: t, she: s, m: md }); show(t, s, ''); stir(.7); if (window.Snd) { if (md === 'shadow') Snd.hit('bell', null, .3); else Snd.hit('touch', .7, .22); } DS.log('here', { m: md, a: 'say' }); });
    }).catch(function (e) { back({ auth: 'צריך להתחבר לגוגל במסך ☁, ואז לחזור לכאן. המשפט שלך מחכה.', who: 'השרת לא זיהה שזה אתה. במסך ☁ מתחברים עם החשבון שלך.', many: 'רגע אחד, ואז שוב. המשפט שלך מחכה.', slow: 'לקח לי יותר מדי זמן. המשפט שלך מחכה.' }[e.message] || 'אין חיבור כרגע. המשפט שלך מחכה.'); });
  }
  function no() { if (!LAST) return; var m = mem(); m.no.unshift(LAST.t); m.no = m.no.slice(0, 20); m.mode = MODE; wr(K, m); if (TALK.length) TALK[TALK.length - 1].no = 1; DS.log('here', { m: LAST.m, a: 'no' }); LAST = null; show('', '', 'לא. הלאה.'); $('#hrIn').focus({ preventScroll: true }); }
  function keep() { if (!LAST) return; var m = mem(); if (!m.kept.some(function (x) { return x.t === LAST.t; })) m.kept.unshift({ t: LAST.t, m: LAST.m, at: Date.now() }); m.kept = m.kept.slice(0, 40); m.mode = MODE; wr(K, m); DS.log('here', { m: LAST.m, a: 'keep' }); $('#hrKeep').textContent = 'נשמר'; $('#hrKeep').disabled = true; list(); }
  function from() { var f = $('#hrFrom'); if (!LAST || !LAST.from.length) return; f.hidden = !f.hidden; $('#hrShe').setAttribute('aria-expanded', !f.hidden); f.textContent = ''; LAST.from.forEach(function (x) { var p = document.createElement('p'), s = document.createElement('small'); p.textContent = x.t; s.textContent = x.from; p.appendChild(s); f.appendChild(p); }); }
  function mode(m) { MODE = m; var x = mem(); x.mode = m; wr(K, x); S.classList.toggle('sh', m === 'shadow'); [].forEach.call(S.querySelectorAll('[data-m]'), function (b) { b.setAttribute('aria-pressed', b.dataset.m === m); }); stir(.5); }
  function list() { var l = mem().kept, e = $('#hrL'), b = $('#hrAll'); b.hidden = !l.length; b.textContent = 'מה ששמרת · ' + l.length; e.textContent = ''; l.forEach(function (x, i) { var p = document.createElement('p'), d = document.createElement('button'); p.textContent = x.t; d.type = 'button'; d.textContent = '×'; d.setAttribute('aria-label', 'להסיר: ' + x.t); d.onclick = function () { var m = mem(); m.kept = m.kept.filter(function (y) { return y.t !== x.t || y.at !== x.at; }); wr(K, m); list(); if (!m.kept.length) e.hidden = true; }; p.appendChild(d); e.appendChild(p); }); }
  function grow() { var b = $('#hrIn'); b.style.height = 'auto'; b.style.height = Math.min(120, b.scrollHeight) + 'px'; }
  function build() {
    var c = document.createElement('style'); c.textContent = '#here{--hl:#7fb4d8;--hs:#c79a6b;position:fixed;inset:0;top:calc(52px + env(safe-area-inset-top));z-index:9;display:none;flex-direction:column;background:var(--bg);color:var(--ink);padding:10px 22px calc(16px + env(safe-area-inset-bottom));overflow-y:auto}:root.light #here{--hl:#2f6f98;--hs:#8a5a28}#here.on{display:flex}#here>*{width:100%;max-width:560px;margin-inline:auto}#here button{font:inherit;color:inherit;cursor:pointer}' +
      '#here .hrT{display:flex;justify-content:space-between;align-items:center;flex:none}#here .hrM{display:flex;gap:4px}#here .hrM button{background:none;border:0;border-bottom:1px solid transparent;color:var(--mut);min-height:44px;padding:0 14px}#here .hrM [aria-pressed=true]{color:var(--ink);border-color:var(--hl)}#here.sh .hrM [aria-pressed=true]{border-color:var(--hs)}' +
      '#here .hrS{flex:1;display:flex;flex-direction:column;justify-content:flex-start;min-height:270px;padding:clamp(8px,15vh,150px) 0 16px}#hrMe{min-height:52px;display:flex;align-items:flex-end;justify-content:center;text-align:center;color:var(--mut);font-size:16px;line-height:1.5;margin:0 0 6px;overflow-wrap:anywhere}#here canvas{display:block;width:100%;height:56px;flex:none}#here.kb .hrS{padding-top:0;min-height:200px}#here .hrA{min-height:110px;text-align:center}' +
      '#hrShe{display:block;width:100%;background:none;border:0;padding:8px 0;font:300 25px/1.42 Rubik,Heebo,sans-serif!important;text-wrap:balance}#hrShe[hidden]{display:none}#hrShe:disabled{color:inherit;cursor:default}#hrShe.in{animation:hrIn 1.1s ease both}@keyframes hrIn{from{opacity:0;transform:translateY(10px)}}#here.sh #hrShe{color:color-mix(in srgb,var(--hs) 45%,var(--ink))}' +
      '#hrDo{display:flex;justify-content:center;gap:8px;margin-top:6px}#hrDo[hidden]{display:none}#hrDo button{background:none;border:0;color:var(--mut);min-height:44px;min-width:64px;padding:0 12px}#hrDo button:hover{color:var(--ink)}#hrInfo{color:var(--mut);line-height:1.6;margin:6px 0;min-height:24px}#hrFrom p{margin:4px 0}#hrFrom small{display:block;color:var(--mut);font-size:13px}' +
      '#here .hrB{display:flex;gap:8px;align-items:flex-end;border-bottom:1px solid var(--line);flex:none}#hrIn{flex:1;min-width:0;border:0;outline:0;background:none;color:var(--ink);font:400 18px/1.5 Heebo,Assistant,sans-serif;padding:10px 0;resize:none;min-height:47px}#here .hrB:focus-within{border-color:var(--hl)}#here.sh .hrB:focus-within{border-color:var(--hs)}#hrGo{background:none;border:0;width:44px;height:44px;display:grid;place-items:center;flex:none}#hrGo:disabled{opacity:.35}' +
      '#hrAll{align-self:center;background:none;border:0;color:var(--mut)!important;min-height:44px;font-size:14px!important;flex:none;width:auto!important}#hrAll[hidden]{display:none}#hrL{flex:none}#hrL p{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0;border-top:1px solid var(--line);padding:6px 0;line-height:1.5}#hrL button{background:none;border:0;width:44px;height:44px;flex:none;color:var(--mut)}#here :focus-visible{outline:2px solid var(--hl);outline-offset:2px}#hrIn:focus-visible{outline:0}@media (prefers-reduced-motion:reduce){#hrShe.in{animation:none}}';
    document.head.appendChild(c); S = document.createElement('section'); S.id = 'here'; S.setAttribute('aria-label', 'המקום השקט');
    S.innerHTML = '<div class="hrT"><div class="hrM" role="group" aria-label="איך היא מדברת"><button type="button" data-m="straight">ישר</button><button type="button" data-m="shadow">צל</button></div><button type="button" class="ib" id="hrX" aria-label="סגור">×</button></div>' +
      '<div class="hrS"><p id="hrMe"></p><canvas aria-hidden="true"></canvas><div class="hrA" aria-live="polite"><button type="button" id="hrShe" hidden aria-expanded="false"></button><div id="hrFrom" hidden></div><div id="hrDo" hidden><button type="button" id="hrNo">לא</button><button type="button" id="hrKeep">לשמור</button></div><p id="hrInfo"></p></div></div>' +
      '<div class="hrB"><textarea id="hrIn" rows="1" maxlength="400" placeholder="משפט אחד" aria-label="משפט אחד" enterkeyhint="send"></textarea><button type="button" id="hrGo" aria-label="לשלוח"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div><button type="button" id="hrAll" hidden></button><div id="hrL" hidden></div>';
    document.body.appendChild(S); cv = $('canvas'); g = cv.getContext('2d');
    $('#hrX').onclick = close; $('#hrGo').onclick = send; $('#hrNo').onclick = no; $('#hrKeep').onclick = keep; $('#hrShe').onclick = from; $('#hrAll').onclick = function () { var e = $('#hrL'); e.hidden = !e.hidden; if (!e.hidden) e.scrollIntoView({ block: 'end' }); };
    $('#hrIn').addEventListener('input', grow); $('#hrIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    $('.hrM').onclick = function (e) { var b = e.target.closest('[data-m]'); if (b) mode(b.dataset.m); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.classList.contains('on') && !(window.DSound && DSound.isOpen)) close(); });
    window.addEventListener('dase-theme', function () { stir(.2); }); window.addEventListener('resize', function () { stir(.05); });
    var vv = window.visualViewport, fit = function () { var k = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); S.style.bottom = k > 60 ? k + 'px' : ''; S.classList.toggle('kb', k > 60); }; if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); } // the phone's keyboard must not cover the line
    new MutationObserver(function () { if (!S.classList.contains('on')) clear(); }).observe(S, { attributes: true, attributeFilter: ['class'] }); // also when another screen opens over it
  }
  function clear() { RUN++; BUSY = false; TALK = []; LAST = null; told.done = 0; $('#hrGo').disabled = false; $('#hrL').hidden = true; show('', '', ''); }
  function close() { S.classList.remove('on'); }
  window.Here = { open: function () { if (!S) build(); clear(); S.classList.add('on'); mode(mem().mode); list(); grow(); amp = 0; stir(.6); $('#hrIn').focus({ preventScroll: true }); }, close: function () { if (S) close(); }, put: function (t) { if (!S || !S.classList.contains('on')) return; var b = $('#hrIn'); b.value = String(t || '').trim().slice(0, 400); grow(); b.focus({ preventScroll: true }); }, _dots: dots };
})();
