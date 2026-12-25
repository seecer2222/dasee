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
  var OPEN = false, EDIT = '', MSG = '', MORE = {};
  function request(g) { // one short question about one place. A small question gets a real answer, a big one gets guesses
    var n = (rd('dase_ix_n', 0) || 0) + 1, A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', q = { rid: 'I-' + String(n).padStart(4, '0'), nonce: Array.from({ length: 4 }, function () { return A[Math.random() * A.length | 0]; }).join(''), area: g.area, at: Date.now() };
    wr('dase_ix_n', n); wr('dase_ix_req', q);
    return { q: q, base: 'I am building a map of how I see the world, so that my app can talk to me in a way that gets through. I need your help with ONE part of it.\n\nQUESTION: ' + ASK[g.area] +
      (g.level === 2 ? '\nSome of it is already known to me. Bring only what is missing, or a moment where the known part was NOT true.' : '') +
      '\n\nRULES\n- Look in our past conversations and in what you remember about me. If you find nothing, return an empty items list. Do not guess from this message.\n- At most 4 items. Fewer and exact is better. Each one short sentence in Hebrew, up to 14 words, in plain words I could say myself.\n- Say how you know: explicit (I said it), observed (you saw it in how I act), inferred (you concluded it).\n- No diagnosis, no compliments, no personality types, no names of other people, nothing sexual.\n- quote and said_at only if you can really see that conversation. Never reconstruct them.\n\nReturn one code block with only this JSON:\n{"schema":"dase.index.v1","rid":"' + q.rid + '","nonce":"' + q.nonce + '","area":"' + g.area + '","items":[{"text":"","said":"explicit|observed|inferred","confidence":1,"when":"now|past|unknown","falsifier":"what would show this is wrong, short, Hebrew","quote":"","said_at":"","sensitive":false}]}' };
  }
  function apply(raw, ai) {
    var j, q = rd('dase_ix_req', null); try { j = JSON.parse(window.cleanJSON ? window.cleanJSON(raw) : raw); } catch (_) { window.DS && DS.log('ix_apply', { ok: 0 }); MSG = 'לא מצאתי כאן תשובה שאני יודעת לקרוא. נסה להעתיק את כל התשובה.'; draw(); return Promise.resolve(false); }
    if (!q || String(j.rid || '').trim() !== q.rid || String(j.nonce || '').trim().toUpperCase() !== q.nonce) { window.DS && DS.log('ix_apply', { ok: 0 }); MSG = 'זו תשובה לשאלה אחרת. שלח לבינה את השאלה האחרונה שהעתקת.'; draw(); return Promise.resolve(false); }
    j.area = q.area;
    return Know.learn(j, ai || 'בינה').then(function (r) {
      var d = rd('dase_ix_done', {}); d[q.area] = Date.now(); wr('dase_ix_done', d); try { localStorage.removeItem('dase_ix_req'); } catch (_) {}
      window.DS && DS.log('ix_apply', { ok: 1, n: r.added }); window.Glow && Glow.add('g', 1, 'עזרת לדאסי להבין אותך', 'map');
      OPEN = false; MSG = r.added ? 'תודה. ' + (r.added === 1 ? 'הגיע דבר אחד חדש' : 'הגיעו ' + r.added + ' דברים חדשים') + '. עכשיו תגיד לי אתה מה נכון.' : r.same ? 'תודה. היא אמרה דברים שכבר ידעתי, אז אני בטוחה בהם יותר.' : 'תודה. היא לא מצאה כלום על זה, וגם זה בסדר. אמצא דרך אחרת.';
      MORE[q.area] = 1; draw(); return true; }, function () { MSG = 'זה לא נשמר. נסה שוב.'; draw(); return false; });
  }
  function css() { if (document.getElementById('mapCss')) return; var s = document.createElement('style'); s.id = 'mapCss';
    s.textContent = '#ixmap{margin:2px 0 18px;padding-bottom:16px;border-bottom:1px solid var(--line)}#ixmap h3{font:500 19px/1.35 Rubik,sans-serif;margin:0 0 4px}#ixmap h4{font:500 14px Rubik,sans-serif;color:var(--mut);margin:16px 0 2px}#ixmap p{margin:4px 0}#ixmap .m{color:var(--mut);font-size:14px}#ixmap .g{padding:8px 0}#ixmap .g span{font-size:17px}#ixmap .r{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}#ixmap .r button{min-height:42px}#ixmap input,#ixmap textarea{width:100%;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);padding:10px;font-size:16px;min-height:44px;margin-top:6px}#ixmap .q{border:1px solid var(--line);border-radius:16px;padding:14px;margin-top:16px}'; document.head.appendChild(s); }
  function guess(c) {
    var src = c.ais > 1 ? 'כמה בינות אמרו את זה' : c.kind === 'word' ? 'חזרה אצלך ב־' + c.plus + ' משחקים' : 'הגיע מ' + esc((c.claims[0] || {}).ai || 'בינה'), q = (c.claims.filter(function (x) { return x.quote; })[0] || {}).quote;
    if (EDIT === c.id) return '<div class="g"><input data-ed="' + c.id + '" value="' + esc(c.name) + '" maxlength="150" aria-label="איך זה באמת"><div class="r"><button class="mbtn" data-ix="save" data-id="' + c.id + '">ככה זה נכון</button><button class="chip" data-ix="cancel">ביטול</button></div></div>';
    return '<div class="g"><span>' + esc(c.name) + '?</span><div class="m">' + src + (q ? ' · אמרת: "' + esc(q) + '"' : '') + '</div><div class="r"><button class="chip" data-ix="yes" data-id="' + c.id + '">נכון</button><button class="chip" data-ix="no" data-id="' + c.id + '">לא נכון</button><button class="chip" data-ix="edit" data-id="' + c.id + '">זה קצת אחרת</button></div></div>';
  }
  function draw() {
    css(); return Know.refresh().then(function () { return Promise.all([Know.map(), Know.gap(rd('dase_ix_done', {}))]); }).then(function (r) {
      var m = r[0], g = r[1], q = rd('dase_ix_req', null), any = 0;
      var h = '<h3>ככה אני מבינה איך אתה רואה את העולם</h3><p class="m">הכול ניחוש, עד שאתה אומר.</p>';
      Know.AREAS.forEach(function (a) { var k = m[a].known, u = m[a].guess.filter(function (c) { return !c.sensitive; }); if (!k.length && !u.length) return; any = 1;
        h += '<h4>' + NAME[a] + '</h4>' + k.slice(0, MORE[a] ? 9 : 3).map(function (c) { return '<p>' + esc(c.name) + '</p>'; }).join('') + u.slice(0, MORE[a] ? 4 : 1).map(guess).join('') + (!MORE[a] && (k.length > 3 || u.length > 1) ? '<button class="chip" data-ix="more" data-id="' + a + '">עוד ' + (Math.max(0, k.length - 3) + Math.max(0, u.length - 1)) + '</button>' : ''); });
      if (!any) h += '<p>עוד לא הספקתי להכיר. זה יבוא מהמשחקים, ומהתשובות שלך.</p>';
      if (g || q) { h += '<div class="q" id="ixask">'; 
        if (q && !OPEN) h += '<p>שאלת את הבינה שלך על "' + NAME[q.area] + '". אפשר להביא את התשובה.</p><div class="r"><button class="mbtn" data-ix="open">להביא את התשובה</button><button class="chip" data-ix="drop">לוותר על זה</button></div>';
        else if (q) h += '<p>1. הדבק את השאלה אצל הבינה שאתה מדבר איתה.<br>2. העתק את כל התשובה שלה.<br>3. הדבק אותה כאן.</p><input id="ixai" placeholder="איזו בינה? (לא חובה)" aria-label="איזו בינה" maxlength="30"><textarea id="ixback" rows="4" placeholder="התשובה שלה" aria-label="התשובה של הבינה"></textarea><div class="r"><button class="mbtn" data-ix="apply">זהו, הבאתי</button><button class="chip" data-ix="again">להעתיק שוב את השאלה</button></div>';
        else h += '<p>' + esc(window.Acts ? Acts.gapText(g) : '') + '</p><p class="m">אתה מעתיק שאלה קצרה, שולח לבינה שלך ומביא את התשובה. רואים בדיוק מה יוצא. בסוף מחכה זוהר ירוק.</p><div class="r"><button class="mbtn" data-ix="ask">להעתיק את השאלה</button></div>';
        h += '</div>'; }
      B.innerHTML = h + '<p class="m" role="status" style="min-height:22px">' + esc(MSG) + '</p>'; MSG = '';
    }).catch(function () { B.innerHTML = ''; });
  }
  function send(area) {
    return Know.gap(area ? {} : rd('dase_ix_done', {})).then(function (g) {
      if (area) g = { area: area, level: 1, known: [] }; if (!g || !window.gate) return; var x = request(g), parts = [{ cat: 'base', text: x.base }];
      if (g.known && g.known.length) parts.push({ cat: 'names', text: 'ALREADY KNOWN (I confirmed these):\n- ' + g.known.join('\n- ') });
      window.gate('שאלה לבינה שלך: ' + NAME[g.area], parts, function () { wr('dase_ix_sent', Date.now()); window.DS && DS.log('ix_copy', { area: g.area }); OPEN = true; draw(); }, x.q.rid); OPEN = true; draw(); });
  }
  B.addEventListener('click', function (e) { var b = e.target.closest('[data-ix]'); if (!b) return; var k = b.dataset.ix, id = b.dataset.id;
    if (k === 'more') { MORE[id] = 1; draw(); } else if (k === 'edit') { EDIT = id; draw().then(function () { var i = B.querySelector('[data-ed]'); i && i.focus(); }); } else if (k === 'cancel') { EDIT = ''; draw(); }
    else if (k === 'yes' || k === 'no' || k === 'save') { var o = {}; if (k === 'save') { o.text = B.querySelector('[data-ed]').value.trim(); if (o.text.length < 2) return; } EDIT = ''; window.DS && DS.log('ix_say', { a: k }); Know.say(id, k === 'save' ? 'edit' : k, o).then(draw, function () { MSG = 'זה לא נשמר. נסה שוב.'; draw(); }); }
    else if (k === 'ask') send(); else if (k === 'again') { var q = rd('dase_ix_req', {}); send(q.area); } else if (k === 'open') { OPEN = true; draw(); } else if (k === 'drop') { try { localStorage.removeItem('dase_ix_req'); } catch (_) {} OPEN = false; draw(); }
    else if (k === 'apply') { var t = B.querySelector('#ixback').value; if (!t.trim()) return; apply(t, B.querySelector('#ixai').value.trim()); } });
  function ask() { if (window.openMirror) window.openMirror(); if (window.tab) window.tab('V'); draw().then(function () { var x = document.getElementById('ixask'); x && x.scrollIntoView({ block: 'center' }); }); }
  window.DMap = { draw: draw, ask: ask, _apply: apply, _request: request };
  if (location.hash === '#ask') { history.replaceState(null, '', location.pathname); setTimeout(ask, 900); }
})();
