/* DaSE|e — the map: how DaSE understands the way this person sees the world. Lives at the top of the mirror.
   Everything is a guess until the person says so. When something is missing DaSE asks for exactly that, through the AI the person already talks to. */
(function () {
  'use strict';
  if (window.DMap || !window.Know) return;
  var B = document.getElementById('ixmap'); if (!B) return;
  var rd = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  var wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var NAME = { lens: 'מה נכנס אליך', shut: 'מה סוגר אותך', belief: 'במה אתה מאמין', words: 'המילים שלך', now: 'איפה אתה עכשיו' };
  var ASK = {
    lens: 'How does something new get through to me best? For example: a concrete example, a picture, a principle, trying it myself, a story, evidence. What was there when I said "now I get it"?',
    shut: 'What makes me close, lose patience or stop a conversation? Name the trigger in the way things are said to me, not a trait of mine.',
    belief: 'What do I take for granted about how people, work or the world operate? The assumptions I judge every new idea by. Not my opinion on one topic.',
    words: 'Which words or expressions carry a meaning of my own and hold a lot for me? Give the word itself, then a dash and what it means to me.',
    now: 'What has been occupying me in the last two weeks, and am I mostly exploring, doing, or overloaded?' };
  var EDIT = '', MSG = '', MORE = {};
  var AIS = [['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app'], ['Claude', 'https://claude.ai/new']], GAP = null, WITH = false, HAND = false, WHAT = false;
  function copyNow(t) { // inside the touch itself, so the AI's page can open right after it
    var a = document.createElement('textarea'), ok = false; a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length);
    try { ok = document.execCommand('copy'); } catch (_) {} a.remove(); if (!ok) try { navigator.clipboard.writeText(t); ok = true; } catch (_) {} return ok; }
  function parts(g, q) { var x = request(g, q), p = [{ cat: 'base', text: x.base, on: true }]; if (g.known && g.known.length) p.push({ cat: 'names', text: 'ALREADY KNOWN (I confirmed these):\n- ' + g.known.join('\n- '), on: WITH }); return { q: x.q, p: p }; }
  function ways() { return '<div class="r">' + AIS.map(function (a) { return '<a class="chip ailink" target="_blank" rel="noopener" href="' + a[1] + '" data-ai="' + a[0] + '">' + a[0] + '</a>'; }).join('') + '<button class="chip" data-ai="">בינה אחרת</button></div>'; }
  function request(g, old) { // one short question about one place. A small question gets a real answer, a big one gets guesses
    var n = (rd('dase_ix_n', 0) || 0) + 1, A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', q = old || { rid: 'I-' + String(n).padStart(4, '0'), nonce: Array.from({ length: 4 }, function () { return A[Math.random() * A.length | 0]; }).join(''), area: g.area, at: Date.now() };
    if (!old && g.dry) q.rid = 'I-0000'; else if (!old) { q.g = { area: g.area, level: g.level, known: g.known || [] }; wr('dase_ix_n', n); wr('dase_ix_req', q); }
    return { q: q, base: 'I am building a map of how I see the world, so that my app can talk to me in a way that gets through. I need your help with ONE part of it.\n\nQUESTION: ' + ASK[g.area] +
      (g.level === 2 ? '\nSome of it is already known to me. Bring only what is missing, or a moment where the known part was NOT true.' : '') +
      '\n\nRULES\n- Look in our past conversations and in what you remember about me. If you find nothing, return an empty items list. Do not guess from this message.\n- At most 4 items. Fewer and exact is better. Each one short sentence in Hebrew, up to 14 words, in plain words I could say myself.\n- Say how you know: explicit (I said it), observed (you saw it in how I act), inferred (you concluded it).\n- No diagnosis, no compliments, no personality types, no names of other people, nothing sexual.\n- quote and said_at only if you can really see that conversation. Never reconstruct them.\n\nReturn one code block with only this JSON:\n{"schema":"dase.index.v1","rid":"' + q.rid + '","nonce":"' + q.nonce + '","area":"' + g.area + '","items":[{"text":"","said":"explicit|observed|inferred","confidence":1,"when":"now|past|unknown","falsifier":"what would show this is wrong, short, Hebrew","quote":"","said_at":"","sensitive":false}]}' };
  }
  function apply(raw, ai) {
    var j, q = rd('dase_ix_req', null); raw = String(raw);
    try { try { j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); } catch (_) { j = JSON.parse(window.cleanJSON ? window.cleanJSON(raw) : raw); }
      if (/I am building a map of how I see/.test(raw) && !(j.items || []).some(function (x) { return x && String(x.text || '').trim(); })) { MSG = 'כאן עדיין מועתקת השאלה, לא התשובה. העתק את מה שהבינה ענתה.'; draw(); return Promise.resolve(false); } } catch (_) { window.DS && DS.log('ix_apply', { ok: 0 }); MSG = 'לא מצאתי כאן תשובה שאני יודעת לקרוא. נסה להעתיק את כל התשובה.'; draw(); return Promise.resolve(false); }
    if (!q || String(j.rid || '').trim() !== q.rid || String(j.nonce || '').trim().toUpperCase() !== q.nonce) { window.DS && DS.log('ix_apply', { ok: 0 }); MSG = 'זו תשובה לשאלה אחרת. שלח לבינה את השאלה האחרונה שהעתקת.'; draw(); return Promise.resolve(false); }
    j.area = q.area;
    return Know.learn(j, ai || q.ai || 'בינה').then(function (r) {
      var d = rd('dase_ix_done', {}); d[q.area] = Date.now(); wr('dase_ix_done', d); try { localStorage.removeItem('dase_ix_req'); } catch (_) {}
      window.DS && DS.log('ix_apply', { ok: 1, n: r.added }); window.Glow && Glow.add('g', 1, 'עזרת לדאסי להבין אותך', 'map');
      HAND = false; MSG = r.added ? 'תודה. ' + (r.added === 1 ? 'הגיע דבר אחד חדש' : 'הגיעו ' + r.added + ' דברים חדשים') + '. עכשיו תגיד לי אתה מה נכון.' : r.same ? 'תודה. היא אמרה דברים שכבר ידעתי, אז אני בטוחה בהם יותר.' : 'תודה. היא לא מצאה כלום על זה, וגם זה בסדר. אמצא דרך אחרת.';
      MORE[q.area] = 1; draw(); return true; }, function () { MSG = 'זה לא נשמר. נסה שוב.'; draw(); return false; });
  }
  function css() { if (document.getElementById('mapCss')) return; var s = document.createElement('style'); s.id = 'mapCss';
    s.textContent = '#ixmap{margin:2px 0 18px;padding-bottom:16px;border-bottom:1px solid var(--line)}#ixmap h3{font:500 19px/1.35 Rubik,sans-serif;margin:0 0 4px}#ixmap h4{font:500 14px Rubik,sans-serif;color:var(--mut);margin:16px 0 2px}#ixmap p{margin:4px 0}#ixmap .m{color:var(--mut);font-size:14px}#ixmap .g{padding:8px 0}#ixmap .g span{font-size:17px}#ixmap .r{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}#ixmap .r button{min-height:42px}#ixmap input,#ixmap textarea{width:100%;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);padding:10px;font-size:16px;min-height:44px;margin-top:6px}#ixmap a.chip{color:var(--ink);display:inline-flex;align-items:center;text-decoration:none;min-height:42px}#ixmap pre{white-space:pre-wrap;direction:ltr;text-align:left;font-size:12px;color:var(--mut);max-height:220px;overflow:auto}#ixmap .q{border:1px solid var(--line);border-radius:16px;padding:14px;margin-top:16px}'; document.head.appendChild(s); }
  function guess(c) {
    var src = c.ais > 1 ? 'כמה בינות אמרו את זה' : c.kind === 'word' ? 'חזרה אצלך ב־' + c.plus + ' משחקים' : 'הגיע מ' + esc((c.claims[0] || {}).ai || 'בינה'), q = (c.claims.filter(function (x) { return x.quote; })[0] || {}).quote;
    if (EDIT === c.id) return '<div class="g"><input data-ed="' + c.id + '" value="' + esc(c.name) + '" maxlength="150" aria-label="איך זה באמת"><div class="r"><button class="mbtn" data-ix="save" data-id="' + c.id + '">ככה זה נכון</button><button class="chip" data-ix="cancel">ביטול</button></div></div>';
    return '<div class="g"><span>' + esc(c.name) + '?</span><div class="m">' + src + (q ? ' · אמרת: "' + esc(q) + '"' : '') + '</div><div class="r"><button class="chip" data-ix="yes" data-id="' + c.id + '">נכון</button><button class="chip" data-ix="no" data-id="' + c.id + '">לא נכון</button><button class="chip" data-ix="edit" data-id="' + c.id + '">זה קצת אחרת</button></div></div>';
  }
  function draw() {
    css(); return Know.refresh().then(function () { return Promise.all([Know.map(), Know.gap(rd('dase_ix_done', {}))]); }).then(function (r) {
      var m = r[0], g = r[1], q = rd('dase_ix_req', null), any = 0; GAP = g;
      var h = '<h3>ככה אני מבינה איך אתה רואה את העולם</h3><p class="m">הכול ניחוש, עד שאתה אומר.</p>';
      Know.AREAS.forEach(function (a) { var k = m[a].known, u = m[a].guess.filter(function (c) { return !c.sensitive; }); if (!k.length && !u.length) return; any = 1;
        h += '<h4>' + NAME[a] + '</h4>' + k.slice(0, MORE[a] ? 9 : 3).map(function (c) { return '<p>' + esc(c.name) + '</p>'; }).join('') + u.slice(0, MORE[a] ? 4 : 1).map(guess).join('') + (!MORE[a] && (k.length > 3 || u.length > 1) ? '<button class="chip" data-ix="more" data-id="' + a + '">עוד ' + (Math.max(0, k.length - 3) + Math.max(0, u.length - 1)) + '</button>' : ''); });
      if (!any) h += '<p>עוד לא הספקתי להכיר. זה יבוא מהמשחקים, ומהתשובות שלך.</p>';
      if (g || q) { h += '<div class="q" id="ixask">'; 
        var gg = q ? (q.g || { area: q.area, level: 1, known: [] }) : g, txt = parts(Object.assign({ dry: 1 }, gg), q).p.filter(function (x) { return x.on; }).map(function (x) { return x.text; }).join('\n\n');
        if (q) h += '<p>השאלה על "' + NAME[q.area] + '" מחכה לתשובה' + (q.ai ? ' מ־' + esc(q.ai) : '') + '.</p><p class="m">העתק את מה שהבינה ענתה, וחזור לכאן.</p><div class="r"><button class="mbtn" data-ix="paste">להדביק את התשובה</button><button class="chip" data-ix="drop">לוותר על זה</button></div>' +
          (HAND ? '<textarea id="ixback" rows="4" placeholder="התשובה שלה" aria-label="התשובה של הבינה"></textarea><div class="r"><button class="mbtn" data-ix="apply">זהו, הבאתי</button></div>' : '<div class="r"><button class="chip" data-ix="hand">להדביק ביד</button></div>') + '<p class="m" style="margin-top:14px">לשאול שוב, או בינה אחרת:</p>' + ways();
        else h += '<p>' + esc(window.Acts ? Acts.gapText(g) : '') + '</p><p class="m">בחר עם מי אתה מדבר. השאלה מועתקת והבינה נפתחת. שם רק מדביקים ושולחים. בסוף מחכה זוהר ירוק.</p>' + ways();
        h += '<div class="r">' + (gg.known && gg.known.length ? '<button class="chip" data-ix="with" aria-pressed="' + WITH + '">' + (WITH ? '✓ ' : '') + 'לצרף מה שכבר אישרתי כאן</button>' : '') + '<button class="chip" data-ix="what">' + (WHAT ? 'להסתיר' : 'מה בדיוק יוצא?') + '</button><button class="chip" data-ix="other">כקובץ או בדרייב</button></div>' + (WHAT ? '<pre>' + esc(txt) + '</pre>' : '');
        h += '</div>'; }
      B.innerHTML = h + '<p class="m" role="status" style="min-height:22px">' + esc(MSG) + '</p>'; MSG = '';
    }).catch(function () { B.innerHTML = ''; });
  }
  function send(other) { // other = the full NBZ screen, with a file and Drive
    var q = rd('dase_ix_req', null), g = q ? (q.g || { area: q.area, level: 1, known: [] }) : GAP; if (!g) return null; var x = parts(g, q);
    var done = function () { wr('dase_ix_sent', Date.now()); window.DS && DS.log('ix_copy', { area: g.area }); };
    if (other) { if (window.gate) window.gate('שאלה לבינה שלך: ' + NAME[g.area], x.p, function () { done(); draw(); }, x.q.rid); return x; }
    var t = window.nbzOut ? window.nbzOut('שאלה לבינה שלך: ' + NAME[g.area], x.p, x.q.rid) : x.p.filter(function (p) { return p.on; }).map(function (p) { return p.text; }).join('\n\n');
    var ok = copyNow(t); done(); if (!ok) { WHAT = true; MSG = 'ההעתקה נחסמה. סמן את הטקסט והעתק ביד.'; } return x; }
  B.addEventListener('click', function (e) { var l = e.target.closest('[data-ai]');
    if (l) { var x = send(); if (!x) { e.preventDefault(); return; } var rq = rd('dase_ix_req', null); if (rq) { rq.ai = l.dataset.ai; wr('dase_ix_req', rq); } if (!MSG) MSG = l.dataset.ai ? '' : 'השאלה הועתקה. הדבק אותה אצל הבינה שלך.'; setTimeout(draw, 60); return; }
    var b = e.target.closest('[data-ix]'); if (!b) return; var k = b.dataset.ix, id = b.dataset.id;
    if (k === 'more') { MORE[id] = 1; draw(); } else if (k === 'edit') { EDIT = id; draw().then(function () { var i = B.querySelector('[data-ed]'); i && i.focus(); }); } else if (k === 'cancel') { EDIT = ''; draw(); }
    else if (k === 'yes' || k === 'no' || k === 'save') { var o = {}; if (k === 'save') { o.text = B.querySelector('[data-ed]').value.trim(); if (o.text.length < 2) return; } EDIT = ''; window.DS && DS.log('ix_say', { a: k }); Know.say(id, k === 'save' ? 'edit' : k, o).then(draw, function () { MSG = 'זה לא נשמר. נסה שוב.'; draw(); }); }
    else if (k === 'with') { WITH = !WITH; draw(); } else if (k === 'what') { WHAT = !WHAT; draw(); } else if (k === 'other') { send(true); draw(); } else if (k === 'hand') { HAND = true; draw(); }
    else if (k === 'drop') { try { localStorage.removeItem('dase_ix_req'); } catch (_) {} HAND = false; draw(); }
    else if (k === 'paste') { var no = function () { HAND = true; MSG = 'הדפדפן לא נותן להדביק לבד. הדבק כאן ביד.'; draw(); }; try { navigator.clipboard.readText().then(function (t) { if (!String(t).trim()) { MSG = 'אין כלום מועתק. העתק קודם את התשובה.'; draw(); } else apply(t); }, no); } catch (_) { no(); } }
    else if (k === 'apply') { var t = B.querySelector('#ixback').value; if (!t.trim()) return; apply(t); } });
  function ask() { if (window.openMirror) window.openMirror(); if (window.tab) window.tab('V'); draw().then(function () { var x = document.getElementById('ixask'); x && x.scrollIntoView({ block: 'center' }); }); }
  window.DMap = { draw: draw, ask: ask, _apply: apply, _request: request };
  if (location.hash === '#ask') { history.replaceState(null, '', location.pathname); setTimeout(ask, 900); }
})();
