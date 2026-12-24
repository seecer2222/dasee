/* Day 22b: the shared door rules in the app (the same rules as bridge/door_reply.py; tools/day22b_door_tests.py proves it).
   DOOR.header(kind, lang, date) · DOOR.parse(text) -> {obj, how, code} · DOOR.validate(obj, kind, known, lang) -> verdict.
   The RULES block below is written by tools/day22b_door_sync.py from bridge/door_rules.json. Do not edit it by hand. */
(function (root) {
  'use strict';
  var RULES = /*RULES-BEGIN*/{"accept_formats":["dase.door.reply.v0","dase.door.reply.v0.1"],"ai_names":["ChatGPT","Gemini","Claude","Perplexity","Copilot","other"],"banned":["אתה אדם ש","נוטה להיות"],"en":{"also":"We would also like:","also_items":["Up to 12 new words or short phrases for the next game, each with one line: why.","One question for the person."],"ask":"What we ask:","evidence":{"package":"finding ids","session":"round number and words from the log"},"format":"Answer in normal conversation first. At the end, return exactly one JSON between these two lines:","log":{"package":"The package:","session":"The log:"},"rules":["Suggest what is worth testing next. Do not decide who the person is: no personal labels, no \"you are someone who...\".","For each idea, say what it rests on ({evidence}) and what would disprove it (falsifier).","At most 3 hypotheses. \"Not enough data\" is allowed (insufficient_data)."],"what":{"package":"This is a DaSE|e \"door\" package: findings from one person's games, computed by fixed rules (not by an AI), dated {date}.","session":"This is the log of one game in DaSE|e (a self-discovery bubble game), from one person, dated {date}."}},"he":{"also":"נשמח גם ל:","also_items":["עד 12 מילים או ביטויים קצרים חדשים למשחק הבא, ולכל אחד שורה אחת: למה.","שאלה אחת לאדם עצמו."],"ask":"מה אנחנו מבקשים:","evidence":{"package":"מזהי ממצאים","session":"מספר סיבוב ומילים מהיומן"},"format":"ענה קודם בשיחה רגילה. בסוף החזר JSON אחד בדיוק, בין שתי השורות האלה:","log":{"package":"החבילה:","session":"היומן:"},"rules":["הצע מה כדאי לבדוק בהמשך. אל תקבע מי האדם: בלי תוויות אישיות ובלי \"אתה אדם ש...\".","לכל רעיון כתוב על מה הוא נשען ({evidence}) ומה יפריך אותו (falsifier).","עד 3 השערות. מותר לכתוב שאין מספיק מידע (insufficient_data)."],"what":{"package":"זו חבילת \"הדלת\" מ-DaSE|e: ממצאים מהמשחקים של אדם אחד, מחושבים לפי כללים קבועים (לא על ידי בינה), מתאריך {date}.","session":"זה יומן של משחק אחד ב-DaSE|e (משחק בועות לגילוי עצמי), של אדם אחד, מתאריך {date}."}},"limits":{"ai_name_chars":40,"header_chars":1200,"hypotheses":3,"label_chars":40,"question_chars":300,"reply_chars":40000,"why_chars":200,"words":12},"markers":{"end":"=== DASE REPLY END ===","start":"=== DASE REPLY START ==="},"messages":{"bad_format":{"en":"Unknown format: {v}.","he":"פורמט לא מוכר: {v}."},"bad_hypotheses":{"en":"The hypotheses list is not built correctly.","he":"רשימת ההשערות לא בנויה נכון."},"bad_words":{"en":"The word list is not built correctly.","he":"רשימת המילים לא בנויה נכון."},"broken_json":{"en":"The JSON between the marker lines is broken and cannot be read.","he":"ה-JSON שבין שורות הסימון שבור ולא ניתן לקרוא אותו."},"empty_label":{"en":"A word in the list is empty.","he":"יש מילה ריקה ברשימה."},"long_label":{"en":"A word is longer than 40 characters: \"{v}\".","he":"מילה ארוכה מ-40 תווים: \"{v}\"."},"long_question":{"en":"The question is longer than 300 characters.","he":"השאלה ארוכה מ-300 תווים."},"no_json":{"en":"No reply in the right format (JSON) was found.","he":"לא נמצאה תשובה בפורמט הנכון (JSON)."},"nothing":{"en":"The reply has no hypotheses, words or question.","he":"אין בתשובה השערות, מילים או שאלה."},"too_long":{"en":"The reply is too long (over {n} characters).","he":"התשובה ארוכה מדי (יותר מ-{n} תווים)."},"too_many_hypotheses":{"en":"More than 3 hypotheses ({n}).","he":"יש יותר מ-3 השערות ({n})."},"too_many_words":{"en":"More than 12 words ({n}).","he":"יש יותר מ-12 מילים ({n})."}},"note":"Day 22b: ONE rules file for the PC door (bridge/door_v0.py) and the bubbles copy/paste (assets/bubbles/door.js embeds this file; tools/day22b_door_sync.py writes it there, tools/day22b_door_tests.py proves they are equal).","reasons":{"label_wording":{"en":"personal label wording","he":"ניסוח של תווית אישית"},"no_evidence":{"en":"no evidence","he":"חסר על מה היא נשענת"},"no_falsifier":{"en":"no falsifier","he":"חסר מה יפריך אותה"},"not_object":{"en":"not built correctly","he":"לא בנוי נכון"},"unknown_evidence":{"en":"unknown evidence id","he":"מזהה ממצא לא מוכר"}},"reply_format":"dase.door.reply.v0.1","template":"{\"format\":\"dase.door.reply.v0.1\",\"ai_name\":\"\",\"hypotheses\":[{\"statement\":\"\",\"evidence\":[\"\"],\"falsifier\":\"\",\"proposed_test\":\"\"}],\"words\":[{\"label\":\"\",\"why\":\"\"}],\"question_for_user\":\"\",\"insufficient_data\":false}","version":"door.header.v0.1"}/*RULES-END*/;
  var LIM = RULES.limits;
  function T(lang) { return RULES[lang === 'en' ? 'en' : 'he']; }

  function header(kind, lang, date) {
    var t = T(lang), ev = t.evidence[kind], lines = [t.what[kind].replace('{date}', date || ''), t.ask];
    t.rules.forEach(function (r, i) { lines.push((i + 1) + '. ' + r.replace('{evidence}', ev)); });
    lines.push(t.also);
    t.also_items.forEach(function (a) { lines.push('- ' + a); });
    lines.push(t.format, RULES.markers.start, RULES.template, RULES.markers.end, t.log[kind]);
    return lines.join('\n') + '\n';
  }

  function msg(code, lang, kw) {
    var s = RULES.messages[code][lang === 'en' ? 'en' : 'he'];
    for (var k in (kw || {})) s = s.split('{' + k + '}').join(String(kw[k]));
    return s;
  }

  function stripFences(s) {
    s = s.trim();
    if (s.indexOf('```') === 0) {
      var nl = s.indexOf('\n');
      s = nl >= 0 ? s.slice(nl + 1) : '';
      var r = s.replace(/\s+$/, '');
      if (r.slice(-3) === '```') s = r.slice(0, -3);
    }
    return s.trim();
  }

  function balancedObjects(text) {
    var out = [];
    for (var start = text.length - 1; start >= 0; start--) {
      if (text[start] !== '{') continue;
      var depth = 0, ins = false, esc = false;
      for (var j = start; j < text.length; j++) {
        var ch = text[j];
        if (ins) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') ins = false; }
        else if (ch === '"') ins = true;
        else if (ch === '{') depth++;
        else if (ch === '}') { depth--; if (depth === 0) { out.push(text.slice(start, j + 1)); break; } }
      }
    }
    return out;
  }

  function isObj(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }

  function parse(text) {
    text = text || '';
    if (text.length > LIM.reply_chars) return { obj: null, how: 'none', code: 'too_long' };
    var m = RULES.markers, obj;
    if (text.indexOf(m.start) >= 0) {
      var body = text.slice(text.lastIndexOf(m.start) + m.start.length);
      if (body.indexOf(m.end) >= 0) body = body.slice(0, body.indexOf(m.end));
      try { obj = JSON.parse(stripFences(body)); } catch (e) { return { obj: null, how: 'markers', code: 'broken_json' }; }
      return isObj(obj) ? { obj: obj, how: 'markers', code: null } : { obj: null, how: 'markers', code: 'broken_json' };
    }
    try { obj = JSON.parse(stripFences(text)); if (isObj(obj)) return { obj: obj, how: 'whole', code: null }; } catch (e) { /* not the whole text */ }
    var c = balancedObjects(text);
    for (var i = 0; i < c.length; i++) {
      try { obj = JSON.parse(c[i]); } catch (e) { continue; }
      if (isObj(obj) && ('hypotheses' in obj || 'words' in obj || String(obj.format || '').indexOf('dase.door.reply') === 0)) return { obj: obj, how: 'scan', code: null };
    }
    return { obj: null, how: 'none', code: 'no_json' };
  }

  function s(v) { return typeof v === 'string' ? v.trim() : ''; }
  function plen(x) { return Array.from(x).length; }       /* code points, like Python len() */
  function pslice(x, n) { return Array.from(x).slice(0, n).join(''); }

  function validate(obj, kind, known, lang) {
    kind = kind || 'session';
    var v = { ok: false, errors: [], codes: [], format: null, hypotheses: [], rejected: [], words: [], question: null, ai_name: null, insufficient_data: false };
    function err(code, kw) { v.codes.push(code); v.errors.push(msg(code, lang, kw)); }
    if (!isObj(obj)) { err('no_json'); return v; }
    var fmt = obj.format === undefined ? null : obj.format;
    v.format = fmt;
    if (fmt !== null && RULES.accept_formats.indexOf(fmt) < 0) err('bad_format', { v: pslice(String(fmt), 60) });
    var hyps = obj.hypotheses === undefined || obj.hypotheses === null ? [] : obj.hypotheses;
    if (!Array.isArray(hyps)) { err('bad_hypotheses'); hyps = []; }
    if (hyps.length > LIM.hypotheses) err('too_many_hypotheses', { n: hyps.length });
    var words = obj.words === undefined || obj.words === null ? [] : obj.words;
    if (!Array.isArray(words)) { err('bad_words'); words = []; }
    if (words.length > LIM.words) err('too_many_words', { n: words.length });
    var seen = {};
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!isObj(w)) { err('bad_words'); break; }
      var lab = s(w.label);
      if (!lab) { err('empty_label'); continue; }
      if (plen(lab) > LIM.label_chars) { err('long_label', { v: pslice(lab, 60) }); continue; }
      if (seen[lab]) continue;
      seen[lab] = 1;
      var why = s(w.why) || s(w.note);
      v.words.push({ label: lab, why: pslice(why, LIM.why_chars) || null });
    }
    var q = typeof obj.question_for_user === 'string' ? obj.question_for_user : null;
    if (q && plen(q.trim()) > LIM.question_chars) err('long_question');
    v.question = s(q) || null;
    v.ai_name = pslice(s(obj.ai_name), LIM.ai_name_chars) || null;
    v.insufficient_data = obj.insufficient_data === true;
    var kn = {}; (known || []).forEach(function (k) { kn[k] = 1; });
    hyps.slice(0, LIM.hypotheses).forEach(function (h, idx) {
      if (!isObj(h)) { v.rejected.push({ index: idx, reasons: ['not_object'] }); return; }
      var r = [];
      if (!s(h.falsifier)) r.push('no_falsifier');
      var ev = Array.isArray(h.evidence) ? h.evidence.filter(function (e) { return s(e); }) : [];
      if (!ev.length) r.push('no_evidence');
      else if (kind === 'package' && ev.some(function (e) { return !kn[e]; })) r.push('unknown_evidence');
      var st = String(h.statement === undefined || h.statement === null ? '' : h.statement);
      if (RULES.banned.some(function (b) { return st.indexOf(b) >= 0; })) r.push('label_wording');
      if (r.length) v.rejected.push({ index: idx, reasons: r });
      else v.hypotheses.push({ statement: s(h.statement), evidence: ev, falsifier: s(h.falsifier), proposed_test: s(h.proposed_test) || null });
    });
    if (!v.codes.length && !(v.hypotheses.length || v.words.length || v.question || v.insufficient_data || v.rejected.length)) err('nothing');
    v.ok = !v.codes.length;
    return v;
  }

  function reasonText(code, lang) { return RULES.reasons[code][lang === 'en' ? 'en' : 'he']; }

  root.DOOR = { RULES: RULES, header: header, parse: parse, validate: validate, msg: msg, reasonText: reasonText };
})(typeof window !== 'undefined' ? window : globalThis);
