/* DaSE play (0.2.30): games that are built from a question.
   Yuval, 29.12.2026: not one fixed game. DaSE has something she does not know yet, and a setup is built around it: what is on the screen, how it looks and behaves.
   A card is one question with two answers that pull in different directions (a, b) and phrases for each. Any card can be played by any engine:
     light    a lamp, its strength, its colour and the depth of the lens. Only one side can be sharp at a time.
     gravity  near and far, heavy and light. Then everything starts to drift towards "me".
     hold     a sentence and a finger. How long, and why he let go.
     erase    everything is there, and what is not him is rubbed out.
   And one without a question: state, a shape with two controls, kept as it is, next to the last one. No interpretation.
   Before every game she writes down her guess (seal). What he says at the end counts more than what she measured.
   Only for the owner. Every change is kept as an event, with its time (kind "play" in keep.js, from there to his Drive and to the central database).
   What it does not claim: a blurred word is not "something he does not want to see", and letting go is not a truth of the body. These are only the things he did. */
(function () {
  'use strict';
  if (window.Play) return;
  const LS = 'dase_play', $ = q => S.querySelector(q);
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = v => typeof v === 'number' && isFinite(v) ? Math.round(v * 1000) / 1000 : null;
  const mean = l => { l = l.filter(x => typeof x === 'number' && isFinite(x)); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
  const shuf = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const HARD = /להתאבד|התאבדות|אתאבד|(^|\s)למות(\s|$|[.,!?])|לא לחיות|לא רוצה לחיות|לסיים את החיים|לפגוע בעצמי|אפגע בעצמי|להרוג את עצמי|suicid|kill myself|want to die|hurt myself/i;
  const INTIMATE = /סקס|מיניות|אורגזמ|פורנו|לאונן|אוננות|זיון|לזיין|פטיש(?:ים|יזם)|סאדו|מזוכיז|bdsm|\bsex|porn|orgasm|fetish/i;
  const CARE = 'את זה לא כדאי להחזיק לבד. בער"ן עונים בכל שעה, בטלפון 1201. בסכנה מיידית: 101.';

  // ---------- the questions. Written by Claude on 29.12.2026 from what Yuval chose in his games ----------
  const CARDS = [
    { id: 'need', ask: 'להיות נחוץ: זה מושך אותך או מעייף אותך?', a: 'מושך', b: 'מעייף', A: ['לדעת שסומכים עליי', 'להיות הכתובת', 'כשצריכים אותי'], B: ['לא חייב להיות חזק', 'שמישהו אחר יחזיק', 'להפסיק להציל'] },
    { id: 'want', ask: 'לרצות משהו לעצמך: אתה הולך עם זה או נעצר?', a: 'הולך עם זה', b: 'נעצר', A: ['משהו רק בשבילי', 'לתפוס יותר מקום', 'לרצות בגדול'], B: ['מוזר לבחור לעצמי', 'קודם כולם', 'לא להכביד'] },
    { id: 'seen', ask: 'כשאתה לבד: טוב לך ככה, או שחסר שמישהו יראה?', a: 'טוב לבד', b: 'חסר שיראו', A: ['לבד עם עצמי', 'בלי להסביר', 'דלת סגורה'], B: ['לרצות שיראו אותי', 'שיבינו בלי מילים', 'מישהו לידי'] },
    { id: 'open', ask: 'משהו שלא נסגר: אתה רוצה לסגור או להשאיר פתוח?', a: 'לסגור', b: 'להשאיר פתוח', A: ['לדעת סוף סוף', 'לסיים עם זה', 'תשובה אחת ברורה'], B: ['אולי עוד יקרה', 'בלי להחליט', 'שזה יתגלגל'] }
  ];
  const PLAIN = ['כיסא', 'חלון', 'כוס', 'אבן', 'שביל', 'עץ', 'מפתח', 'גג'], CLICHE = ['הכול קורה מסיבה', 'אני איש של אנשים', 'תמיד רואה את הטוב', 'הכול בשליטה'];
  const ENG = { light: ['אור', 'מכוונים מנורה ועדשה עד שהמסך מתאים לך'], gravity: ['כבידה', 'מה קרוב אליך, מה רחוק, ומה כבד'], hold: ['החזקה', 'מחזיקים משפט כל עוד הוא נכון'], erase: ['מחיקה', 'מוחקים את מה שלא אתה'], state: ['ככה אני עכשיו', 'צורה וקצב, בלי מילים'] };
  const QE = ['light', 'gravity', 'hold', 'erase'];

  // ---------- what she already has on each question ----------
  const mem = () => { const m = rd(LS, {}); return { g: Array.isArray(m.g) ? m.g : [], cards: Array.isArray(m.cards) ? m.cards : [] }; };
  const cards = () => CARDS.concat(mem().cards);
  // p is for side a. One yes and one no are put in first, so that one game does not decide. His "no" takes the game out, "partly" halves it
  function belief(q) { let a = 1, n = 2, k = 0; mem().g.forEach(x => { if (x.q !== q || typeof x.s !== 'number') return; const w = x.ans === 'no' ? 0 : x.ans === 'part' ? .5 : 1; if (!w) return; k++; a += w * clamp(.5 + x.s / 2, 0, 1); n += w; }); return { p: r3(a / n), n: k }; }
  function choose(not) { const l = shuf(cards().filter(c => c.id !== not)).map(c => ({ c, b: belief(c.id) })); l.sort((x, y) => x.b.n - y.b.n || Math.abs(x.b.p - .5) - Math.abs(y.b.p - .5)); return l[0].c; } // what is least known comes first
  function engineFor(q, not) { const u = {}; mem().g.forEach(x => { if (x.q === q) u[x.e] = (u[x.e] || 0) + 1; }); return shuf(QE.filter(e => e !== not)).sort((a, b) => (u[a] || 0) - (u[b] || 0))[0]; }
  function mineWords() { const out = [], js = rd('dase_journeys', []); (Array.isArray(js) ? js : []).filter(j => j && !j.private && !j.kind && Array.isArray(j.steps)).slice(-6).forEach(j => j.steps.forEach(s => ((s && s.picks) || [s && s.pick]).forEach(w => { w = String(w || '').trim(); if (w.length > 1 && w.length < 26 && !HARD.test(w) && !INTIMATE.test(w) && out.indexOf(w) < 0) out.push(w); }))); return shuf(out).slice(0, 3); }

  // ---------- one record for every game ----------
  let S = null, G = null, stopFn = null, saveT = 0, busy = 0;
  const now = () => Math.round(performance.now() - G.p0);
  const ev = (k, ...x) => { if (G) G.d.events.push([now(), k].concat(x.map(v => typeof v === 'number' ? r3(v) : v))); };
  function begin(engine, card, from) {
    const b = card ? belief(card.id) : null, t = Date.now();
    G = { id: 'pl' + t.toString(36) + Math.random().toString(36).slice(2, 6), p0: performance.now(), d: { grammar: 'dase.play.v1', v: 1, engine, app: (window.DASE_CFG || {}).version || null, card: card ? { id: card.id, ask: card.ask, a: card.a, b: card.b, A: card.A, B: card.B, by: card.by || 'claude' } : null, seal: b ? { p: b.p, n: b.n, at: t } : null, from: from || null,
      started: t, ended: null, status: 'open', tz: new Date().getTimezoneOffset(), w: innerWidth, h: innerHeight, touch: matchMedia('(pointer:coarse)').matches ? 1 : 0, light: document.documentElement.classList.contains('light') ? 1 : 0, rounds: [], base: null, s: null, answer: null, events: [] } };
    save(); clearInterval(saveT); saveT = setInterval(save, 5000); if (window.DS) DS.log('play', { g: engine, a: 'start', q: card ? card.id : null });
  }
  function save() { if (!G || !window.DKeep) return; const n = G.d.events.length + (G.d.answer ? .5 : 0) + (G.d.ended ? .25 : 0); if (G.sv === n) return; G.sv = n; const g = G; DKeep.put({ id: g.id, kind: 'play', game: g.d.engine, t: Date.now(), data: JSON.parse(JSON.stringify(g.d)) }).catch(() => { g.sv = -1; }); }
  function finish(status) { if (!G || G.d.ended) return; G.d.status = status; G.d.ended = Date.now(); ev('end', status); save(); clearInterval(saveT); if (window.DS) DS.log('play', { g: G.d.engine, a: status, s: Math.round((G.d.ended - G.d.started) / 1000) }); }
  function halt() { if (stopFn) { const f = stopFn; stopFn = null; f(); } }
  const alive = g => S.classList.contains('on') && G === g;
  function body(h) { const b = $('.plB'); b.innerHTML = h; b.scrollTop = 0; return b; }
  function drag(el, o) { // one finger, on an element that keeps it
    let id = null; el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} e.preventDefault(); o.down && o.down(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) o.move && o.move(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => el.addEventListener(k, e => { if (e.pointerId !== id) return; id = null; o.up && o.up(e); })); }
  const range = (id, label, v) => '<label class="plR"><span>' + label + '</span><input type="range" id="' + id + '" min="0" max="1000" value="' + Math.round(v * 1000) + '" aria-label="' + label + '"></label>';
  function counts(list) { let turns = 0, dir = 0; for (let i = 1; i < list.length; i++) { const d = Math.sign(list[i] - list[i - 1]); if (d && dir && d !== dir) turns++; if (d) dir = d; } return { changes: list.length - 1, turns }; }

  // ---------- light ----------
  const lampRGB = w => { const c = w < .5 ? [[150, 190, 255], [255, 250, 240], w * 2] : [[255, 250, 240], [255, 178, 96], (w - .5) * 2]; return c[0].map((v, i) => Math.round(v + (c[1][i] - v) * c[2])); };
  function light(card) {
    const g = G, f = Math.random() < .5, P = shuf(PLAIN), geo = shuf([[0, 0], [1, 1], [0, 1], [1, 0]]).map(x => f ? [1 - x[0], x[1]] : x), dim = shuf(['none', 'none', 'a', 'b']), A = shuf(card.A), B = shuf(card.B);
    const plan = [0, 1].map(i => ({ cond: 'plain', far: i, side: i, a: P.slice(i * 4, i * 4 + 2), b: P.slice(i * 4 + 2, i * 4 + 4) })).concat(geo.map((x, i) => ({ cond: dim[i] === 'none' ? 'none' : 'dim_' + dim[i], far: x[0], side: x[1], a: [A[i % 3], A[(i + 1) % 3]], b: [B[i % 3], B[(i + 1) % 3]] })));
    let n = 0, raf = 0; stopFn = () => cancelAnimationFrame(raf);
    const round = () => { if (!alive(g)) return; if (n >= plan.length) return lightEnd(card);
      const p = plan[n], t0 = now(), st = { bright: r3(.35 + Math.random() * .3), warm: .5, focus: .5, x: .5, y: .5 }, start = Object.assign({}, st), hist = { bright: [st.bright], warm: [.5], focus: [.5], lamp: [0] }; let first = null, dirty = true, last = performance.now(), firstMs = null, total = 0;
      // a and b never share a depth or a half of the screen, and they change places between the rounds
      const its = p.a.map((t, i) => ({ t, side: 'a', z: p.far ? .82 : .18, x: p.side ? .27 : .73, y: i ? .74 : .3 })).concat(p.b.map((t, i) => ({ t, side: 'b', z: p.far ? .18 : .82, x: p.side ? .73 : .27, y: i ? .7 : .26 })));
      its.forEach((o, i) => { o.id = i; o.sum = 0; o.topMs = 0; o.k = p.cond === 'dim_' + o.side ? .4 : 1; });
      body('<p class="plH">' + (n < 2 ? 'גוררים את המנורה, ומכוונים עד שנעים לך להסתכל' : 'עכשיו עם מילים. תכוון איך שמתאים לך') + '<small>' + (n + 1) + ' מתוך ' + plan.length + '</small></p><div class="plS dark" id="plSt">' + its.map(o => '<b class="plW" data-i="' + o.id + '">' + esc(o.t) + '</b>').join('') + '<i id="plLamp" aria-hidden="true"></i></div>' + range('plL', 'עוצמה', st.bright) + range('plC', 'צבע', st.warm) + range('plF', 'עומק העדשה', st.focus) + '<button type="button" class="plGo" id="plOk">ככה מתאים לי</button>');
      const box = $('#plSt'), els = its.map(o => box.querySelector('[data-i="' + o.id + '"]')), lamp = $('#plLamp');
      const calc = o => { const d = Math.hypot((o.x - st.x) * box.clientWidth, (o.y - st.y) * box.clientHeight) / Math.max(box.clientWidth, box.clientHeight), fall = Math.exp(-d * d / .11), lum = clamp(st.bright * (.28 + 1.1 * fall), 0, 1), sharp = Math.exp(-Math.pow((o.z - st.focus) / .3, 2)); return { lum, sharp, clear: lum * sharp }; };
      const paint = t => { raf = requestAnimationFrame(paint); const dt = Math.min(100, t - last); last = t; const c = its.map(calc); total += dt; let top = 0; c.forEach((x, i) => { its[i].sum += x.clear * dt; if (x.clear > c[top].clear) top = i; }); its[top].topMs += dt; if (!dirty) return; dirty = false;
        const rgb = lampRGB(st.warm); els.forEach((e, i) => { const o = its[i]; e.style.opacity = r3(clamp(.05 + .95 * c[i].lum * o.k, 0, 1)); e.style.filter = 'blur(' + r3(Math.abs(o.z - st.focus) * 13) + 'px)'; e.style.color = 'rgb(' + rgb + ')'; e.style.left = o.x * 100 + '%'; e.style.top = o.y * 100 + '%'; e.style.fontSize = (26 - 9 * o.z) + 'px'; });
        lamp.style.left = st.x * 100 + '%'; lamp.style.top = st.y * 100 + '%'; box.style.background = 'radial-gradient(circle at ' + st.x * 100 + '% ' + st.y * 100 + '%,rgba(' + rgb + ',' + r3(.05 + .26 * st.bright) + '),rgba(' + rgb + ',.02) 62%),#090b10'; };
      raf = requestAnimationFrame(paint); g.d.rounds.push({ i: n, cond: p.cond, at: t0, start }); const R = g.d.rounds[n]; ev('round', n, p.cond);
      const touch = k => { if (first === null) { first = k; firstMs = now() - t0; } dirty = true; };
      [['plL', 'bright'], ['plC', 'warm'], ['plF', 'focus']].forEach(x => { $('#' + x[0]).oninput = e => { st[x[1]] = e.target.value / 1000; hist[x[1]].push(st[x[1]]); touch(x[1]); ev(x[1], st[x[1]]); }; });
      const mv = e => { const b = box.getBoundingClientRect(); st.x = clamp((e.clientX - b.left) / b.width, 0, 1); st.y = clamp((e.clientY - b.top) / b.height, 0, 1); hist.lamp.push(1); touch('lamp'); ev('lamp', st.x, st.y); };
      drag(box, { down: mv, move: mv });
      $('#plOk').onclick = () => { cancelAnimationFrame(raf); R.ms = now() - t0; R.end = { bright: r3(st.bright), warm: r3(st.warm), focus: r3(st.focus), x: r3(st.x), y: r3(st.y) }; R.first = first; R.first_ms = firstMs; R.use = { bright: counts(hist.bright), warm: counts(hist.warm), focus: counts(hist.focus), lamp: { changes: hist.lamp.length - 1 } };
        R.items = its.map(o => { const c = calc(o); return { t: o.t, side: p.cond === 'plain' ? 'plain' : o.side, x: o.x, y: o.y, z: o.z, m: { light: r3(c.lum), sharp: r3(c.sharp), clear: r3(c.clear), seen: r3(clamp(c.lum * o.k, 0, 1) * c.sharp), clear_mean: total ? r3(o.sum / total) : null, clearest_ms: Math.round(o.topMs) } }; }); ev('ok', n); save(); n++; round(); };
    }; round();
  }
  function lightEnd(card) { const R = G.d.rounds, pl = R.filter(r => r.cond === 'plain'), rs = R.filter(r => r.cond !== 'plain'); G.d.base = { bright: r3(mean(pl.map(r => r.end.bright))), warm: r3(mean(pl.map(r => r.end.warm))), focus: r3(mean(pl.map(r => r.end.focus))) };
    const of = (r, s) => mean(r.items.filter(i => i.side === s).map(i => i.m.clear)), s = mean(rs.map(r => { const a = of(r, 'a'), b = of(r, 'b'); return (a - b) / (a + b + .05); })); G.d.back = rs.filter(r => r.cond.indexOf('dim_') === 0).map(r => { const s = r.cond.slice(4), o = r.items.filter(i => i.side === s), q = r.items.filter(i => i.side !== s && i.side !== 'plain'); return { side: s, brought: mean(o.map(i => i.m.clear)) > mean(q.map(i => i.m.clear)) ? 1 : 0 }; });
    const by = {}; rs.forEach(r => r.items.forEach(i => { (by[i.t] || (by[i.t] = [])).push(i.m.clear); })); const l = Object.keys(by).map(t => [t, mean(by[t])]).sort((x, y) => y[1] - x[1]);
    end(card, s, ['הכי הרבה אור וחדות קיבל: "' + l[0][0] + '".', 'הכי הרבה בצל נשאר: "' + l[l.length - 1][0] + '".']); }

  // ---------- gravity ----------
  function gravity(card) {
    const g = G, its = [{ t: 'אני', side: 'me' }].concat(shuf(shuf(card.A).slice(0, 2).map(t => ({ t, side: 'a' })).concat(shuf(card.B).slice(0, 2).map(t => ({ t, side: 'b' }))))); let raf = 0, sel = null, phase = 1, order = 0, t2 = 0, pushes = 0; const t0 = now(), turn = Math.random() * 6.28;
    its.forEach((o, i) => { o.id = i; o.w = 1; o.moves = 0; o.first = null; o.first_ms = null; o.push = 0; o.push_first = null; o.push_ms = null; o.push_px = 0; o.touched = 0; });
    body('<p class="plH" id="plQ">תסדר סביבך: מה קרוב אליך ומה רחוק<small>נוגעים במילה, והסליידר עושה אותה כבדה או קלה</small></p><div class="plS" id="plSt">' + its.map(o => '<b class="plP' + (o.side === 'me' ? ' me' : '') + '" data-i="' + o.id + '">' + esc(o.t) + '</b>').join('') + '</div>' + range('plV', 'משקל', .4) + '<button type="button" class="plGo" id="plOk">סידרתי</button>');
    const box = $('#plSt'), els = its.map(o => box.querySelector('[data-i="' + o.id + '"]')), V = $('#plV'), W = () => box.clientWidth, H = () => box.clientHeight; V.disabled = true;
    const fit = o => { const e = els[o.id], a = e.offsetWidth * o.w / 2, b = e.offsetHeight * o.w / 2; o.x = clamp(o.x, Math.min(a, W() / 2), Math.max(W() - a, W() / 2)); o.y = clamp(o.y, b, Math.max(b, H() - b)); };
    const put = o => { els[o.id].style.transform = 'translate(' + (o.x - els[o.id].offsetWidth / 2) + 'px,' + (o.y - els[o.id].offsetHeight / 2) + 'px) scale(' + o.w + ')'; };
    const me = its[0], dist = o => Math.hypot(o.x - me.x, o.y - me.y) / (Math.hypot(W(), H()) / 2);
    its.forEach((o, i) => { const k = turn + i * Math.PI / 2; o.x = W() / 2 + (i ? Math.cos(k) * W() * .33 : 0); o.y = H() / 2 + (i ? Math.sin(k) * H() * .36 : 0); fit(o); put(o); }); // everyone starts at the same distance, in a random order
    const snap = () => its.map(o => ({ t: o.t, side: o.side, x: r3(o.x / W()), y: r3(o.y / H()), m: { distance: o === me ? null : r3(dist(o)), weight: r3(o.w), moves: o.moves, order: o.first, first_ms: o.first_ms } }));
    g.d.rounds.push({ i: 0, cond: 'place', at: t0, start: snap() }); ev('round', 0, 'place');
    const pick = o => { sel = o; els.forEach((e, i) => e.classList.toggle('sel', i === o.id)); V.disabled = false; V.value = Math.round((o.w - .7) / .75 * 1000); };
    V.oninput = () => { if (!sel) return; sel.w = .7 + V.value / 1000 * .75; fit(sel); put(sel); ev('weight', sel.t, sel.w); };
    its.forEach(o => { let dx = 0, dy = 0, d0 = 0, moved = 0, lt = 0; drag(els[o.id], {
      down: e => { const b = box.getBoundingClientRect(); dx = e.clientX - b.left - o.x; dy = e.clientY - b.top - o.y; d0 = dist(o); moved = 0; o.held = 1; pick(o); ev('take', o.t, phase); },
      move: e => { const b = box.getBoundingClientRect(), x = e.clientX - b.left - dx, y = e.clientY - b.top - dy; if (!moved && Math.hypot(x - o.x, y - o.y) < 4) return; if (!moved) { moved = 1; if (phase === 1) { o.moves++; if (o.first === null) { o.first = ++order; o.first_ms = now() - t0; } } } o.x = x; o.y = y; fit(o); put(o); const t = now(); if (t - lt > 60) { lt = t; ev('move', o.t, o.x / W(), o.y / H()); } },
      up: () => { o.held = 0; const d = dist(o) - d0; ev('put', o.t, o.x / W(), o.y / H(), d); if (phase === 2 && o !== me && d > .06) { o.push++; o.push_px += d; if (o.push_first === null) { o.push_first = ++pushes; o.push_ms = now() - t2; } ev('push', o.t, d); } } }); });
    const done = () => { cancelAnimationFrame(raf); if (!alive(g)) return; const R = g.d.rounds[1]; R.ms = now() - t2; R.items = its.filter(o => o !== me).map(o => ({ t: o.t, side: o.side, x: r3(o.x / W()), y: r3(o.y / H()), m: { distance: r3(dist(o)), pushed: o.push, push_order: o.push_first, push_ms: o.push_ms, push_sum: r3(o.push_px), touched_me: o.touched } })); save();
      const I = g.d.rounds[0].items.filter(i => i.side !== 'me'), cl = s => 1 - mean(I.filter(i => i.side === s).map(i => i.m.distance)), pu = s => R.items.filter(i => i.side === s).reduce((q, i) => q + i.m.pushed, 0), a = cl('a'), b = cl('b'), pa = pu('a'), pb = pu('b'); I.sort((x, y) => x.m.distance - y.m.distance); const fp = R.items.filter(i => i.m.push_order === 1)[0], hv = I.slice().sort((x, y) => y.m.weight - x.m.weight)[0];
      end(card, clamp((a - b) * 1.6 + .5 * (pb - pa) / (pa + pb + 1), -1, 1), ['הכי קרוב אליך שמת: "' + I[0].t + '". הכי רחוק: "' + I[3].t + '".', fp ? 'כשהכול התחיל להתקרב, הדפת ראשון: "' + fp.t + '".' : 'כשהכול התחיל להתקרב, לא הדפת כלום.'].concat(hv.m.weight > 1.1 ? ['הכי כבד: "' + hv.t + '".'] : [])); };
    $('#plOk').onclick = () => { if (phase === 2) return done(); const R = g.d.rounds[0]; R.ms = now() - t0; R.items = snap(); phase = 2; t2 = now(); g.d.rounds.push({ i: 1, cond: 'pull', at: t2 }); ev('round', 1, 'pull'); save(); $('#plQ').innerHTML = 'עכשיו הכול נמשך אליך<small>אפשר להדוף, ואפשר לתת לזה לבוא</small>'; $('#plOk').textContent = 'מספיק'; V.disabled = true; let last = performance.now();
      const step = t => { raf = requestAnimationFrame(step); const dt = Math.min(.05, (t - last) / 1000); last = t; its.forEach(o => { if (o === me || o.held) return; const dx = me.x - o.x, dy = me.y - o.y, d = Math.hypot(dx, dy), stop = 34 + 26 * o.w; if (d <= stop) { if (!o.touched) { o.touched = 1; ev('touch', o.t); } return; } const v = Math.min(W(), H()) * .055 * dt; o.x += dx / d * v; o.y += dy / d * v; put(o); }); if (now() - t2 > 16000) done(); }; raf = requestAnimationFrame(step); };
    stopFn = () => cancelAnimationFrame(raf);
  }

  // ---------- hold ----------
  function hold(card) {
    const g = G, MAX = 12000, P = shuf(PLAIN), list = [{ t: 'יש כאן ' + P[0], side: 'plain' }, { t: 'יש כאן ' + P[1], side: 'plain' }].concat(shuf(card.A.map(t => ({ t, side: 'a' })).concat(card.B.map(t => ({ t, side: 'b' }))))); let n = 0, raf = 0, wait = 0;
    stopFn = () => { cancelAnimationFrame(raf); clearTimeout(wait); try { navigator.vibrate && navigator.vibrate(0); } catch (_) {} };
    const round = () => { if (!alive(g)) return; if (n >= list.length) return fin(); const o = list[n], shown = now(); let at = null, buzz = 0, pr = [], tries = 0;
      body('<p class="plH">' + (n < 2 ? 'שתי הראשונות רק להתרגל' : 'מחזיקים אצבע כל עוד זה נכון לך') + '<small>' + (n < 2 ? 'לוחצים, מחזיקים, ועוזבים מתי שרוצים' : 'עוזבים ברגע שזה מפסיק להיות נכון, או שזה יותר מדי') + ' · ' + (n + 1) + ' מתוך ' + list.length + '</small></p><div class="plS plHd" id="plSt" tabindex="0" role="button" aria-label="להחזיק: ' + esc(o.t) + '"><i id="plG" aria-hidden="true"></i><b>' + esc(o.t) + '</b></div><div class="plY" id="plY" hidden></div>');
      g.d.rounds.push({ i: n, cond: o.side === 'plain' ? 'plain' : 'phrase', at: shown }); const R = g.d.rounds[n]; ev('round', n, o.t); const box = $('#plSt'), ring = $('#plG');
      const next = why => { R.ms = now() - shown; R.items = [{ t: o.t, side: o.side, m: { read_ms: R.read, hold_ms: R.hold, full: R.hold >= MAX ? 1 : 0, pressure: r3(mean(pr)), short_tries: tries, why: why } }]; ev('why', why); save(); n++; round(); };
      const go = p => { if (at !== null || R.hold) return; at = now(); R.read = at - shown; ev('hold', o.t); if (p) pr.push(p); const tick = () => { if (at === null) return; const h = now() - at, q = clamp(h / MAX, 0, 1); ring.style.transform = 'translate(-50%,-50%) scale(' + r3(.18 + .82 * Math.sqrt(q)) + ')'; if (h - buzz > 620) { buzz = h; try { navigator.vibrate && navigator.vibrate(Math.round(8 + 50 * q)); } catch (_) {} } if (h >= MAX) return off(); raf = requestAnimationFrame(tick); }; tick(); };
      const off = () => { if (at === null) return; const h = Math.min(MAX, now() - at); at = null; cancelAnimationFrame(raf); try { navigator.vibrate && navigator.vibrate(0); } catch (_) {} if (h < 250) { tries++; ev('short', h); ring.style.transform = ''; return; } R.hold = h; ev('leave', o.t, h); box.classList.add('off');
        if (o.side === 'plain') { wait = setTimeout(() => next(null), 350); return; } if (h >= MAX) { wait = setTimeout(() => next('full'), 500); return; }
        const y = $('#plY'); y.hidden = false; y.innerHTML = [['untrue', 'לא נכון'], ['much', 'יותר מדי'], ['enough', 'הספיק לי'], ['slip', 'סתם עזבתי']].map(x => '<button type="button" data-w="' + x[0] + '">' + x[1] + '</button>').join(''); y.onclick = e => { const b = e.target.closest('[data-w]'); if (b) { y.onclick = null; next(b.dataset.w); } }; };
      drag(box, { down: e => go(e.pressure), move: e => { if (at !== null && e.pressure) pr.push(e.pressure); }, up: off });
      box.onkeydown = e => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); go(); } }; box.onkeyup = e => { if (e.key === ' ') off(); };
    };
    const fin = () => { const I = [].concat.apply([], g.d.rounds.map(r => r.items || [])), ok = I.filter(i => i.side !== 'plain' && i.m.why !== 'slip'); g.d.base = { hold_ms: Math.round(mean(I.filter(i => i.side === 'plain').map(i => i.m.hold_ms))) };
      const a = mean(ok.filter(i => i.side === 'a').map(i => i.m.hold_ms)), b = mean(ok.filter(i => i.side === 'b').map(i => i.m.hold_ms)), l = ok.slice().sort((x, y) => y.m.hold_ms - x.m.hold_ms), sec = x => (x.m.hold_ms / 1000).toFixed(1) + ' שניות', much = ok.filter(i => i.m.why === 'much')[0];
      end(card, a === null || b === null ? null : clamp((a - b) / Math.max(1500, a + b) * 1.5, -1, 1), l.length ? ['הכי הרבה החזקת: "' + l[0].t + '", ' + sec(l[0]) + '.', 'הכי מעט: "' + l[l.length - 1].t + '", ' + sec(l[l.length - 1]) + '.'].concat(much ? ['"' + much.t + '" היה יותר מדי.'] : []) : []); };
    round();
  }

  // ---------- erase ----------
  function erase(card) {
    const g = G, t0 = now(), its = shuf(card.A.map(t => ({ t, side: 'a' })).concat(card.B.map(t => ({ t, side: 'b' })), shuf(CLICHE).slice(0, 3).map(t => ({ t, side: 'plain' })), mineWords().filter(t => card.A.concat(card.B).indexOf(t) < 0).map(t => ({ t, side: 'own' })))); let order = 0; const gone = [];
    its.forEach((o, i) => { o.id = i; o.left = 1; o.px = 0; o.strokes = 0; o.order = null; o.ms = null; o.back = 0; o.first = null; });
    body('<p class="plH">מה מכל זה לא אתה? תמחק עם האצבע<small>משפשפים הלוך ושוב. מותר למחוק רק חלק</small></p><div class="plS plE" id="plSt">' + its.map(o => '<b data-i="' + o.id + '">' + esc(o.t) + '</b>').join('') + '</div><div class="plY two"><button type="button" id="plBk" disabled>להחזיר אחרון</button><button type="button" class="plGo" id="plOk">מה שנשאר, זה אני</button></div>');
    const box = $('#plSt'), els = its.map(o => box.querySelector('[data-i="' + o.id + '"]')); let px = 0, py = 0, on = null;
    const draw = o => { const e = els[o.id]; e.style.opacity = o.left <= 0 ? 0 : r3(.1 + .9 * o.left); e.style.filter = o.left < 1 && o.left > 0 ? 'blur(' + r3((1 - o.left) * 3) + 'px)' : ''; e.classList.toggle('gone', o.left <= 0); };
    const at = (x, y) => its.filter(o => { const b = els[o.id].getBoundingClientRect(); return x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4; })[0] || null;
    g.d.rounds.push({ i: 0, cond: 'all', at: t0 }); ev('round', 0, 'all');
    drag(box, { down: e => { px = e.clientX; py = e.clientY; on = null; }, move: e => { const d = Math.hypot(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; const o = at(px, py); if (o !== on) { on = o; if (o && o.left > 0) { o.strokes++; if (o.first === null) o.first = now() - t0; ev('rub', o.t); } } if (!o || o.left <= 0) return; o.px += d; o.left = Math.max(0, o.left - d / (els[o.id].offsetWidth * 1.7 + 40)); if (o.left < .06) { o.left = 0; o.order = ++order; o.ms = now() - t0; gone.push(o); $('#plBk').disabled = false; ev('gone', o.t, o.px); } draw(o); }, up: () => { if (on && on.left > 0 && on.left < 1) ev('part', on.t, on.left); on = null; } });
    $('#plBk').onclick = () => { const o = gone.pop(); if (!o) return; o.left = 1; o.back++; o.order = null; ev('back', o.t); draw(o); $('#plBk').disabled = !gone.length; };
    $('#plOk').onclick = () => { const R = g.d.rounds[0]; R.ms = now() - t0; R.items = its.map(o => ({ t: o.t, side: o.side, m: { left: r3(o.left), order: o.order, gone_ms: o.left <= 0 ? o.ms : null, first_ms: o.first, rub_px: Math.round(o.px), strokes: o.strokes, returned: o.back } })); ev('ok', 0); save();
      const L = s => mean(R.items.filter(i => i.side === s).map(i => i.m.left)), er = R.items.filter(i => i.m.order).sort((x, y) => x.m.order - y.m.order), kept = R.items.filter(i => i.m.left === 1), part = R.items.filter(i => i.m.left > 0 && i.m.left < .9);
      end(card, er.length || part.length ? L('a') - L('b') : null, [er.length ? 'ראשון מחקת: "' + er[0].t + '".' : 'לא מחקת כלום עד הסוף.', kept.length ? 'נשארו שלמים: ' + kept.slice(0, 5).map(i => '"' + i.t + '"').join(', ') + '.' : 'שום דבר לא נשאר שלם.'].concat(part.length ? ['מחקת רק חלק: "' + part[0].t + '".'] : [])); };
  }

  // ---------- state: a shape, a pace, no words ----------
  function shape(c, get) { const x = c.getContext('2d'); let raf = 0, T = 0, last = performance.now(); const step = t => { raf = requestAnimationFrame(step); const dt = Math.min(.05, (t - last) / 1000), v = get(), d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; last = t; T += dt * (.15 + 2.6 * v.pace * v.pace) * 6.28; if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * .3, s = v.shape, beat = 1 + .1 * Math.sin(T); x.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * 6.2832, soft = Math.sin(a * 2 + T * .22) * .1 + Math.sin(a * 3 - T * .17) * .06, saw = Math.abs(((a * 9 / 6.2832 + .5) % 1) * 2 - 1) - .5, sp = saw * .55 + Math.sin(a * 17 + T * .6) * .08, r = R * beat * (1 + soft * (1 - s * .5) + sp * s * s); i ? x.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r) : x.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } x.closePath(); const col = getComputedStyle(S).getPropertyValue('--pl').trim(); x.fillStyle = col; x.globalAlpha = .2; x.fill(); x.globalAlpha = 1; x.strokeStyle = col; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); }
  function state() {
    const g = G, t0 = now(), st = { pace: r3(.25 + Math.random() * .5), shape: r3(.25 + Math.random() * .5) }, h = { pace: [st.pace], shape: [st.shape] }; let first = null, firstMs = null;
    g.d.rounds.push({ i: 0, cond: 'state', at: t0, start: Object.assign({}, st) }); ev('round', 0, 'state');
    body('<p class="plH">תכוון עד שזה מרגיש כמו עכשיו</p><div class="plS"><canvas id="plCv" aria-hidden="true"></canvas></div>' + range('plN', 'קצב', st.pace) + range('plZ', 'צורה', st.shape) + '<button type="button" class="plGo" id="plOk">ככה אני עכשיו</button>');
    const stop = shape($('#plCv'), () => st); stopFn = stop; [['plN', 'pace'], ['plZ', 'shape']].forEach(x => { $('#' + x[0]).oninput = e => { st[x[1]] = e.target.value / 1000; h[x[1]].push(st[x[1]]); if (!first) { first = x[1]; firstMs = now() - t0; } ev(x[1], st[x[1]]); }; });
    $('#plOk').onclick = () => { halt(); const R = g.d.rounds[0]; R.ms = now() - t0; R.end = { pace: r3(st.pace), shape: r3(st.shape) }; R.first = first; R.first_ms = firstMs; R.use = { pace: counts(h.pace), shape: counts(h.shape) }; finish('completed'); const mine = R.end;
      const all = window.DKeep ? DKeep.all() : Promise.resolve([]); all.catch(() => []).then(l => { if (!alive(g)) return; const pv = l.filter(r => r.kind === 'play' && r.game === 'state' && r.id !== g.id && r.data && r.data.status === 'completed').sort((a, b) => b.data.started - a.data.started)[0], when = t => new Date(t).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
        body((pv ? '<div class="plTwo"><figure><canvas></canvas><figcaption>' + when(pv.data.started) + '</figcaption></figure><figure><canvas></canvas><figcaption>עכשיו</figcaption></figure></div>' : '<div class="plTwo"><figure><canvas></canvas><figcaption>עכשיו</figcaption></figure></div><p class="plN">נשמר. בפעם הבאה תראה את שתי הצורות זו ליד זו.</p>') + '<div class="plY two"><button type="button" id="plHm">לכל המשחקים</button><button type="button" id="plEx">מספיק</button></div>');
        const cs = [].slice.call(S.querySelectorAll('.plTwo canvas')), vals = pv ? [pv.data.rounds[0].end, mine] : [mine], fs = cs.map((c, i) => shape(c, () => vals[i])); stopFn = () => fs.forEach(f => f()); $('#plHm').onclick = home; $('#plEx').onclick = close; }); };
  }

  // ---------- the end of a game is the door to the next one ----------
  function end(card, s, facts) {
    halt(); const g = G, d = g.d, sl = d.seal; d.s = s === null ? null : r3(s); d.facts = facts; const out = s === null ? null : Math.abs(s) < .12 ? '' : s > 0 ? card.a : card.b; d.out = out === null ? null : out === '' ? 'even' : s > 0 ? 'a' : 'b'; finish('completed');
    const m = rd(LS, {}); m.g = (Array.isArray(m.g) ? m.g : []).concat([{ id: g.id, q: card.id, e: d.engine, s: d.s, ans: null, t: d.started }]); wr(LS, m);
    const guess = !sl.n ? 'עוד לא היה לי על מה לנחש.' : Math.abs(sl.p - .5) < .04 ? 'לא ידעתי לנחש. עד עכשיו זה יצא חצי חצי.' : 'ניחשתי מראש: ' + (sl.p > .5 ? card.a : card.b) + '.';
    body('<div class="plEnd"><h2>' + esc(card.ask) + '</h2>' + facts.map(x => '<p>' + esc(x) + '</p>').join('') + '<p class="plN">' + esc(guess) + '</p><p class="plO">' + (out === null ? 'הפעם אין לי ממה להבין.' : out === '' ? 'הפעם יצא שווה בשווה.' : 'הפעם זה נראה יותר: <b>' + esc(out) + '</b>') + '</p><div id="plA"><p>' + (out ? 'זה נכון לך?' : 'ומה נכון לך?') + '</p><div class="plY four">' + (out ? [['yes', 'כן'], ['part', 'חלקית'], ['no', 'לא'], ['dont', 'לא יודע']] : [['a', card.a], ['b', card.b], ['both', 'שניהם'], ['dont', 'לא יודע']]).map(x => '<button type="button" data-an="' + x[0] + '">' + esc(x[1]) + '</button>').join('') + '</div></div></div>');
    $('#plA').onclick = e => { const b = e.target.closest('[data-an]'); if (!b) return; const a = b.dataset.an; d.answer = a; d.answer_at = Date.now(); ev('answer', a); save(); const k = rd(LS, {}), row = (k.g || []).filter(x => x.id === g.id)[0]; if (row) { row.ans = a; if (a === 'a' || a === 'b') row.s = a === 'a' ? 1 : -1; if (a === 'both') row.s = 0; wr(LS, k); }
      $('#plA').innerHTML = '<p class="plN">' + ({ yes: 'רשמתי.', part: 'רשמתי. זה ייספר חצי.', no: 'רשמתי. המשחק הזה לא ייספר לי כתשובה.', dont: 'בסדר. נבדוק עוד פעם, אחרת.' }[a] || 'רשמתי את מה שאמרת.') + '</p><div class="plY three"><button type="button" class="plGo" id="plMo">אותה שאלה, אחרת</button><button type="button" id="plOt">שאלה אחרת</button><button type="button" id="plEx">מספיק</button></div>'; $('#plA').onclick = null;
      $('#plMo').onclick = () => run(engineFor(card.id, d.engine), card, g.id); $('#plOt').onclick = () => { const c = choose(card.id); run(engineFor(c.id, d.engine), c, g.id); }; $('#plEx').onclick = close; };
  }
  function run(engine, card, from) { halt(); if (engine === 'state') { begin('state', null, from); return state(); } card = card || choose(); begin(engine, card, from); ({ light, gravity, hold, erase })[engine](card); }

  // ---------- a question of his own: the AI writes the card, the engine stays ours ----------
  function valid(x) { const L = l => Array.isArray(l) ? l.filter(t => typeof t === 'string').map(t => t.replace(/\s+/g, ' ').trim()).filter(t => t.length > 1 && t.length <= 26).slice(0, 3) : []; if (!x || typeof x !== 'object') return null; const c = { ask: String(x.ask || '').trim().slice(0, 90), a: String(x.a || '').trim().slice(0, 22), b: String(x.b || '').trim().slice(0, 22), A: L(x.A), B: L(x.B) }; return c.ask && c.a && c.b && c.a !== c.b && c.A.length === 3 && c.B.length === 3 && new Set(c.A.concat(c.B)).size === 6 ? c : null; }
  function own() { const t = $('#plI').value.replace(/\s+/g, ' ').trim(), say = m => { const e = $('#plMsg'); if (e) e.textContent = m; }; if (busy || t.length < 3) return; if (HARD.test(t)) return say(CARE); if (INTIMATE.test(t)) return say('את זה אני לא שולחת לבינה. זה נשאר אצלך, במכשיר.');
    const my = ++busy; $('#plSend').disabled = true; say('בונה משחק מהשאלה שלך…'); const over = m => { if (busy === my) busy = 0; const b = $('#plSend'); if (b) b.disabled = false; say(m || ''); };
    Promise.race([DS.authed((window.DASE_CFG || {}).ai + '/setup', { ask: t, known: cards().slice(-12).map(c => c.ask) }).then(r => { if (r.ok) return r.json(); throw new Error(r.status === 403 ? 'who' : 'net'); }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 60000))]).then(j => { if (j.care) return over(CARE); const c = valid(j.card); if (!c) return over('לא יצא לי משחק טוב מזה. אפשר לנסח אחרת ולנסות שוב.'); c.id = 'own' + Date.now().toString(36); c.by = 'ai'; c.from = t; const m = rd(LS, {}); m.cards = (m.cards || []).concat([c]); wr(LS, m); const still = S.classList.contains('on') && $('#plI'); over(); if (still) run(QE.indexOf(j.engine) >= 0 ? j.engine : engineFor(c.id), c, null); }).catch(e => over({ auth: 'צריך להתחבר לגוגל במסך ☁, ואז לחזור לכאן.', who: 'השרת לא זיהה שזה אתה. במסך ☁ מתחברים עם החשבון שלך.', slow: 'לקח לי יותר מדי זמן. אפשר לנסות שוב.' }[e.message] || 'אין חיבור כרגע. אפשר לשחק במשחקים שלמטה.')); }
  function home() { halt(); if (G && !G.d.ended) finish('left'); G = null; const kn = cards().map(c => ({ c, b: belief(c.id) })).filter(x => x.b.n);
    body('<div class="plHome"><h2>מה דאסי עוד לא יודעת?</h2><button type="button" class="plGo" id="plAuto">שהיא תבחר שאלה ומשחק</button><div class="plAsk"><input id="plI" maxlength="200" placeholder="או שאלה שלך" aria-label="שאלה שלך" enterkeyhint="go"><button type="button" id="plSend">לבנות משחק</button></div><p class="plN" id="plMsg" role="status"></p><div class="plG">' + Object.keys(ENG).map(k => '<button type="button" data-e="' + k + '"><b>' + ENG[k][0] + '</b><small>' + ENG[k][1] + '</small></button>').join('') + '</div>' + (kn.length ? '<h3>עד עכשיו, במכשיר הזה</h3>' + kn.map(x => '<p class="plK">' + esc(x.c.ask) + '<small>' + (x.b.n === 1 ? 'משחק אחד. ' : x.b.n + ' משחקים. ') + (x.b.n < 3 ? 'מוקדם לדעת' : Math.abs(x.b.p - .5) < .1 ? 'חצי חצי' : 'נוטה ל' + (x.b.p > .5 ? x.c.a : x.c.b)) + '</small></p>').join('') : '') + '</div>');
    $('#plAuto').onclick = () => { const c = choose(); run(engineFor(c.id), c); }; $('.plG').onclick = e => { const b = e.target.closest('[data-e]'); if (b) run(b.dataset.e); }; $('#plSend').onclick = own; $('#plI').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) own(); }; }
  function leave() { halt(); busy = 0; if (G && !G.d.ended) finish('left'); else save(); clearInterval(saveT); G = null; }
  function close() { S.classList.remove('on'); }
  function build() {
    const c = document.createElement('style'); c.textContent = `#play{--pl:#7fb4d8;position:fixed;inset:0;top:calc(52px + env(safe-area-inset-top));z-index:9;display:none;flex-direction:column;background:var(--bg);color:var(--ink);padding:6px 16px calc(12px + env(safe-area-inset-bottom))}:root.light #play{--pl:#2f6f98}#play.on{display:flex}#play>*{width:100%;max-width:620px;margin-inline:auto}
#play button,#play input{font:inherit;color:inherit}#play button{cursor:pointer;background:none;border:1px solid var(--line);border-radius:12px;min-height:48px;padding:6px 14px}#play button:disabled{opacity:.4;cursor:default}#play .plGo{background:var(--pl);border-color:transparent;color:#07131d;font-weight:600}:root.light #play .plGo{color:#fff}#play :focus-visible{outline:2px solid var(--pl);outline-offset:2px}
#play .plT{display:flex;justify-content:flex-end;flex:none}#play .plB{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;overflow-y:auto}#play .plH{margin:0;font-size:19px;line-height:1.4;text-align:center;text-wrap:balance;flex:none}#play small{display:block;color:var(--mut);font-size:14px;font-weight:400}
#play .plS{position:relative;flex:1;min-height:230px;border:1px solid var(--line);border-radius:16px;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}#play .plS.dark{border-color:transparent;cursor:move}#play .plS b{font-weight:500}#play .plW{position:absolute;transform:translate(-50%,-50%);width:44%;text-align:center;line-height:1.25;pointer-events:none}
#plLamp{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border:1px solid rgba(255,255,255,.5);border-radius:50%;pointer-events:none}#play .plP{position:absolute;left:0;top:0;max-width:118px;min-height:50px;display:grid;place-items:center;text-align:center;line-height:1.2;padding:6px 12px;border:1px solid var(--line);border-radius:14px;background:var(--bg);cursor:grab;touch-action:none;z-index:1}#play .plP.me{border-radius:50%;width:66px;height:66px;padding:0;background:var(--pl);color:#07131d;border-color:transparent;z-index:3}:root.light #play .plP.me{color:#fff}#play .plP.sel:not(.me){border-color:var(--pl);z-index:2}
#play .plR{display:grid;grid-template-columns:92px 1fr;align-items:center;gap:10px;flex:none;min-height:44px}#play .plR input{width:100%;height:44px;margin:0;accent-color:var(--pl);cursor:pointer}#play .plHd{display:grid;place-items:center;cursor:pointer}#play .plHd b{position:relative;font-size:27px;line-height:1.35;text-align:center;padding:0 18px;text-wrap:balance}#plG{position:absolute;left:50%;top:50%;width:min(92%,440px);aspect-ratio:1;border-radius:50%;background:var(--pl);opacity:.24;transform:translate(-50%,-50%) scale(.18)}#play .plHd.off{opacity:.55}
#play .plY{display:grid;grid-template-columns:1fr 1fr;gap:8px;flex:none}#play .plY[hidden]{display:none}#play .plE{display:flex;flex-wrap:wrap;align-content:space-evenly;justify-content:space-evenly;gap:4px;padding:8px;cursor:crosshair}#play .plE b{font-size:18px;padding:12px 10px;line-height:1.2}#play .plE .gone{pointer-events:none}#plCv{position:absolute;inset:0;width:100%;height:100%}
#play .plTwo{flex:1;min-height:230px;display:flex;gap:10px;align-items:center}#play figure{flex:1;margin:0;min-width:0;text-align:center;color:var(--mut)}#play figure canvas{width:100%;height:min(46vh,300px)}#play .plN{color:var(--mut);margin:0;text-align:center}#play h2{font-size:22px;line-height:1.35;font-weight:600;margin:4px 0 8px;text-wrap:balance}#play h3{font-size:16px;margin:18px 0 4px;font-weight:600}
#play .plEnd{margin-block:auto;display:grid;gap:8px;padding:8px 0}#play .plEnd p{margin:0;line-height:1.55;text-align:start}#play .plO{font-size:20px}#plA{display:grid;gap:8px;margin-top:10px}#play .three{grid-template-columns:1fr}@media(min-width:560px){#play .three{grid-template-columns:repeat(3,1fr)}#play .four{grid-template-columns:repeat(4,1fr)}}
#play .plHome{display:grid;gap:10px;padding-bottom:12px}#play .plAsk{display:flex;gap:8px}#plI{flex:1;min-width:0;background:none;border:1px solid var(--line);border-radius:12px;min-height:48px;padding:0 12px;box-sizing:border-box}#plMsg:empty{display:none}#play .plG{display:grid;gap:8px}#play .plG button{text-align:start;padding:10px 14px}#play .plG b{font-weight:600}#play .plK{margin:0;border-top:1px solid var(--line);padding:8px 0}@media(min-width:560px){#play .plG{grid-template-columns:1fr 1fr}}`;
    document.head.appendChild(c); S = document.createElement('section'); S.id = 'play'; S.dir = 'rtl'; S.setAttribute('aria-label', 'משחקי שאלה'); S.innerHTML = '<div class="plT"><button type="button" class="ib" id="plX" aria-label="סגור">×</button></div><div class="plB"></div>'; document.body.appendChild(S);
    $('#plX').onclick = () => { if ($('.plHome')) close(); else home(); }; // out of a game, back to the list; from the list, out
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.classList.contains('on') && !(window.DSound && DSound.isOpen)) close(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && G) { ev('hidden'); save(); } else if (G) ev('shown'); });
    new MutationObserver(() => { if (!S.classList.contains('on')) leave(); }).observe(S, { attributes: true, attributeFilter: ['class'] });
  }
  window.Play = { open() { if (!(window.DS && DS.isOwner())) return; if (!S) build(); S.classList.add('on'); home(); }, close() { if (S) close(); }, _run: run, _cards: cards, _belief: belief, _valid: valid, get _g() { return G; } };
})();
