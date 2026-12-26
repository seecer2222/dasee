/* DaSE: the sound (0.2.15: only what is heard is computed, and the load steps down by itself when the phone is short of breath). One sound engine and one panel for every screen. Loaded by shell.js only when sound is wanted.
   What the user shaped stays on the device (dase_sound_v2, dase_sound_kept). No audio files, nothing is recorded, nothing is sent. */
(() => {
'use strict';
if (window.DSound) return;
/* DaSE sound: one engine for every screen. A colour is a harmony, light is how open it is. Six calm sources and six rhythm sources stand around you.
   Any track can go through the two-ear path: the left ear hears it a little lower, the right ear a little higher.
   Everything is made here, no audio files. A fixed ceiling: never sharp, never loud by surprise. */
const Sound = (() => {
  // voices as pure ratios above the base tone. A colour is how much of each voice is heard; between two colours the voices cross
  const R = [.5, 1, 1.2, 1.25, 1.5, 5 / 3, 1.875, 2, 2.25, 3];
  const COL = [ // red, gold, green, turquoise, blue, magenta (evenly round the wheel)
    [.9, 1, .35, 0, .55, 0, 0, .25, 0, .1],
    [.35, 1, 0, .6, .6, 0, 0, .3, .1, .15],
    [.2, .9, 0, .25, .7, .5, 0, .2, .25, .1],
    [.15, .8, 0, 0, .8, .2, 0, .35, .5, .2],
    [.6, .9, 0, 0, .75, 0, .22, .2, .35, .05],
    [.3, .9, .55, 0, .6, 0, .12, .4, .15, .15]];
  const mix = h => { h = ((h % 1) + 1) % 1 * 6; const i = Math.floor(h) % 6, f = h - Math.floor(h), k = f * f * (3 - 2 * f); return COL[i].map((x, n) => x + (COL[(i + 1) % 6][n] - x) * k); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function create(c, rnd, opt) {
    opt = opt || {};
    rnd = rnd || Math.random; const now = () => c.currentTime, G = v => { const g = c.createGain(); g.gain.value = v; return g; };
    const F = (t, f, q) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q == null ? .5 : q; return x; };
    const line = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
    const to = (p, v, k) => p.setTargetAtTime(v, now(), k || .25);
    const lfo = (f, d, p) => { const o = c.createOscillator(), g = G(d); o.frequency.value = f; o.connect(g); g.connect(p); o.start(); return [o, g]; };
    const noise = pink => { const n = c.sampleRate * 5, m = c.sampleRate * .5 | 0, raw = new Float32Array(n + m), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0, p = 0, q = 0;
      for (let i = 0; i < n + m; i++) { const w = rnd() * 2 - 1; if (pink) { p = .985 * p + w * .11; q = .8 * q + w * .16; raw[i] = (p + q) * .8; } else { l = (l + .02 * w) / 1.02; raw[i] = l * 3.5; } }
      for (let i = 0; i < n; i++) d[i] = i < m ? raw[i] * Math.sqrt(i / m) + raw[n + i] * Math.sqrt(1 - i / m) : raw[i]; return b; }; // the end melts into the start: no click
    const brown = noise(0), pink = noise(1), src = b => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, rnd() * 4); return s; };
    // out: soft top, limiter, ceiling
    const master = G(0), top = F('lowpass', 3800, .3), low = F('highpass', 32, .5), lim = c.createDynamicsCompressor(), ceil = c.createWaveShaper(), an = c.createAnalyser();
    lim.threshold.value = -14; lim.ratio.value = 20; lim.attack.value = .004; lim.release.value = .25; an.fftSize = 1024; ceil.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.15) * .8); line(master, low, top, lim, ceil, an, c.destination);
    // the room
    const roomOf = sec => { const ir = c.createBuffer(2, c.sampleRate * sec | 0, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let s = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; s += ((rnd() * 2 - 1) - s) * (.5 - .42 * t); d[i] = s * Math.pow(1 - t, 2.6) * Math.sqrt(3.6 / sec); } } return ir; };
    let tier = opt.tier || 0; const SEC = [3.6, 2.2, 1.2], room = c.createConvolver(); room.normalize = true; room.buffer = roomOf(SEC[tier]); const send = G(1), wet = G(.4), dry = G(1); line(send, room, wet, master); dry.connect(master); const bus = G(1); bus.connect(dry); bus.connect(send);
    // two ears: a true frequency shift, down for the left and up for the right (90 degree filters, so it works on any track)
    const ear = G(1); ear.channelCount = 1; ear.channelCountMode = 'explicit'; const ap = (k, from) => { let x = from; k.forEach(a => { const f = c.createIIRFilter([a * a, 0, -1], [1, 0, -a * a]); x.connect(f); x = f; }); return x; };
    const lag = c.createIIRFilter([0, 1], [1, 0]), I = ap([.6923878, .9360654322959, .9882295226860, .9987488452737], ear), Q = ap([.4021921162426, .8561710882420, .9722909545651, .9952884791278], ear); I.connect(lag);
    const spin = c.createConstantSource(); spin.offset.value = 0; spin.start(); const osc = cos => { const o = c.createOscillator(); o.setPeriodicWave(c.createPeriodicWave(new Float32Array(cos ? [0, 1] : [0, 0]), new Float32Array(cos ? [0, 0] : [0, 1]), { disableNormalization: true })); o.frequency.value = 0; spin.connect(o.frequency); return o; };
    const oc = osc(1), os = osc(0), mc = G(0), ms = G(0), neg = G(-1), ears = c.createChannelMerger(2); oc.connect(mc.gain); os.connect(ms.gain); const t0 = now() + .01; oc.start(t0); os.start(t0);
    lag.connect(mc); Q.connect(ms); mc.connect(ears, 0, 0); mc.connect(ears, 0, 1); ms.connect(neg); neg.connect(ears, 0, 0); ms.connect(ears, 0, 1);
    // a sleeping part is unplugged, so the phone does not compute what nobody hears. It wakes at once and falls asleep after it has faded
    const naps = []; const nap = (from, tos) => { const z = { up: false, off: 0, want(v) { if (v) { z.off = 0; if (!z.up) { z.up = true; tos.forEach(t => from.connect(t)); } } else if (z.up && !z.off) z.off = now() + 2; }, rest() { if (z.up && z.off && now() > z.off) { z.up = false; z.off = 0; tos.forEach(t => from.disconnect(t)); } } }; naps.push(z); return z; };
    const earZ = nap(ears, [master]);
    // calm and rhythm: each has an open path and a two-ear path. The drum can make the calm breathe with it
    const side = () => { const o = { d: G(1), e: G(1), dd: G(1), de: G(1) }; line(o.d, o.dd, bus); line(o.e, o.de, ear); return o; }, calm = side(), rhy = side(), rtop = F('lowpass', 2600, .4); rhy.d.disconnect(); line(rhy.d, rtop, rhy.dd);
    // the harmony
    const pad = G(.16), body = F('lowpass', 900, .4), shake = G(1); line(pad, body, shake); const harmG = G(1), harmE = G(0); const harmZ = nap(shake, [harmG, harmE]); harmG.connect(calm.d); harmE.connect(calm.e); const mv = [lfo(.061, 0, shake.gain), lfo(.043, 0, body.frequency)];
    let base = 98; const V = R.map((r, i) => { const g = G(0), a = c.createOscillator(), b = c.createOscillator(); a.type = 'triangle'; b.type = 'sine'; a.detune.value = -4; b.detune.value = 4 + i % 3; a.connect(g); if (tier < 1) b.connect(g); const w = G(1); lfo(.03 + i * .011, .22, w.gain); g.connect(w); const z = nap(w, [pad]); a.start(); b.start(); return { r, g, a, b, z }; });
    // the six around you
    const LV = { harm: { from: shake } }, lb = new Float32Array(256); let meters = false; // small level meters exist only while the panel is open
    const A = {}, put = (k, out, sd) => { sd = sd || calm; const g = G(0), p = c.createStereoPanner ? c.createStereoPanner() : G(1), o = G(1), e = G(0); const z = nap(out, [g]); g.connect(o); g.connect(e); o.connect(p); p.connect(sd.d); e.connect(sd.e); A[k] = { in: out, g, p, o, e, z, v: 0 }; LV[k] = { from: g }; };
    const seaL = [];
    { const o = G(.55), f = F('lowpass', 480), s = src(brown); line(s, f, o); seaL.push(lfo(.083, .3, o.gain)[0]); lfo(.131, .14, o.gain); lfo(.083, 220, f.frequency); put('sea', o); }
    { const o = G(.5), f = F('bandpass', 1500, .35); line(src(pink), f, o); lfo(.11, .08, o.gain); put('rain', o); }
    { const o = G(.9), f = F('bandpass', 420, 2.4); line(src(pink), f, o); lfo(.07, 190, f.frequency); lfo(.19, 70, f.frequency); lfo(.053, .4, o.gain); put('wind', o); }
    { const o = G(1), f = F('lowpass', 260), g = G(.5); line(src(brown), f, g, o); put('fire', o); }
    put('bells', G(1)); put('pulse', G(1)); ['kick', 'hand', 'shake', 'clap', 'bass', 'arp'].forEach(k => put(k, G(1), rhy));
    function hit(out, f, peak, len, o2) { const t = Math.max(now(), o2 && o2.t || 0), g = G(0); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + (o2 && o2.at || .02)); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(out);
      (o2 && o2.p || [[1, 1], [2.01, .22], [3.02, .07]]).forEach(([r, a]) => { const o = c.createOscillator(), h = G(a); o.type = 'sine'; o.frequency.value = f * r; if (o2 && o2.fall) o.frequency.exponentialRampToValueAtTime(f * r * o2.fall, t + len * .6); o.connect(h); h.connect(g); o.start(t); o.stop(t + len + .05); }); }
    const heard = () => { const m = mix(S.hue); return R.filter((r, i) => i && m[i] > .18); }; // only tones that belong to the colour
    const fold = f => { while (f > 880) f /= 2; while (f < 196) f *= 2; return f; };
    // one note of each kind: how it starts, how long it lives, what it is made of
    const INS = { bell: { at: .01, len: 4.5, g: 1, p: [[1, 1], [2.76, .16], [.5, .2]] }, bowl: { at: .22, len: 8, g: .8, o: .5, p: [[1, 1], [1.004, .8], [2.71, .3], [4.9, .05]] }, kal: { at: .004, len: 1.3, g: 1, p: [[1, 1], [2, .12], [5.4, .05]] },
      harp: { at: .004, len: 2.4, g: .8, p: [[1, 1], [2, .42], [3, .2], [4, .08]] }, flute: { at: .22, len: 2.6, g: .7, p: [[1, 1], [2, .14], [3, .04]], vib: 5 }, voice: { at: .8, len: 5, g: .6, o: .5, p: [[1, 1], [1.006, .8], [.995, .7], [2, .28], [3, .14]] },
      wood: { at: .003, len: .45, g: 1.1, p: [[1, 1], [3.93, .18]] }, drop: { at: .004, len: .28, g: 1, p: [[1, 1]], fall: 1.7 } };
    const play = (out, k, f, vol, t) => { const n = INS[k] || INS.bell; hit(out, f * (n.o || 1), vol * n.g, n.len, { at: n.at, p: n.p, fall: n.fall, t }); };
    const puff = (out, type, f, q, vol, len, t) => { const x = c.createBufferSource(), y = F(type, f, q), g = G(0); x.buffer = pink; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); line(x, y, g, out); x.start(t, rnd() * 4, len + .03); };
    // sixteen steps. A number is how early a hit joins when the energy rises
    const P = { kick: [1, 0, 0, .2, .35, 0, 0, .15, .9, 0, .3, 0, .45, 0, 0, .2], hand: [0, 0, .55, .75, 0, .3, .62, 0, 0, .4, .85, 0, 0, .6, .5, .35], shake: [.6, .3, .85, .35, .6, .3, .85, .35, .6, .3, .85, .35, .6, .3, .85, .5], clap: [0, 0, 0, 0, 1, 0, 0, .2, 0, 0, 0, 0, 1, 0, .25, 0], bass: [1, 0, 0, .55, 0, 0, .65, 0, 0, 0, .75, 0, .4, 0, .6, .2], arp: [.8, .3, .7, .45, .9, .3, .6, .4, .85, .3, .7, .5, .75, .35, .65, .45] };
    let S = {}, bell = 1, beat = 0, on = false, step = 0, next = 0, walk = 0; const marks = [];
    const pluck = G(.5); pluck.connect(bus); const pick = l => l[Math.floor(rnd() * l.length)];
    const kinds = () => { const l = (S.ins || []).filter(k => INS[k]); return l.length ? l : ['bell']; };
    function stepAt(n, t) { const need = 1 - (.22 + .78 * S.en), h = heard(), hits = []; Object.keys(P).forEach(k => { if (A[k].v < .01) return; let w = P[k][n]; if (S.wild && rnd() < S.wild * .22) w = w ? 0 : .35 + rnd() * .6; if (!w || w < need) return; const v = .55 + .45 * w; hits.push(k);
        if (k === 'kick') { hit(A[k].in, 118, .95 * v, .36, { at: .004, p: [[1, 1]], fall: .38, t }); if (S.link) [calm.dd, calm.de].forEach(g => { g.gain.setTargetAtTime(1 - .4 * S.mix, t, .02); g.gain.setTargetAtTime(1, t + .11, .16); }); }
        else if (k === 'hand') { hit(A[k].in, n % 4 === 3 ? 250 : 178, .6 * v, .2, { at: .003, p: [[1, 1], [1.6, .3]], fall: .8, t }); puff(A[k].in, 'bandpass', 900, 1, .5 * v, .03, t); }
        else if (k === 'shake') puff(A[k].in, 'highpass', 2600, .5, 1.1 * v, .06, t);
        else if (k === 'clap') [0, .012, .026].forEach((q, i) => puff(A[k].in, 'bandpass', 1250, .9, 1.3 * v, i === 2 ? .16 : .02, t + q));
        else if (k === 'bass') { let f = base * (n === 10 || n === 14 ? 1.5 : 1); while (f > 98) f /= 2; while (f < 49) f *= 2; hit(A[k].in, f, .8 * v, .42, { at: .008, p: [[1, 1], [2, .45], [3, .2]], t }); }
        else { walk = clamp(walk + pick([-1, 1, 1, 2, -2]), 0, h.length * 2 - 1); play(A[k].in, pick(S.link ? kinds().filter(x => !['bowl', 'voice', 'flute'].includes(x)).concat('kal') : ['kal']), fold(base * 2 * h[walk % h.length] * (walk >= h.length ? 2 : 1)), .34 * v, t); } });
      marks.push({ n, t, hits }); if (marks.length > 40) marks.shift(); }
    const lvl = { sea: 1.1, rain: 1.5, wind: 1.2, fire: 1.3, bells: 1.7, pulse: 1.3, kick: 1.35, hand: 1.7, shake: 2.6, clap: 2.4, bass: 1, arp: .75 };
    const E = { an, marks, ear, now, meters(on) { if (on === meters) return; meters = on; Object.values(LV).forEach(m => { if (on) { m.an = m.an || Object.assign(c.createAnalyser(), { fftSize: 256 }); m.from.connect(m.an); } else m.from.disconnect(m.an); }); },
      get tier() { return tier; }, ease() { if (tier > 1) return false; tier++; if (tier === 1) V.forEach(v => v.b.disconnect()); wet.gain.setTargetAtTime(0, now(), .05); setTimeout(() => { room.buffer = roomOf(SEC[tier]); to(wet.gain, .08 + 1.1 * S.space, .4); }, 300); return true; },
      get awake() { return naps.filter(z => z.up).length; },
      level(k) { if (!meters) return 0; LV[k].an.getFloatTimeDomainData(lb); let q = 0; for (let i = 0; i < 256; i++) q = Math.max(q, Math.abs(lb[i])); return Math.min(1, Math.pow(q * 2.2, .6)); }, get on() { return on; }, get state() { return S; },
      set(n) { S = Object.assign({}, S, n); const m = mix(S.hue), sum = Math.sqrt(m.reduce((a, x) => a + x * x, 0)), k = .5, X = clamp(S.mix || 0, 0, 1); base = 55 * Math.pow(2, S.tone * 1.6);
        V.forEach((v, i) => { to(v.a.frequency, base * v.r, .3); to(v.b.frequency, base * v.r, .3); const q = m[i] / sum > .02 && X < 1 && S.harm !== 0; v.z.want(q); to(v.g.gain, q ? m[i] / sum * (v.r < 1 ? .9 : 1 / Math.pow(v.r, .45)) * (tier ? 1.8 : 1) : 0, k); });
        to(pad.gain, .30 * (S.harm == null ? .7 : S.harm)); to(body.frequency, 210 * Math.pow(2, S.light * 3.6)); to(top.frequency, Math.max((1700 + 2300 * S.light) * (X < .9 ? 1 : .5), X * (2200 + 3000 * S.en))); to(rtop.frequency, 700 + 4300 * S.en); to(wet.gain, .08 + 1.1 * S.space); to(dry.gain, 1 - .55 * S.space);
        to(mv[0][1].gain, .3 * S.move); to(mv[1][1].gain, (60 + 500 * S.light) * S.move * .5); to(pluck.gain, S.touch); mv[0][0].frequency.value = .04 + .16 * S.move; const bar = S.bpm / 60 / 4; seaL.forEach(o => to(o.frequency, S.link && X > .05 ? bar / Math.max(1, Math.round(bar / .1)) : .083));
        const cg = Math.cos(X * Math.PI / 2), rg = Math.sin(X * Math.PI / 2) * .95; [calm.d, calm.e].forEach(g => to(g.gain, cg, .15)); [rhy.d, rhy.e].forEach(g => to(g.gain, rg, .15));
        const hz = S.ear || 0, tr = hz > .4 ? S.tracks || [] : []; to(spin.offset, hz / 2, .4); earZ.want(tr.length > 0); const he = tr.includes('harm'); harmZ.want(X < 1 && S.harm !== 0); to(harmG.gain, he ? 0 : 1, .2); to(harmE.gain, he ? .8 : 0, .2);
        Object.keys(A).forEach(q => { const x = (S.amb && S.amb[q]) || (S.rhy && S.rhy[q]), y = tr.includes(q); A[q].v = x ? Math.pow(clamp(1 - x.d, 0, 1), 1.5) : 0; A[q].z.want(A[q].v > 0 && (S.rhy && S.rhy[q] ? X > 0 : X < 1)); to(A[q].g.gain, A[q].v * lvl[q], .15); to(A[q].o.gain, y ? 0 : 1, .2); to(A[q].e.gain, y ? .8 : 0, .2); if (A[q].p.pan) to(A[q].p.pan, x ? clamp(Math.cos(x.a) * x.d * 1.1, -.9, .9) : 0, .15); });
        if (on) to(master.gain, Math.pow(S.vol, 1.6) * 1.1, .2); },
      start() { on = true; next = 0; to(master.gain, Math.pow(S.vol, 1.6) * 1.1, .8); }, stop() { on = false; to(master.gain, 0, .25); },
      touch(x, v) { if (!on) return 0; const h = heard(), f = fold(base * 2 * h[Math.floor(clamp(x, 0, .999) * h.length)] * (x > .5 ? 2 : 1)); play(pluck, pick(kinds()), f, v || .3); return f; },
      bell(v) { if (on) play(pluck, 'bowl', fold(base * 2), v || .5); },
      tick(dt, ahead) { naps.forEach(z => z.rest()); if (!on) return; const t = now(), sx = 15 / S.bpm;
        if (S.mix > .02) { if (next < t) { next = t + .06; step = 0; } while (next < t + (ahead || .16)) { stepAt(step, next + (step % 2 ? sx * .34 * S.swing : 0)); next += sx; step = (step + 1) % 16; } } else next = 0;
        const grid = S.link && next ? next + (step % 2 ? sx : 0) : 0; // together: calm notes land on the beat
        if (A.bells.v > .01 && (bell -= dt) < 0) { bell = 1.6 + rnd() * 4.5; const h = heard(); play(A.bells.in, pick(kinds()), fold(base * 4 * pick(h)), .32, grid); }
        if (A.pulse.v > .01 && (beat -= dt) < 0) { let b = 1.15; if (grid) { b = 60 / S.bpm; while (b < .8) b *= 2; } beat += b; if (beat < 0) beat = b; const at = grid || t; hit(A.pulse.in, 62, .75, .42, { at: .012, p: [[1, 1]], fall: .7, t: at }); hit(A.pulse.in, 54, .45, .38, { at: .012, p: [[1, 1]], fall: .7, t: at + (grid ? sx * 2 : .3) }); }
        if (A.rain.v > .01 && rnd() < dt * 5) hit(A.rain.in, 700 + rnd() * 900, .05 + rnd() * .08, .09, { at: .003, p: [[1, 1]], fall: 1.25 });
        if (A.fire.v > .01 && rnd() < dt * 7) puff(A.fire.in, 'bandpass', 500 + rnd() * 1300, 1.2, .35 + rnd() * .9, .012 + rnd() * .05, t); } };
    return E;
  }
  return { create, mix };
})();

const CSS = `:host{--d:left;--d0:right;--ink:#e9eef3;--mut:#9aa7b4;--bg:#090d13;--glass:rgba(18,25,34,.62);--line:rgba(220,232,244,.16);--k:#e9eef3;color-scheme:dark}
:host([data-t=l]){--ink:#17202a;--mut:#596673;--bg:#eef1f2;--glass:rgba(255,255,255,.66);--line:rgba(24,36,48,.16);--k:#17202a;color-scheme:light}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}[hidden]{display:none!important}
.w{position:fixed;inset:0;margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.45 "Segoe UI",system-ui,-apple-system,"Noto Sans Hebrew",Arial,sans-serif;overflow:hidden}
#c{position:fixed;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
header{position:fixed;inset-inline:0;top:0;padding:calc(12px + env(safe-area-inset-top)) 16px 0;display:flex;justify-content:space-between;align-items:center;pointer-events:none}
header *{pointer-events:auto}header div{display:flex;gap:8px}#un{width:auto;min-width:60px;padding:0 10px;grid-auto-flow:column;gap:6px;font-size:14px}#un:disabled{opacity:.4;cursor:default}
#act{position:fixed;inset-inline:0;margin:auto;max-width:560px;height:40px;display:flex;justify-content:safe center;gap:10px;overflow-x:auto;scrollbar-width:none;padding:0 16px;pointer-events:none;font-size:12px;line-height:1.2;color:var(--mut)}#act span{flex:none;display:grid;justify-items:center;align-content:end;gap:4px}#act i{width:22px;height:4px;border-radius:2px;background:var(--line);overflow:hidden;display:block}#act i::after{content:"";display:block;height:100%;width:100%;background:var(--c,var(--ink));transform:scaleX(var(--l,0));transform-origin:var(--d0)}#act .e{color:var(--ink)}
h1{font-size:17px;font-weight:500;margin:0}
button{font:inherit;color:inherit;background:none;border:1px solid var(--line);border-radius:999px;min-height:44px;padding:0 16px;cursor:pointer}
button.ic{width:44px;padding:0;display:grid;place-items:center}button:focus-visible,input:focus-visible,.o:focus-visible{outline:2px solid var(--k);outline-offset:3px}
#say{position:fixed;inset-inline:16px;top:calc(62px + env(safe-area-inset-top));text-align:center;color:var(--ink);pointer-events:none;transition:opacity .6s;font-size:15px}
.o{position:fixed;left:0;top:0;width:64px;height:64px;margin:-32px 0 0 -32px;border:0;padding:0;min-height:0;border-radius:50%;touch-action:none;cursor:grab;display:grid;place-items:center;font-size:13px;z-index:2}
.o i{position:absolute;inset:14px;border-radius:50%;border:1px solid currentColor;opacity:.5}.o i::after{content:"";position:absolute;inset:0;border-radius:50%;background:currentColor;opacity:var(--v,0);transform:scale(calc(.25 + .75*var(--v,0)))}
.o span{position:absolute;top:54px;white-space:nowrap;color:var(--ink);text-shadow:0 0 8px var(--bg),0 0 3px var(--bg)}.o.off{color:var(--mut)}.o.off span{color:var(--mut)}
@media (hover:hover) and (pointer:fine){#p{backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}}@media (pointer:coarse){:host{--glass:rgba(12,18,26,.95)}:host([data-t=l]){--glass:rgba(250,251,251,.96)}}#p{position:fixed;inset-inline:0;bottom:0;margin:auto;max-width:560px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:var(--glass);border-top:1px solid var(--line);border-radius:22px 22px 0 0;z-index:3}
.row{display:flex;gap:10px;align-items:center}.row~.row,#more{margin-top:10px}#mo{flex:none}
#play{background:var(--ink);color:var(--bg);border-color:transparent;min-width:92px;font-weight:500}
input[type=range]{appearance:none;-webkit-appearance:none;width:100%;height:44px;background:none;margin:0;cursor:pointer}
input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:var(--tr,var(--line))}input[type=range]::-moz-range-track{height:3px;border-radius:3px;background:var(--tr,var(--line))}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;margin-top:-9.5px;border-radius:50%;background:var(--k);border:0}input[type=range]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--k);border:0}
#hue{--tr:linear-gradient(to var(--d),#d9645c,#d9b25c 17%,#6cc07a 33%,#56bfc4 50%,#5f8fdc 67%,#d06fae 83%,#d9645c)}
#acts button{white-space:nowrap}#more{max-height:min(40vh,calc(100vh - 490px));min-height:150px;overflow:auto}#tabs{display:flex;gap:4px;margin-bottom:6px}#tabs button{flex:1;padding:0 2px;font-size:14px;border-color:transparent;color:var(--mut);border-radius:0}#tabs [aria-selected=true]{color:var(--ink);border-bottom-color:var(--ink)}.ch{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}.ch button{font-size:14px;padding:0 13px}.ch [aria-pressed=true]{background:var(--ink);color:var(--bg)}.pn p{margin:4px 0 8px;color:var(--mut);font-size:14px}
#mixr{gap:12px;font-size:14px}#mixr span{flex:none}#mix{--tr:linear-gradient(to var(--d),var(--c1,#5f8fdc),var(--c2,#d9b25c))}
.o.rh i{border-radius:30%;transform:rotate(45deg) scale(.86)}.o.rh i::after{border-radius:30%}.s{display:grid;grid-template-columns:62px 1fr;gap:0 12px;align-items:center}.s small{grid-column:2;display:flex;justify-content:space-between;color:var(--mut);font-size:12px;margin-top:-10px}
#kept{display:flex;gap:8px;overflow-x:auto;padding:2px}#kept:empty{display:none}#kept button{flex:none;display:flex;gap:8px;align-items:center;font-size:14px;padding:0 12px}#kept b{width:14px;height:14px;border-radius:50%}
#kept .st{border-style:dashed}#kept .cx{border-color:transparent;color:var(--mut);text-decoration:underline;text-underline-offset:4px}#pb{width:100%;min-height:64px;font:16px/1.4 monospace;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);padding:8px;direction:ltr}`;
const HTML = `<canvas id="c" aria-label="שדה הצליל. לגרור לצדדים: צבע. למעלה ולמטה: אור. נגיעה: צליל אחד"></canvas>
<header><h1>הצליל של דאסי</h1><div><button class="ic" id="rs" aria-label="איפוס: לחזור לצליל ההתחלה"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15.8 7A6.5 6.5 0 1 0 16.5 10.5M16 3.2V7h-3.8"/></svg></button><button class="ic" id="un" disabled aria-label="לחזור צעד אחורה"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h8a4 4 0 0 1 0 8H8M7 4.5 3.5 8 7 11.5"/></svg><span id="unn">0</span></button><button class="ic" id="th" aria-label="בהיר או כהה"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10" cy="10" r="6.5"/><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" fill="currentColor"/></svg></button><button class="ic" id="x" aria-label="סגור"><svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div></header>
<div id="say" role="status">לחץ "לשמוע", ואז גרור את האצבע על המסך</div>
<div id="os"></div><div id="act" aria-label="מה פעיל עכשיו"></div>
<section id="p" aria-label="שליטה בצליל">
 <div class="row"><button id="play">לשמוע</button><input type="range" id="vol" min="0" max="1" step=".01" aria-label="עוצמה"><button class="ic" id="mo" aria-label="עוד שליטה" aria-expanded="false" aria-controls="more"><svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.5" fill="var(--bg)"><path d="M2 6h16M2 14h16"/><circle cx="7" cy="6" r="2.4"/><circle cx="13" cy="14" r="2.4"/></svg></button></div>
 <div class="row" id="mixr"><span>רוגע</span><input type="range" id="mix" min="0" max="1" step=".01" aria-label="בין רוגע לקצב"><span>קצב</span></div>
 <div id="more" hidden></div>
 <div class="row" id="acts"><button id="sur">תפתיעי אותי</button><button id="keep">לשמור</button></div>
 <div class="row" id="kept"></div><textarea id="pb" hidden aria-label="להדביק כאן צליל שהועתק" placeholder="להדביק כאן"></textarea>
</section>`;
const EN = /^(en|ru)/.test(document.documentElement.lang || ''), DICT = {"הצליל של דאסי": "DaSE's sound", "לשמוע": "Listen", "שקט": "Quiet", "רוגע": "Calm", "קצב": "Rhythm", "תפתיעי אותי": "Surprise me", "לשמור": "Keep", "להעתיק": "Copy", "להדביק": "Paste", "הרמוניה": "Harmony", "צלילים": "Notes", "נדידה": "Drift", "אוזניים": "Ears", "צבע": "Colour", "גוון": "Light", "טון": "Tone", "מרחב": "Space", "תנועה": "Motion", "המגע": "Touch", "עמום": "Dim", "בהיר": "Bright", "נמוך": "Low", "גבוה": "High", "שקטה": "Quiet", "מלאה": "Full", "קרוב אליי": "Close", "חלל גדול": "Large hall", "נחה": "Still", "זזה": "Moving", "שותק": "Silent", "מנגן": "Plays", "אנרגיה": "Energy", "נמוכה": "Low", "גבוהה": "High", "מהירות": "Speed", "לאט": "Slow", "מהר": "Fast", "גרוב": "Groove", "ישר": "Straight", "מתנדנד": "Swinging", "רחוק": "Far", "לא זז": "Still", "לאט לאט": "Very slow", "זריז": "Quick", "הפרש": "Gap", "כבוי": "Off", "40 בשנייה": "40 a second", "לחבר ביניהם": "Join them", "ים": "Sea", "רוח": "Wind", "גשם": "Rain", "אש": "Fire", "פעימה": "Pulse", "תוף": "Drum", "ידיים": "Hands", "שייקר": "Shaker", "מחיאה": "Clap", "בס": "Bass", "מנגינה": "Melody", "פעמון": "Bell", "קערה": "Bowl", "קלימבה": "Kalimba", "נבל": "Harp", "חליל": "Flute", "קול": "Voice", "עץ": "Wood", "טיפה": "Drop", "אדום": "Red", "זהב": "Gold", "ירוק": "Green", "טורקיז": "Turquoise", "כחול": "Blue", "מגנטה": "Magenta", "רך": "Soft", "פתוח": "Open", "רגוע": "Calm", "זורם": "Flowing", "ער": "Awake", "בוער": "Burning", "ים בלילה": "Night sea", "בוקר נפתח": "Morning opens", "גשם על הגג": "Rain on the roof", "אולם גדול": "Great hall", "הליכה": "Walking", "אש ותופים": "Fire and drums", "ריקוד": "Dance", "בין האוזניים": "Between the ears", "לכי לבד": "Wander", "רק הרמוניה": "Harmony only", "להחזיר צליל שמור": "Bring back a kept sound", "הועתק": "Copied", "הצליל כאן": "The sound is here", "להדביק כאן": "Paste here", "להדביק כאן צליל שהועתק": "Paste a copied sound here", "ההעתקה נחסמה. הטקסט מסומן למטה": "Copying was blocked. The text is selected below", "נשמר. הוא מחכה בשורה למטה": "Kept. It waits in the row below", "חזרנו לצליל ההתחלה. אפשר גם לחזור צעד": "Back to the first sound. You can also undo", "צעד אחורה. נשארו": "One step back. Left:", "אין עוד צעדים אחורה": "No more steps back", "פעימות בדקה": "beats a minute", "הדפדפן הזה לא מנגן": "This browser cannot play", "לצדדים: צבע · למעלה ולמטה: פתוח או עמום": "Sideways: colour · Up and down: open or dim", "לחץ \"לשמוע\", ואז גרור את האצבע על המסך": "Press Listen, then drag on the screen", "הצליל שלי בדאסי:": "My sound in DaSE:", "מה מנגן ב\"צלילים\" ובמגע. אפשר לבחור כמה יחד.": "What plays in Notes and by touch. Pick several.", "מה שבחרת נשאר האמצע. דאסי זזה סביבו, בצעדים שמתאימים להרמוניה.": "What you chose stays the middle. DaSE moves around it, in steps that fit the harmony.", "מחוברים: הצלילים, הים והפעימה נכנסים לקצב, והרוגע נושם עם התוף.": "Joined: notes, sea and pulse follow the beat, and the calm breathes with the drum.", "כל צד הולך בקצב שלו. הטונים נשארים משותפים.": "Each side keeps its own time. The tones stay shared.", "הפרש, רק על מה שסימנת. צריך אוזניות. בשנייה:": "A gap, only on what you marked. Needs headphones. Per second:", "כל אוזן שומעת את הצליל בגובה קצת אחר, והמוח שומע פעימה. צריך אוזניות. הכי ברור על הרמוניה ובס.": "Each ear hears a slightly different pitch, and the brain hears a pulse. Needs headphones. Clearest on harmony and bass.", "עוצמה": "Volume", "בין רוגע לקצב": "Between calm and rhythm", "עוד שליטה": "More control", "איפוס: לחזור לצליל ההתחלה": "Reset to the first sound", "לחזור צעד אחורה": "Undo one step", "בהיר או כהה": "Light or dark", "סגור": "Close", "מה פעיל עכשיו": "What is active now", "שליטה בצליל": "Sound control", "שדה הצליל. לגרור לצדדים: צבע. למעלה ולמטה: אור. נגיעה: צליל אחד": "The sound field. Drag sideways: colour. Up and down: light. A touch: one note"};
const L = h => EN && DICT[h] || h;
window.DSound = (() => {
const host = document.createElement('div'); host.id = 'dsound'; host.style.cssText = 'display:none;position:fixed;inset:0;z-index:100020'; host.dir = EN ? 'ltr' : 'rtl'; host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-label', L('הצליל של דאסי')); if (EN) { host.style.setProperty('--d', 'right'); host.style.setProperty('--d0', 'left'); }
const root = host.attachShadow({ mode: 'open' }); root.innerHTML = '<style>' + CSS + '</style><div class="w">' + HTML + '</div>'; document.body.appendChild(host); let isOpen = false;
const $=i=>root.getElementById(i),TAU=Math.PI*2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(_){return d}},wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};
const AM={sea:'ים',wind:'רוח',rain:'גשם',fire:'אש',bells:'פעמונים',pulse:'פעימה'},AK=Object.keys(AM),RM={kick:'תוף',hand:'ידיים',shake:'שייקר',clap:'מחיאה',bass:'בס',arp:'מנגינה'},RK=Object.keys(RM),NM={...AM,...RM};AM.bells=NM.bells='צלילים';
const IN={bell:'פעמון',bowl:'קערה',kal:'קלימבה',harp:'נבל',flute:'חליל',voice:'קול',wood:'עץ',drop:'טיפה'};
const CN=['אדום','זהב','ירוק','טורקיז','כחול','מגנטה'],LN=['עמום','רך','פתוח','בהיר'];
const FIRST={hue:.6,light:.38,tone:.5,harm:.7,space:.5,move:.4,touch:.6,vol:.45,amb:Object.fromEntries(AK.map((k,i)=>[k,{a:-Math.PI/2+i*TAU/6+.52,d:k==='sea'?.55:1}])),mix:0,rhy:Object.fromEntries(RK.map((k,i)=>[k,{a:-Math.PI/2+i*TAU/6,d:({kick:.4,bass:.5,shake:.62})[k]||1}])),en:.5,bpm:84,swing:.3,link:1,ins:['bell'],ear:0,tracks:['harm'],far:0,fast:.35,wild:0};
let S=Object.assign({},FIRST,rd('dase_sound_v2',{})),K=rd('dase_sound_kept',[]),E=null,ctx=null,wake=0,W=0,H=0,cx=0,cy=0,RR=0,rip=[],theme=rd('dase_sound_theme',''),wheel=null,bgc='';
const clone=x=>JSON.parse(JSON.stringify(x));
AK.forEach(k=>{if(!S.amb[k])S.amb[k]=FIRST.amb[k]});let X=S,off={},goal={},oT={};const grp=k=>RM[k]?'rhy':'amb',at=(q,k)=>q[grp(k)][k];
const dark=()=>window.Shell?!Shell.light():theme?theme==='d':document.documentElement.dataset.theme?document.documentElement.dataset.theme==='dark':!matchMedia('(prefers-color-scheme: light)').matches,setTh=()=>{host.dataset.t=dark()?'d':'l';bgc='';wheel=null};setTh();
const HS=[[4,58,61],[41,60,61],[130,40,59],[184,46,55],[216,62,62],[322,48,62]];
function col(h,al,dl){h=((h%1)+1)%1*6;const i=h|0,f=h-i,a=HS[i%6],b=HS[(i+1)%6];let d=b[0]-a[0];if(d>180)d-=360;if(d<-180)d+=360;return`hsla(${a[0]+d*f},${a[1]+(b[1]-a[1])*f}%,${a[2]+(b[2]-a[2])*f+(dl||0)}%,${al==null?1:al})`}
const save=()=>wr('dase_sound_v2',S);let sayT=0;function say(t){const s=$('say');s.textContent=t;s.style.opacity=1;clearTimeout(sayT);sayT=setTimeout(()=>s.style.opacity=0,2200)}
function push(){eff();if(E)E.set(X);save();stir();acts();clearTimeout(hT);hT=setTimeout(commit,450)}
// ten steps back. One drag is one step. Volume is not a step
let past=[],hT=0;const snap=()=>JSON.stringify({...S,vol:0},(k,v)=>k==='was'?undefined:v);let held=snap();
function commit(){clearTimeout(hT);const n=snap();if(n!==held){past.push(held);if(past.length>10)past.shift();held=n}undoN()}
function undoN(){$('unn').textContent=past.length;$('un').disabled=!past.length}
function undo(){commit();if(!past.length)return;held=past.pop();S={...JSON.parse(held),vol:S.vol};off={};all();push();undoN();say(past.length?L('צעד אחורה. נשארו')+' '+past.length:L('אין עוד צעדים אחורה'))}
// what is active now, and how strongly it sounds
let actK='';function acts(){const m=S.mix,l=[...(m<.97?[...(S.harm>.02?['harm']:[]),...AK.filter(k=>S.amb[k].d<.98)]:[]),...(m>.03?RK.filter(k=>S.rhy[k].d<.98):[])],ex=(S.ear>.4&&S.tracks.length?`<span class="e">${L('אוזניים')}<b>${S.ear}</b></span>`:'')+(S.far>0?`<span class="e">${L('נדידה')}<b>~</b></span>`:''),k=l.join()+S.tracks+ex;if(k===actK)return;actK=k;$('act').innerHTML=l.map(q=>`<span data-q="${q}"${S.ear>.4&&S.tracks.includes(q)?' class="e"':''}><i style="--c:var(${RM[q]?'--c2':'--c1'})"></i>${L(q==='harm'?'הרמוניה':NM[q])}</span>`).join('')+ex}
// drift: what you chose stays the middle. DaSE walks around it, only in steps that belong to the harmony
const STEP=[0,0,7,-5,5,2,-2],PRM=['hue','light','space','tone','en','harm'];
function eff(){const f=S.far;if(!f){X=S;return}X=Object.assign({},S,{hue:((S.hue+(off.hue||0)*.3*f)%1+1)%1,light:cl(S.light+(off.light||0)*.38*f),space:cl(S.space+(off.space||0)*.35*f),en:cl(S.en+(off.en||0)*.35*f),harm:cl(S.harm+(off.harm||0)*.3*f),tone:S.tone+(off.tone||0)/12/1.6,wild:f});
 for(const g of['amb','rhy'])X[g]=Object.fromEntries(Object.entries(S[g]).map(([k,x])=>[k,x.d>.98?x:{a:x.a+(off['a'+k]||0)*.5*f,d:cl(x.d+(off[k]||0)*.4*f,0,.95)}]))}
let effT=0;function drift(dt){if(!S.far){if(effT){effT=0;off={};goal={};push()}return}const slow=26-22*S.fast;for(const k of[...PRM,...AK,...RK,...AK.map(q=>'a'+q),...RK.map(q=>'a'+q)]){if((oT[k]=(oT[k]||Math.random()*slow*.5)-dt)<0){oT[k]=slow*(.5+Math.random());goal[k]=k==='tone'?(S.far>.3?STEP[Math.random()*(S.far>.65?7:4)|0]:0):Math.random()*2-1}if(k==='tone')off[k]=goal[k]||0;else off[k]=(off[k]||0)+((goal[k]||0)-(off[k]||0))*Math.min(1,dt*3/slow)}
 if((effT+=dt)>.35){effT=.001;eff();if(E)E.set(X);[...AK,...RK].forEach(place)}}
const SL=[['hue','צבע','',''],['light','גוון','עמום','בהיר'],['tone','טון','נמוך','גבוה'],['harm','הרמוניה','שקטה','מלאה'],['space','מרחב','קרוב אליי','חלל גדול'],['move','תנועה','נחה','זזה'],['touch','המגע','שותק','מנגן']];
const SL2={kz:[['en','אנרגיה','נמוכה','גבוהה'],['bpm','מהירות','לאט','מהר',50,150,1],['swing','גרוב','ישר','מתנדנד']],nd:[['far','רחוק','לא זז','רחוק'],['fast','מהר','לאט לאט','זריז']],oz:[['ear','הפרש','כבוי','40 בשנייה',0,40,.5]]};
const sl=([k,t,a,b,m,x,q])=>`<div class="s"><label for="${k}">${t}</label><input type="range" id="${k}" min="${m||0}" max="${x||1}" step="${q||.005}">${a?`<small><span>${a}</span><span>${b}</span></small>`:''}</div>`,chips=(id,o)=>`<div class="ch" id="${id}">${Object.entries(o).map(([k,t])=>`<button data-v="${k}" aria-pressed="false">${t}</button>`).join('')}</div>`;
const TB={hr:['הרמוניה',SL.map(sl).join('')],zl:['צלילים','<p>מה מנגן ב"צלילים" ובמגע. אפשר לבחור כמה יחד.</p>'+chips('ins',IN)],kz:['קצב',SL2.kz.map(sl).join('')+'<div class="ch"><button id="link" aria-pressed="false">לחבר ביניהם</button></div><p id="linkt"></p>'],nd:['נדידה','<p>מה שבחרת נשאר האמצע. דאסי זזה סביבו, בצעדים שמתאימים להרמוניה.</p>'+SL2.nd.map(sl).join('')],oz:['אוזניים','<p id="eart"></p>'+SL2.oz.map(sl).join('')+chips('tracks',{harm:'הרמוניה',...NM})]};
let tab='hr';$('more').innerHTML='<div id="tabs" role="tablist">'+Object.entries(TB).map(([k,x])=>`<button role="tab" data-tb="${k}" aria-selected="false">${x[0]}</button>`).join('')+'</div>'+Object.entries(TB).map(([k,x])=>`<div class="pn" id="pn_${k}" role="tabpanel">${x[1]}</div>`).join('');
function showTab(){Object.keys(TB).forEach(k=>$('pn_'+k).hidden=k!==tab);root.querySelectorAll('[data-tb]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tb===tab))}showTab();$('tabs').onclick=e=>{const b=e.target.closest('[data-tb]');if(b){tab=b.dataset.tb;showTab();size()}};
const RG=[...SL,...SL2.kz,...SL2.nd,...SL2.oz].map(x=>x[0]).concat('vol','mix');
const fill=()=>{RG.forEach(k=>$(k).value=S[k]);['ins','tracks'].forEach(id=>$(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',S[id].includes(b.dataset.v))));$('link').setAttribute('aria-pressed',!!S.link);$('linkt').textContent=L(S.link?'מחוברים: הצלילים, הים והפעימה נכנסים לקצב, והרוגע נושם עם התוף.':'כל צד הולך בקצב שלו. הטונים נשארים משותפים.');
 $('eart').textContent=S.ear>.4?L('הפרש, רק על מה שסימנת. צריך אוזניות. בשנייה:')+' '+(+S.ear):L('כל אוזן שומעת את הצליל בגובה קצת אחר, והמוח שומע פעימה. צריך אוזניות. הכי ברור על הרמוניה ובס.')};
RG.forEach(k=>$(k).addEventListener('input',e=>{S[k]=+e.target.value;if(k==='mix')AK.concat(RK).forEach(place);if(k==='ear')fill();if(k==='bpm')say(S.bpm+' '+L('פעימות בדקה'));push()}));
['ins','tracks'].forEach(id=>$(id).onclick=e=>{const v=e.target.dataset.v;if(!v)return;S[id]=S[id].includes(v)?S[id].filter(x=>x!==v):[...S[id],v];fill();push();if(id==='ins'&&E&&E.on&&S.ins.includes(v)){E.set({...X,ins:[v]});E.touch(.3);E.set(X)}});
$('link').onclick=()=>{S.link=S.link?0:1;fill();push()};
// how much to ask of this device. A phone starts one step down, a small one two. What it teaches us is remembered on it
const TOUCH=matchMedia('(pointer:coarse)').matches,SMALL=(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4);
let tier=Math.max(TOUCH?(SMALL?2:1):0,Math.min(2,+rd('dase_sound_tier',0)||0)),pace=TOUCH?33:26;
const soundCtx=()=>/iP(hone|ad|od)|Mac OS.*Version\/.*Safari/.test(navigator.userAgent)?{latencyHint:'playback'}:{latencyHint:TOUCH?'playback':'balanced',sampleRate:24000};
let wT=0,wA=0,wU=0,wBad=0;function watch(){ // the sound clock falling behind the real one means the phone could not keep up
 const n=performance.now(),a=ctx.currentTime,st=ctx.playbackStats,u=st?+(st.underrunDuration!=null?st.underrunDuration:st.fallbackFramesDuration)||0:0;
 if(wT&&n-wT<2000)return;const el=(n-wT)/1000,ok=wT&&el<3.2;if(ok&&!document.hidden){const lost=Math.max(1-(a-wA)/el,(u-wU)/el);wBad=lost>.03?wBad+1:Math.max(0,wBad-.34);if(wBad>=2){wBad=-3;if(window.Snd)Snd.tight=true;if(E.ease()){tier=E.tier;wr('dase_sound_tier',tier)}}}wT=n;wA=a;wU=u}
function audio(c){if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC){say(L('הדפדפן הזה לא מנגן'));return false}try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(_){}ctx=c||new AC(soundCtx());E=Sound.create(ctx,null,{tier});eff();E.set(X)}ctx.resume();return true}
function play(v){if(window.Snd){v?Snd.start():Snd.stop();return}run(v)}
function run(v,c){if(v){if(!audio(c))return;E.meters(isOpen);wT=0;E.start()}else if(E)E.stop();if(v&&isOpen)say(L('לצדדים: צבע · למעלה ולמטה: פתוח או עמום'));$('play').textContent=L(v?'שקט':'לשמוע');stir()}
$('play').onclick=()=>play(!(E&&E.on));$('mo').onclick=()=>{const m=$('more');m.hidden=!m.hidden;$('acts').hidden=$('kept').hidden=!m.hidden;$('mo').setAttribute('aria-expanded',!m.hidden);size()};
$('un').onclick=undo;addEventListener('keydown',e=>{if(!isOpen)return;if(e.key==='Escape'){hide();return}if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();undo()}});$('th').onclick=()=>{theme=dark()?'l':'d';wr('dase_sound_theme',theme);setTh();stir()};
// the six sources: nearer to the middle is louder
[...AK,...RK].forEach(k=>{const b=document.createElement('button');b.className=RM[k]?'o rh':'o';b.id='o_'+k;b.setAttribute('role','slider');b.setAttribute('aria-label',NM[k]);b.setAttribute('aria-valuemin',0);b.setAttribute('aria-valuemax',100);b.innerHTML='<i></i><span>'+NM[k]+'</span>';$('os').append(b);let g=null;
 b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);g={x:e.clientX,y:e.clientY,m:0};e.preventDefault()});
 b.addEventListener('pointermove',e=>{if(!g)return;if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>5)g.m=1;if(!g.m)return;const x=e.clientX-cx,y=e.clientY-cy;S[grp(k)][k]={a:Math.atan2(y,x),d:cl((Math.hypot(x,y)/RR-.2)/.8)};place(k);push()});
 const up=()=>{if(g&&!g.m)flip(k);g=null};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',()=>g=null);
 b.addEventListener('keydown',e=>{const s={ArrowUp:-.08,ArrowRight:-.08,ArrowDown:.08,ArrowLeft:.08}[e.key];if(s){at(S,k).d=cl(at(S,k).d+s);place(k);push();e.preventDefault()}else if(e.key==='Enter'||e.key===' '){flip(k);e.preventDefault()}})});
function flip(k){const x=at(S,k);if(x.d<.98){x.was=x.d;x.d=1}else x.d=x.was||.45;place(k);push();say(L(NM[k])+(x.d<1?'':' · '+L('כבוי')))}
function place(k){const x=at(X,k),w=RM[k]?cl(S.mix*4):cl((1-S.mix)*4);$('o_'+k).hidden=w<.08;$('o_'+k).style.opacity=w;const r=RR*(.2+.8*x.d),b=$('o_'+k),v=1-x.d;b.style.transform=`translate(${cx+Math.cos(x.a)*r}px,${cy+Math.sin(x.a)*r}px)`;b.style.setProperty('--v',v.toFixed(2));b.classList.toggle('off',v<.02);b.setAttribute('aria-valuenow',Math.round(v*100))}
// the field: sideways is colour, up and down is light, a touch is one tone
let F=null;const cv=$('c'),g2=cv.getContext('2d');
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);F={x:e.clientX,y:e.clientY,h:S.hue,l:S.light,n:S.en,m:0};if(E&&E.on)E.touch(e.clientX/W);rip.push({x:e.clientX,y:e.clientY,t:performance.now()});if(rip.length>6)rip.shift();stir()});
cv.addEventListener('pointermove',e=>{if(!F)return;const dx=e.clientX-F.x,dy=e.clientY-F.y;if(!F.m&&Math.hypot(dx,dy)<7)return;F.m=1;S.hue=((F.h+dx/Math.min(W,560)*.55)%1+1)%1;S.light=cl(F.l-dy/(H*.55)*(1-S.mix*.8));S.en=cl(F.n-dy/(H*.55)*(S.mix>.05?.3+.7*S.mix:0));fill();push();say(L(CN[Math.round(S.hue*6)%6])+' · '+L((S.mix>.6?['רגוע','זורם','ער','בוער'][Math.min(3,S.en*4|0)]:LN[Math.min(3,S.light*4|0)])))});
['pointerup','pointercancel'].forEach(k=>cv.addEventListener(k,()=>F=null));
// keep, surprise, copy
const rn=(a,b)=>a+Math.random()*(b-a);
const some=(l,n)=>[...l].sort(()=>Math.random()-.5).slice(0,n);
$('sur').onclick=()=>{S=Object.assign({},S,{hue:Math.random(),light:rn(.12,.8),tone:rn(.1,.9),harm:rn(.35,.9),space:rn(.2,.9),move:rn(.1,.9),ins:some(Object.keys(IN),1+(Math.random()*3|0)),en:rn(.25,.85),bpm:Math.round(rn(62,124)),swing:rn(0,.7)});const mk=(l,n,lo)=>{const u=some(l,n),r=Math.random()*TAU;return Object.fromEntries(some(l,6).map((k,i)=>[k,{a:r+i*TAU/6,d:u.includes(k)?rn(lo,.72):1}]))};if(S.mix<.95)S.amb=mk(AK,1+(Math.random()*3|0),.25);if(S.mix>.05)S.rhy=mk(RK,2+(Math.random()*3|0),.3);off={};all();push();if(!(E&&E.on))play(true)};
const strip=()=>{const x=JSON.parse(JSON.stringify(S));[...AK,...RK].forEach(k=>{const q=at(x,k);delete q.was;q.a=+q.a.toFixed(2);q.d=+q.d.toFixed(2)});RG.forEach(q=>x[q]=+(+x[q]).toFixed(3));return x};
$('keep').onclick=()=>{K.unshift({id:Date.now(),s:strip()});K=K.slice(0,24);wr('dase_sound_kept',K);kept();say(L('נשמר. הוא מחכה בשורה למטה'))};
const copy=()=>{const t=L('הצליל שלי בדאסי:')+'\n'+JSON.stringify(strip());const no=()=>{$('pb').hidden=false;$('pb').value=t;$('pb').select();size();say(L('ההעתקה נחסמה. הטקסט מסומן למטה'))};navigator.clipboard?navigator.clipboard.writeText(t).then(()=>say(L('הועתק')),no):no()};
// a sound that comes from outside: only known numbers and names get in
function take(t){let o;try{o=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}catch(_){return false}if(!o||typeof o!=='object'||typeof o.hue!=='number')return false;const n=clone(FIRST),lim={bpm:[50,150],ear:[0,40]};
 RG.forEach(k=>{if(k!=='vol'&&Number.isFinite(o[k]))n[k]=cl(o[k],...(lim[k]||[0,1]))});n.link=o.link===0||o.link===false?0:1;if(Array.isArray(o.ins))n.ins=Object.keys(IN).filter(k=>o.ins.includes(k));if(Array.isArray(o.tracks))n.tracks=['harm',...Object.keys(NM)].filter(k=>o.tracks.includes(k));
 [...AK,...RK].forEach(k=>{const q=o[grp(k)]&&o[grp(k)][k];if(q&&Number.isFinite(q.a)&&Number.isFinite(q.d))n[grp(k)][k]={a:q.a%TAU,d:cl(q.d)}});bring(n);return true}
function bring(n){S=Object.assign(clone(FIRST),clone(n),{vol:S.vol});off={};goal={};all();push()}
const paste=()=>{const box=()=>{$('pb').hidden=false;$('pb').value='';size();$('pb').focus()};if(!(navigator.clipboard&&navigator.clipboard.readText))return box();navigator.clipboard.readText().then(t=>take(t)?say(L('הצליל כאן')):box(),box)};
$('pb').addEventListener('input',()=>{if(take($('pb').value)){$('pb').hidden=true;size();say(L('הצליל כאן'))}});
// places to begin from. Each one is only a beginning
const am=(o,f)=>Object.fromEntries(Object.entries(FIRST[f]).map(([k,x])=>[k,{a:x.a,d:o[k]==null?1:o[k]}]));
const ST=[['ים בלילה',{hue:.67,light:.2,tone:.28,harm:.6,space:.75,move:.3,amb:am({sea:.28},'amb')}],
 ['בוקר נפתח',{hue:.17,light:.68,tone:.6,harm:.6,space:.5,move:.5,ins:['harp','kal'],amb:am({bells:.42,wind:.76},'amb')}],
 ['גשם על הגג',{hue:.03,light:.28,tone:.4,harm:.42,space:.3,amb:am({rain:.3,fire:.58},'amb')}],
 ['אולם גדול',{hue:.8,light:.34,tone:.34,harm:.85,space:1,move:.35,ins:['bowl','voice'],amb:am({bells:.35},'amb')}],
 ['הליכה',{mix:.45,hue:.35,light:.42,harm:.6,en:.45,bpm:92,swing:.35,ins:['kal'],amb:am({sea:.62,bells:.6},'amb'),rhy:am({kick:.38,bass:.45,shake:.62},'rhy')}],
 ['אש ותופים',{mix:.72,hue:.04,light:.36,tone:.3,harm:.5,en:.7,bpm:108,swing:.45,ins:['wood','drop'],amb:am({fire:.25},'amb'),rhy:am({kick:.35,hand:.2,clap:.72,bass:.5},'rhy')}],
 ['ריקוד',{mix:.95,hue:.88,light:.6,tone:.5,harm:.5,en:.88,bpm:122,swing:.15,ins:['harp'],amb:am({},'amb'),rhy:am({kick:.2,clap:.5,shake:.45,bass:.25,arp:.4},'rhy')}],
 ['בין האוזניים',{hue:.52,light:.34,tone:.62,harm:.9,space:.2,move:.2,ear:7,tracks:['harm'],amb:am({sea:.7},'amb')}],
 ['לכי לבד',{mix:.3,hue:.4,light:.45,harm:.65,space:.6,en:.4,bpm:80,far:.75,fast:.5,ins:['bell','kal','drop'],amb:am({wind:.6,bells:.4},'amb'),rhy:am({kick:.5,bass:.5},'rhy')}]];
$('rs').onclick=()=>{bring(FIRST);say(L('חזרנו לצליל ההתחלה. אפשר גם לחזור צעד'))};
function kept(){const mine=K.map(x=>`<button data-k="${+x.id}" aria-label="${L('להחזיר צליל שמור')}"><b style="background:${col(+x.s.hue||0)}"></b>${(()=>{const m=x.s.mix||0,l=[...(m<.95?AK.filter(k=>x.s.amb[k]&&x.s.amb[k].d<.98):[]),...(m>.05?RK.filter(k=>x.s.rhy&&x.s.rhy[k]&&x.s.rhy[k].d<.98):[])].map(k=>L(NM[k]));return l.slice(0,3).join(', ')+(l.length>3?' +'+(l.length-3):'')||L('רק הרמוניה')})()}</button>`).join('');
 $('kept').innerHTML=mine+ST.map(([t,o],i)=>`<button class="st" data-st="${i}"><b style="background:${col(o.hue)}"></b>${L(t)}</button>`).join('')+`<button class="cx" data-cx="c">${L('להעתיק')}</button><button class="cx" data-cx="p">${L('להדביק')}</button>`;size()}
$('kept').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.cx){b.dataset.cx==='c'?copy():paste();return}if(b.dataset.st){const q=ST[b.dataset.st];bring(Object.assign(clone(FIRST),q[1]));say(L(q[0]))}else{const x=K.find(q=>q.id==b.dataset.k);if(!x)return;bring(x.s)}if(!(E&&E.on))play(true)};
const all=()=>{eff();fill();[...AK,...RK].forEach(place)};
function size(){if(!isOpen)return;W=innerWidth;H=innerHeight;const d=Math.min(tier>1?1:TOUCH?1.5:2,devicePixelRatio||1);wheel=null;cv.width=W*d;cv.height=H*d;g2.setTransform(d,0,0,d,0,0);const ph=$('p').offsetHeight,top=104,bot=H-ph-62;$('act').style.bottom=ph+10+'px';const h=Math.max(170,bot-top);cx=W/2;RR=Math.max(84,Math.min(W/2-44,h/2-30,270));cy=top+h/2-8;all();stir()}
addEventListener('resize',size);
let raf=0,last=0,T=0,shH=S.hue,shL=S.light;const buf=new Uint8Array(1024);
function stir(){if(!isOpen)return;wake=performance.now()+4000;if(!raf){last=performance.now();raf=requestAnimationFrame(draw)}}
let slow=0,cH=9;const N=TOUCH?72:120;
function draw(t){raf=0;if(!isOpen)return;const dt=Math.min(.1,(t-last)/1000);if(dt*1000<pace-4){raf=requestAnimationFrame(draw);return}{const ms=t-last;slow=ms>pace*1.55&&ms<400?slow+1:Math.max(0,slow-.25);if(slow>24&&pace<50){slow=0;pace=50}}last=t;T+=dt*(.35+S.move+S.mix*S.en);let dh=X.hue-shH;dh-=Math.round(dh);shH+=dh*Math.min(1,dt*6);shL+=(X.light-shL)*Math.min(1,dt*6);const D=dark();
 g2.fillStyle=bgc||(bgc=getComputedStyle(host).getPropertyValue('--bg'));g2.fillRect(0,0,W,H);
 const gr=g2.createRadialGradient(cx,cy,0,cx,cy,RR*(1.5+S.space*.9));gr.addColorStop(0,col(shH,(D?.42:.5)*(.45+shL*.75)));gr.addColorStop(.5,col(shH+.05,(D?.17:.26)*(.5+shL*.6)));gr.addColorStop(1,col(shH,0));g2.fillStyle=gr;g2.fillRect(0,0,W,H);
 if(E&&E.on)E.an.getByteTimeDomainData(buf);else buf.fill(128);
 g2.lineWidth=1;for(let n=0;n<9;n++){const r0=RR*(.2+n*.1);g2.beginPath();for(let i=0;i<=N;i++){const a=i/N*TAU,w=(buf[((i>N/2?N-i:i)*960/N|0)+n*40]-128)/128;let r=r0+Math.sin(a*3+T*.5+n*.5)*RR*.014*(1+S.move)+Math.sin(a*2-T*.33+n)*RR*.012+w*RR*.22;let x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;for(const q of rip){const ag=(t-q.t)/1000,dx=x-q.x,dy=y-q.y,ds=Math.hypot(dx,dy)||1,k=Math.exp(-Math.pow((ds-ag*150)/26,2))*Math.exp(-ag*1.6)*9;x+=dx/ds*k;y+=dy/ds*k}i?g2.lineTo(x,y):g2.moveTo(x,y)}g2.strokeStyle=col(shH+n*.012,(D?.5:.75)*(1-n*.075),D?12:-20);g2.stroke()}
 // the wheel of colours, and where you are on it
 if(!wheel){const q=Math.ceil(RR+22),k=cv.width/W;wheel=document.createElement('canvas');wheel.width=wheel.height=q*2*k;wheel._q=q;const w=wheel.getContext('2d');w.scale(k,k);w.lineWidth=2;for(let i=0;i<72;i++){w.beginPath();w.arc(q,q,RR+18,-Math.PI/2+i/72*TAU,-Math.PI/2+(i+1.1)/72*TAU);w.strokeStyle=col(i/72,D?.5:.8,D?0:-8);w.stroke()}}g2.drawImage(wheel,cx-wheel._q,cy-wheel._q,wheel._q*2,wheel._q*2);
 // the rhythm: sixteen places on a square-shouldered line, over the calm. A hit pushes its place outward
 if(S.mix>.03){const m=cl(S.mix*2.2),pw=new Float32Array(16),tn=E&&E.on?E.now():0;let head=-1;if(tn)for(const q of E.marks){const ag=tn-q.t;if(ag<0||ag>1.2)continue;pw[q.n]=Math.max(pw[q.n],(q.hits.length?.35+q.hits.length*.2:.06)*Math.exp(-ag*4.5));if(ag<15/S.bpm+.02)head=q.n}
  for(let n=0;n<4;n++){g2.beginPath();for(let i=0;i<=16;i++){const k=i%16,a=-Math.PI/2+k/16*TAU,r=RR*(.34+n*.19)*(1+pw[k]*(.3-.03*n)),x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?g2.lineTo(x,y):g2.moveTo(x,y)}g2.lineWidth=1.2;g2.lineJoin='round';g2.strokeStyle=col(shH+.42,m*(D?.7:.85)*(1-n*.14),D?10:-20);g2.stroke()}
  for(let k=0;k<16;k++){const a=-Math.PI/2+k/16*TAU,r=RR+7;g2.beginPath();g2.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,(k%4?1.6:2.6)+pw[k]*4+(k===head?1.5:0),0,TAU);g2.fillStyle=col(shH+.42,m*(k===head||pw[k]>.1?1:.45),D?12:-18);g2.fill()}}
 if(Math.abs(shH-cH)>.004){cH=shH;const rs=host.style;rs.setProperty('--c1',col(shH));rs.setProperty('--c2',col(shH+.42))}
 if(S.far){const h=-Math.PI/2+S.hue*TAU;g2.beginPath();g2.arc(cx+Math.cos(h)*(RR+18),cy+Math.sin(h)*(RR+18),4,0,TAU);g2.strokeStyle=D?'#fff':'#17202a';g2.lineWidth=1;g2.stroke()}
 const ma=-Math.PI/2+shH*TAU;g2.beginPath();g2.arc(cx+Math.cos(ma)*(RR+18),cy+Math.sin(ma)*(RR+18),7,0,TAU);g2.fillStyle=col(shH,1,D?14:-6);g2.fill();g2.lineWidth=2;g2.strokeStyle=D?'#fff':'#17202a';g2.stroke();
 g2.beginPath();g2.arc(cx,cy,4,0,TAU);g2.fillStyle=D?'#fff':'#17202a';g2.fill();
 for(const q of $('act').querySelectorAll('[data-q]')){const v=E&&E.on?E.level(q.dataset.q):0,p=q._l=Math.max(v,(q._l||0)*.86);if(Math.abs(p-(q._s==null?-1:q._s))>.04){q._s=p;q.firstChild.style.setProperty('--l',p.toFixed(2))}}
 rip=rip.filter(q=>t-q.t<3000);if((E&&E.on)||t<wake)raf=requestAnimationFrame(draw)}
[...AK,...RK].forEach(k=>$('o_'+k).style.color='var(--ink)');
let lt=performance.now();setInterval(()=>{const n=performance.now(),dt=Math.min(.5,(n-lt)/1000);lt=n;if(E&&ctx.state==='running'){if(E.on){drift(dt);watch()}else wT=0;E.tick(dt,document.hidden?1.4:.4)}else wT=0},isOpen?60:90);
if(!window.Snd)['touchend','click'].forEach(k=>document.addEventListener(k,()=>{if(ctx&&E.on&&ctx.state!=='running')ctx.resume().catch(()=>{})},{passive:true}));
if(EN){const w=document.createTreeWalker(root.querySelector('.w'),4);while(w.nextNode()){const n=w.currentNode,t=n.data.trim();if(DICT[t])n.data=DICT[t]}root.querySelectorAll('[aria-label],[placeholder]').forEach(e=>['aria-label','placeholder'].forEach(a=>{const t=e.getAttribute(a);if(t&&DICT[t])e.setAttribute(a,DICT[t])}))}
acts();kept();$('x').onclick=hide;$('x').hidden=!window.Shell;$('th').hidden=!!window.Shell;addEventListener('dase-theme',()=>{setTh();stir()});
let was=null;function hide(){if(!isOpen||!window.Shell)return;isOpen=false;host.style.display='none';if(E)E.meters(false);if(was&&was.focus)try{was.focus({preventScroll:true})}catch(_){}}
function show(){was=document.activeElement;isOpen=true;host.style.display='block';setTh();if(E)E.meters(true);$('play').textContent=L(E&&E.on?'שקט':'לשמוע');say(L(E&&E.on?'לצדדים: צבע · למעלה ולמטה: פתוח או עמום':'לחץ "לשמוע", ואז גרור את האצבע על המסך'));kept();size();$('play').focus({preventScroll:true})}
return{open:show,close:hide,run,ready:audio,get on(){return!!(E&&E.on)},get isOpen(){return isOpen},opts:soundCtx,hit(k,x,v){if(!E||!E.on)return;if(k==='bell')E.bell(v);else E.touch(x==null?Math.random():x,v)},
 get vol(){return S.vol},set vol(v){S.vol=cl(v);$('vol').value=S.vol;if(E)E.set({vol:S.vol});save()},get light(){return S.light},set light(v){S.light=cl(v);fill();push()},
 words(){return L(CN[Math.round(S.hue*6)%6])+', '+L(LN[Math.min(3,S.light*4|0)])+(S.mix>.5?', '+L('קצב'):'')},_s:{get X(){return X},get S(){return S},get E(){return E}},root}
})();
})();
