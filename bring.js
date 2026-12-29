/* One place that takes back what an AI answered, whatever was asked, and never loses it.
   Text pasted here waits on this device until it is taken in or erased. Nothing is sent from here.
   A link that ends with #in=... only fills the box. Nothing is saved until the user says so. */
(function () {
  var D = 'dase_bring_draft', el = null, MSG = '', PV = null, OFF = {};
  var $ = function (i) { return document.getElementById(i); }, rd = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, wr = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }, log = function (o) { window.DS && DS.log && DS.log('bring', o); };

  // ---------- reading: an answer comes with quotes of all kinds, links in the middle and words around it ----------
  function mend(t) { // a quote mark inside a sentence breaks the code. Only a quote that opens or closes a value is kept as one
    var o = '', ins = false;
    for (var i = 0; i < t.length; i++) { var c = t[i];
      if (ins && c === '\\') { o += c + (t[++i] || ''); continue; }
      if (c === '"') { if (!ins) { ins = true; o += c; } else if (/^\s*([:}\]]|,\s*["{\[\d}\]tfn-]|$)/.test(t.slice(i + 1, i + 60))) { ins = false; o += c; } else o += '\\"'; continue; }
      if (ins && c === '\n') { o += ' '; continue; } if (ins && c === '\r') continue;
      o += c; }
    return o; }
  function read(raw) {
    var t = String(raw || '').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ''), tries = [], a = t.indexOf('{'), z = t.lastIndexOf('}'); if (a < 0 || z < a) return null;
    var base = t.slice(a, z + 1), tidy = function (x) { return x.replace(/```(json)?/gi, '').replace(/\u00a0/g, ' ').replace(/,\s*([}\]])/g, '$1'); };
    tries.push(base, tidy(base), mend(tidy(base)));
    if (window.cleanJSON) try { tries.push(window.cleanJSON(t)); } catch (_) {}
    var q = tidy(base).replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"').replace(/[\u05f4]/g, "''"); tries.push(q, mend(q));
    for (var i = 0; i < tries.length; i++) try { var j = JSON.parse(tries[i]); if (j && typeof j === 'object' && !Array.isArray(j)) return j; } catch (_) {}
    return null; }
  function kind(j) { if (!j) return ''; if (/^dase\.index/.test(j.schema || '') || (Array.isArray(j.items) && j.area)) return 'index'; if (/^dase\.door/.test(j.format || '') || Array.isArray(j.words) || Array.isArray(j.hypotheses)) return 'door'; if (j.facts || j.patterns || j.active_loops || j.tensions || j.meta) return 'mirror'; return ''; }

  function door(cb) { if (window.DOOR) return cb(); var s = document.createElement('script'); s.src = 'games/door.js'; s.onload = s.onerror = function () { cb(); }; document.head.appendChild(s); }
  function look(raw) { // what is this? The box keeps the text either way
    raw = String(raw || ''); PV = null; OFF = {}; if (!raw.trim()) { MSG = ''; return draw(); } wr(D, raw);
    var j = read(raw), k = kind(j);
    if (!k) { log({ ok: 0, len: raw.length }); MSG = /I am building a map of how I see|=== DASE/.test(raw) && !j ? 'נראה שזו השאלה, לא התשובה. העתק את מה שהבינה ענתה.' : 'לא מצאתי כאן תשובה שאני יודעת לקרוא. הטקסט נשמר כאן. נסה להעתיק את כל התשובה, עם הסוגריים המסולסלים שבהתחלה ובסוף.'; return draw(); }
    if (k !== 'door') return take(k, raw, j);
    door(function () { var v = window.DOOR ? DOOR.validate(j, 'session', null, 'he') : null; if (!v || !v.ok) { log({ ok: 0, k: 'door' }); MSG = v ? v.errors.join(' ') : 'משהו לא נטען. נסה שוב בעוד רגע.'; return draw(); }
      if (!v.words.length) { MSG = 'אין בתשובה הזו מילים למשחק.'; return draw(); } PV = { raw: raw, v: v }; MSG = ''; draw(); }); }
  function take(k, raw, j) { var fin = function (ok) { log({ ok: ok ? 1 : 0, k: k }); if (ok) try { localStorage.removeItem(D); } catch (_) {} };
    close(); if (window.openMirror) window.openMirror();
    if (k === 'index') { if (window.tab) window.tab('V'); if (window.DMap) DMap._apply(JSON.stringify(j)).then(function (ok) { fin(ok); setTimeout(function () { var x = document.querySelector('#ixmap [role=status]'); x && x.scrollIntoView({ block: 'center' }); }, 250); }); return; }
    if (window.tab) window.tab('B'); $('mback').value = raw; $('mapply').click(); setTimeout(function () { $('mapply').scrollIntoView({ block: 'start' }); }, 80); fin(!!$('review').textContent.trim()); }
  function save() { var w = PV.v.words.filter(function (x, i) { return !OFF[i]; }); if (!w.length) return;
    var a = rd('dase_games_raw', []); a.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'door_reply', game: 'bubbles', t: Date.now(), data: { raw: PV.raw, session_id: null, ai_name: PV.v.ai_name || 'הבינה שלי', words: w, question: PV.v.question } });
    if (window.DKeep) DKeep.put(a[a.length - 1]).catch(function () {}); if (!wr('dase_games_raw', a)) { MSG = 'לא נשמר. אין מקום פנוי במכשיר.'; return draw(); }
    // a word that was brought again on purpose is welcome again
    log({ ok: 1, k: 'door', n: w.length }); try { localStorage.removeItem(D); } catch (_) {} PV = null; MSG = '@done'; draw(); }

  function draw() {
    if (!el) return; var b = $('brB'), h = '';
    if (MSG === '@done') h = '<p>נשמר. המילים מחכות לך בבועות, שלוש בכל משחק.</p><div class="row" style="margin:12px 0"><a class="mbtn" style="text-decoration:none;display:inline-flex;align-items:center" href="games/bubbles.html">לבועות</a><button class="chip" data-b="more">עוד תשובה</button></div>';
    else if (PV) h = '<p>אלה המילים שהגיעו. מילה שלא מתאימה, נוגעים בה והיא יורדת.</p><div class="row" style="flex-wrap:wrap;gap:8px;margin:12px 0">' + PV.v.words.map(function (x, i) { return '<button class="chip" data-w="' + i + '" aria-pressed="' + !OFF[i] + '" style="min-height:44px;' + (OFF[i] ? 'opacity:.4;text-decoration:line-through' : '') + '">' + esc(x.label) + '</button>'; }).join('') + '</div><div class="row" style="margin:12px 0"><button class="mbtn" data-b="save">לשמור לבועות</button><button class="chip" data-b="back">חזרה</button></div>';
    else h = '<p>מדביקים כאן כל תשובה שבינה נתנה. אני אבין לאן היא שייכת.</p><textarea id="brT" rows="7" aria-label="התשובה של הבינה" placeholder="להדביק כאן">' + esc(rd(D, '')) + '</textarea><div class="row" style="margin:10px 0"><button class="mbtn" data-b="go">זהו, הבאתי</button><button class="chip" data-b="clip">להדביק מהלוח</button>' + (rd(D, '') ? '<button class="chip" data-b="wipe">לנקות</button>' : '') + '</div>';
    b.innerHTML = h + '<p role="status" style="min-height:22px;color:var(--mut)">' + (MSG === '@done' ? '' : esc(MSG)) + '</p>'; var t = $('brT'); if (t) t.oninput = function () { wr(D, t.value); }; }
  function make() { el = document.createElement('section'); el.className = 'sheet2'; el.id = 'bring'; el.setAttribute('aria-label', 'להביא תשובה מבינה'); el.innerHTML = '<div class="ph"><h2>להביא תשובה מבינה</h2><button class="ib" id="brX" aria-label="סגור">×</button></div><div id="brB"></div>'; document.body.appendChild(el);
    $('brX').onclick = close;
    el.addEventListener('click', function (e) { var w = e.target.closest('[data-w]'), b = e.target.closest('[data-b]'); if (w) { OFF[w.dataset.w] = !OFF[w.dataset.w]; return draw(); } if (!b) return; var k = b.dataset.b;
      if (k === 'go') look($('brT').value); else if (k === 'save') save(); else if (k === 'back') { PV = null; draw(); } else if (k === 'more') { MSG = ''; draw(); } else if (k === 'wipe') { try { localStorage.removeItem(D); } catch (_) {} MSG = ''; draw(); }
      else if (k === 'clip') { var no = function () { MSG = 'הדפדפן לא נותן להדביק לבד. לחיצה ארוכה בתיבה, ואז "הדבקה".'; draw(); var t = $('brT'); t && t.focus(); }; try { navigator.clipboard.readText().then(function (t) { if (t.trim()) look(t); else no(); }, no); } catch (_) { no(); } } }); }
  function close() { el && el.classList.remove('on'); }
  function open(text) { if (!el) make(); PV = null; MSG = ''; el.classList.add('on'); if (text) look(text); else draw(); }
  window.Bring = { open: open, close: close, read: read, kind: kind };

  // a link can carry an answer. The part after # never leaves the device
  var m = location.hash.match(/^#in=([\w-]{8,16000})$/);
  if (m) { history.replaceState(null, '', location.pathname); try { var bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), t = new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })); wr(D, t.slice(0, 12000)); var inv = $('invite'); if (!(inv && inv.classList.contains('on'))) setTimeout(function () { open(t.slice(0, 12000)); }, 600); } catch (_) {} }
})();
