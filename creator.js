/* DaSE|e — the creator's room, first part: ideas for everyone. The button that loads it appears only for the creator's own account.
   Nothing here changes what others see: an idea is written and tried here, and goes out with the next version. */
(function () {
  'use strict';
  if (window.Creator) return;
  var S = null, L = [], K = 'dase_creator_ideas';
  var rd = function () { try { return JSON.parse(localStorage.getItem(K)) || []; } catch (_) { return []; } }, wr = function (v) { try { localStorage.setItem(K, JSON.stringify(v)); } catch (_) {} };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var DO = { none: 'רק הודעה', ask: 'לשאול את הבינה שלו', bubbles: 'לפתוח בועות', tiles: 'לפתוח אריחים', values: 'לפתוח "מה לא למכירה"', water: 'לפתוח את המים' };
  var $ = function (s) { return S.querySelector(s); };
  var when = function (a) { var w = a.when || {}; return 'בסוף עולם' + (w.worlds ? ', אחרי ' + w.worlds + ' עולמות' : '') + (w.asked === false ? ', אם עוד לא הביא כלום מבינה' : w.gap ? ', כשחסר לדאסי משהו' : '') + (a.glow ? ' · זוהר אחד' : ''); };
  function row(a, i, mine) { return '<div class="cri"><small>' + (a.from === 'yuval' ? 'הודעה ממך' : 'מדאסי') + ' · ' + when(a) + '</small><p>' + esc(a.text === '@gap' ? 'דאסי מבקשת בעצמה את מה שחסר לה' : a.text) + '</p><div class="crr"><button class="chip" data-c="see" data-i="' + i + '" data-m="' + (mine ? 1 : 0) + '">איך זה נראה</button>' + (mine ? '<button class="chip" data-c="copy" data-i="' + i + '">להעתיק לשליחה</button><button class="chip" data-c="del" data-i="' + i + '">להסיר</button>' : '') + '</div></div>'; }
  function draw() { var m = rd(); $('#cr1').innerHTML = m.length ? '<h3>הרעיונות שלך, עוד לא אצל אף אחד</h3>' + m.map(function (a, i) { return row(a, i, 1); }).join('') : ''; $('#cr2').innerHTML = '<h3>מה כבר מגיע לכולם</h3>' + (L.length ? L.map(function (a, i) { return row(a, i, 0); }).join('') : '<p>הרשימה לא נטענה.</p>'); }
  function form() { return { id: 'y' + Date.now().toString(36), from: $('#crf').value, title: '', text: $('#crt').value.trim(), yes: 'בוא ננסה', glow: $('#crg').checked ? 1 : 0, when: { at: 'end', worlds: Math.max(0, Math.min(99, Math.round(+$('#crw').value || 0))) }, do: $('#crd').value }; }
  function build() {
    var c = document.createElement('style'); c.textContent = '#creator{position:fixed;inset:0;overflow:auto;background:var(--bg);color:var(--ink);padding:16px 18px 40px;z-index:9;display:none}#creator.on{display:block}#creator>*{max-width:560px;margin-inline:auto}#creator h2{font:500 20px Rubik,sans-serif;margin:0}#creator h3{font:500 16px Rubik,sans-serif;margin:26px 0 4px}#creator small{color:var(--mut);font-size:13px}#creator .cri{border-bottom:1px solid var(--line);padding:12px 0}#creator .cri p{margin:4px 0 8px}#creator .crr{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#creator textarea,#creator input[type=number],#creator select{border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);padding:10px 12px;min-height:46px;font:inherit;font-size:16px}#creator select{-webkit-appearance:none;appearance:none}#creator textarea{width:100%}#creator label{display:flex;gap:10px;align-items:center;justify-content:space-between;margin-top:10px}#creator input[type=number]{width:84px;text-align:center}'; document.head.appendChild(c);
    S = document.createElement('section'); S.id = 'creator'; S.setAttribute('aria-label', 'חדר היוצר');
    S.innerHTML = '<div class="ph"><h2>חדר היוצר</h2><button class="ib" id="crx" aria-label="סגור">×</button></div><small>רק אתה רואה את החדר הזה.</small><h3>רעיון חדש לכולם</h3><textarea id="crt" rows="3" maxlength="260" placeholder="מה הם יראו?" aria-label="מה הם יראו"></textarea>' +
      '<label>מי מדבר <select id="crf"><option value="dase">דאסי</option><option value="yuval">יובל</option></select></label><label>אחרי כמה עולמות <input type="number" id="crw" min="0" max="99" value="3"></label><label>מה הכפתור עושה <select id="crd">' + Object.keys(DO).map(function (k) { return '<option value="' + k + '">' + DO[k] + '</option>'; }).join('') + '</select></label><label>זוהר בסוף <input type="checkbox" id="crg"></label>' +
      '<div class="crr" style="margin-top:14px"><button class="chip" id="crp">איך זה נראה</button><button class="mbtn" id="crs">לשמור</button></div><p id="crm" role="status" style="min-height:22px;color:var(--mut)"></p><div id="cr1"></div><div id="cr2"></div><h3>אנשים והזמנות</h3><p style="color:var(--mut)">בנוי ומחכה בצד. ייכנס רק כשנהיה בטוחים, ומי שכבר בפנים יישאר בפנים.</p>';
    document.body.appendChild(S);
    $('#crx').onclick = function () { S.classList.remove('on'); };
    $('#crp').onclick = function () { var a = form(); if (!a.text) { $('#crm').textContent = 'כתוב קודם מה הם יראו.'; return; } Acts.preview(a); };
    $('#crs').onclick = function () { var a = form(); if (!a.text) { $('#crm').textContent = 'כתוב קודם מה הם יראו.'; return; } var m = rd(); m.unshift(a); wr(m.slice(0, 50)); $('#crt').value = ''; $('#crm').textContent = 'נשמר אצלך. כדי שיגיע לכולם: "להעתיק לשליחה", ולהדביק בשיחה שבה בונים את דאסי.'; draw(); };
    S.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; var i = +b.dataset.i, k = b.dataset.c, m = rd();
      if (k === 'see') Acts.preview(b.dataset.m === '1' ? m[i] : L[i]);
      else if (k === 'copy') { var t = 'רעיון לכולם בדאסי:\n' + JSON.stringify(m[i]); navigator.clipboard.writeText(t).then(function () { $('#crm').textContent = 'הועתק.'; }, function () { $('#crt').value = t; $('#crm').textContent = 'ההעתקה נחסמה. הטקסט מחכה למעלה.'; }); S.scrollTop = 0; }
      else if (k === 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'בטוח? לחץ שוב'; return; } m.splice(i, 1); wr(m); draw(); } });
  }
  window.Creator = { open: function () { if (!S) build(); S.classList.add('on'); draw(); Acts.list().then(function (l) { L = l; draw(); }); } };
})();
