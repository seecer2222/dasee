/* DaSE: the journal (0.2.16). Writing only. For now only for the creator.
   What is written stays on this device and in the user's own Drive (key dase_journal). Nothing here goes to the AI, the map, the log or the creator room.
   One way out exists, and only by a touch: an entry can be placed, unsent, in the box of the quiet place.
   The surface is one small shader. It draws only while the journal is open and rests by itself after a few seconds. */
(() => {
'use strict';
if (window.Journal) return;
const KEY = 'dase_journal', DRAFT = 'dase_journal_draft', TAU = Math.PI * 2, TOUCH = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HARD = /להתאבד|התאבדות|אתאבד|(^|\s)למות(\s|$|[.,!?])|לא לחיות|לא רוצה לחיות|לסיים את החיים|לפגוע בעצמי|אפגע בעצמי|להרוג את עצמי|suicid|kill myself|want to die|hurt myself/i;
const CARE = 'את זה לא כדאי להחזיק לבד. בער"ן עונים בכל שעה, בטלפון 1201. בסכנה מיידית: 101.';
// ---------- the entries ----------
const book = () => { const b = rd(KEY, null) || {}; return { items: Array.isArray(b.items) ? b.items.filter(e => e && e.id && typeof e.b === 'string') : [], gone: Array.isArray(b.gone) ? b.gone : [] }; };
let L = [];
const load = () => { L = book().items.sort((a, b) => (b.at || 0) - (a.at || 0)); };
function store(f) { const b = book(); f(b); const s = JSON.stringify(b); if (window.DS && DS.set) DS.set(KEY, s); else localStorage.setItem(KEY, s); const ok = localStorage.getItem(KEY) !== null && JSON.stringify(book()).length >= 2 && book().items.length === b.items.length; load(); return ok; }
const title = e => { const l = e.b.trim().split('\n')[0], w = l.split(/\s+/); let t = ''; for (const x of w) { if ((t + ' ' + x).length > 34) return t ? t + '…' : x.slice(0, 33) + '…'; t = (t + ' ' + x).trim(); } return t; };
const d0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const ago = t => { const d = Math.max(0, Math.round((d0(Date.now()) - d0(t)) / 864e5)); if (!d) return 'היום'; if (d === 1) return 'אתמול'; if (d === 2) return 'שלשום'; if (d < 11) return `לפני ${d} ימים`; if (d < 31) return `לפני ${d} יום`; const m = Math.round(d / 30.4); return m < 2 ? 'לפני חודש' : m === 2 ? 'לפני חודשיים' : m < 11 ? `לפני ${m} חודשים` : m < 18 ? 'לפני שנה' : m < 30 ? 'לפני שנתיים' : `לפני ${Math.round(m / 12)} שנים`; };
const when = t => new Date(t).toLocaleString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// ---------- the surface: a ring the liquid flows around, or thin channels that hold the entries ----------
const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 R; uniform float D,t,th,sc,S,mc,mf; uniform vec3 op; uniform vec4 W[8]; uniform vec4 rg; uniform vec3 rn;
float flow(vec2 p){ return 9.*sin(p.x*.0062+t*.11+1.3*sin(p.y*.0041+t*.05))+5.*sin(p.x*.0117-t*.08+p.y*.0065); }
float wake(vec2 p){ float d=0.; for(int i=0;i<8;i++){ vec2 q=p-W[i].xy; float e=exp(-dot(q,q)/9000.); d+=e*(W[i].z*q.y*.011+W[i].w); } return d; }
float sq(float x){ return x*x; }
float groove(float s,float w,float gl,float soft){ float c=exp(-s*s/(w*w)), lip=exp(-(s-w*1.25)*(s-w*1.25)/(w*w*.55)); return mix(-c*.55+lip*gl, -c*.42-lip*.02+exp(-(s-w*1.6)*(s-w*1.6)/(w*w))*.5*gl, th)*soft; }
void main(){
 vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D; float g=0.;
 float f=flow(p), w=wake(p), gl=.34+.34*sin(p.x*.0052-p.y*.0033+t*.13+f*.05);
 float sl=dFdy(f+w)*D, sw=(.5+.5*sin(p.y*.006+f*.03+1.))*.02 - sl*.09;
 if(mc>.002){ float y=p.y+f+w; float u=p.x/R.x*2.-1., half_=op.y*(1.-.22*u*u*u*u), dy=y-op.x, a=abs(dy), k=sign(dy)*max(a-half_,0.);
  float ph=(op.x+k+sc)/S, s=(fract(ph)-.5)*S/max(.6,abs(dFdy(p.y))*D); float vis=smoothstep(half_-2.,half_+12.,a+(half_<1.?20.:0.));
  float far=1.-.45*smoothstep(R.y*.55,R.y,p.y); g+=groove(s,1.35,gl*far+.1,vis)*mc; }
 if(mf>.002){ vec2 q=p-rg.xy; float r=length(q), a=atan(q.x,-q.y), R0=rg.z, R1=R0+34.; r+=w*.45;
  float y=q.y*(1.-R1*R1/max(r*r,R1*R1))+f*.8+w*.4, ph=y/S+.5, gr=length(vec2(dFdx(ph),dFdy(ph)))*D, s=(fract(ph)-.5)/max(gr,.004); float o1=smoothstep(R1-2.,R1+26.,r);
  g+=groove(s,1.25,gl*.62+.06,o1*.85)*mf;
  for(int i=0;i<6;i++){ float k=float(i), rr=R0-k*2.6+(2.6+k*1.1)*sin(a*2.+k*.85+t*.16)+(1.4+k*.5)*sin(a*3.-k*1.3-t*.11); g+=groove(r-rr,k<1.?1.3:1.05,(.34+.4*sin(a+t*.13+k*.5))*(k<1.?1.25:.8)+.16,k<1.?1.:.62)*mf; }
  if(rn.x>0.){ float st=.27, k=floor((a+rn.y)/st+.5); if(k>-.5&&k<rn.x-.5){ float da=(a+rn.y-k*st)*r, near=exp(-abs(k-rn.y/st)*1.1); float seg=smoothstep(0.,2.,r-(R0+13.))*smoothstep(0.,2.,(R0+19.+7.*near)-r); g+=groove(da,1.1,.35+near*.9,seg*rn.z)*mf; } }
  sw+=mf*(smoothstep(R1,R0-20.,r)*.012-exp(-abs(r-R0)/40.)*.006); }
 vec3 base=mix(mix(vec3(.052,.062,.070),vec3(.028,.034,.040),p.y/R.y), mix(vec3(.955,.962,.965),vec3(.888,.903,.911),p.y/R.y), th);
 vec3 lt=mix(vec3(.66,.76,.81),vec3(.86,.90,.92),th); vec3 c=base+sw*mix(1.,-1.4,th)*mix(vec3(.8,1.,1.12),vec3(1.),th)*1.2;
 c+=g>0.?g*lt*mix(.62,.42,th):g*mix(vec3(.062,.066,.07),vec3(.46,.42,.40),th);
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.6; o=vec4(c,1.); }`;
let el, cv, gl = null, U = {}, W = 0, H = 0, D = 1;
const $ = q => el.querySelector(q), GAP = 34, STEP = .27;
function glOn() {
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); el.classList.toggle('nogl', !gl); if (!gl) return;
  const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(pr, h); }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (!gl.isContextLost()) { gl = null; el.classList.add('nogl'); } return; } gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  U = {}; 'R D t th sc S mc mf op W rg rn'.split(' ').forEach(k => U[k] = gl.getUniformLocation(pr, k));
}
// every value only approaches its place and stops
let MODE = 'home', deep = false, CUR = null, T = 0, pace = 1, lastTouch = 0, last = 0, run = false, scT = 0, rotT = 0, pull = null, wi = 0;
const light = () => document.documentElement.classList.contains('light'), now = () => performance.now() / 1000;
const st = { sc: 0, oy: 300, oh: 0, th: 0, mc: 0, mf: 1, rg: [195, 300, 110], rot: 0, nt: 1 }, wk = Array.from({ length: 8 }, () => [0, -999, 0, 0]);
const cy0 = () => H * .4, R00 = () => Math.min(W * .27, H * .17, 132);
const flow = (x, y) => 9 * Math.sin(x * .0062 + T * .11 + 1.3 * Math.sin(y * .0041 + T * .05)) + 5 * Math.sin(x * .0117 - T * .08 + y * .0065);
const wake = (x, y) => { let d = 0; for (const w of wk) { const qx = x - w[0], qy = y - w[1]; d += Math.exp(-(qx * qx + qy * qy) / 9000) * (w[2] * qy * .011 + w[3]); } return d; };
function targets() { const open = MODE !== 'home', k = open || !pull ? [0, 0] : pull; return { rg: [W / 2 + k[0], (deep ? -R00() - 90 : open ? H * .45 : cy0()) + k[1], !deep && open ? Math.max(W * .64, H * .42) : R00()], nt: open ? 0 : 1, oy: open ? H * .45 : st.oy, oh: open && deep ? H * .42 : 0 }; }
function size(snap) { if (!on()) return; W = el.clientWidth; H = el.clientHeight; D = Math.min(devicePixelRatio || 1, TOUCH ? 1.25 : 1.5); cv.width = Math.round(W * D); cv.height = Math.round(H * D); if (snap) { const g = targets(); st.rg = g.rg; st.oy = H * .45; } frameIn(); wakeUp(); }
function wakeUp() { lastTouch = now(); if (!run && on()) { run = true; last = now(); requestAnimationFrame(frame); } }
const MS = TOUCH ? 30 : 15;
function frame() {
  const n = now(), idle = n - lastTouch; if (document.hidden || !on() || (window.DSound && DSound.isOpen)) { run = false; return; }
  if ((n - last) * 1000 < (idle > 3 ? 45 : MS) - 3) { requestAnimationFrame(frame); return; }
  const dt = Math.min(.08, n - last); last = n; const go = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s)), g = targets();
  pace = go(pace, still || idle > 6 ? 0 : 1, .8); T += dt * pace; st.sc = go(st.sc, scT, .16); st.oy = go(st.oy, g.oy, .3); st.oh = go(st.oh, g.oh, .34); st.th = go(st.th, light() ? 1 : 0, .22); st.rg = st.rg.map((v, i) => go(v, g.rg[i], pull && i < 2 ? .09 : .32)); st.nt = go(st.nt, g.nt, .2); st.rot = go(st.rot, rotT, .16); st.mc = go(st.mc, deep ? 1 : 0, .4); st.mf = go(st.mf, deep ? 0 : 1, .4);
  const dec = Math.exp(-dt / 1.25); wk.forEach(w => { w[2] *= dec; w[3] *= dec; });
  if (gl && !gl.isContextLost()) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, W, H); gl.uniform1f(U.D, D); gl.uniform1f(U.t, T); gl.uniform1f(U.th, st.th); gl.uniform1f(U.sc, st.sc); gl.uniform1f(U.S, GAP); gl.uniform1f(U.mc, st.mc); gl.uniform1f(U.mf, st.mf); gl.uniform3f(U.op, st.oy, st.oh, 0); gl.uniform4fv(U.W, wk.flat()); gl.uniform4f(U.rg, st.rg[0], st.rg[1], st.rg[2], 0); gl.uniform3f(U.rn, L.length, st.rot, st.nt); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  place(); if (pace < .004 && idle > 6) { run = false; return; } requestAnimationFrame(frame);
}
function push(x, y, z, w) { const q = wk[wi = (wi + 1) % 8]; q[0] = x; q[1] = y; q[2] = z; q[3] = w; wakeUp(); }

// ---------- the entries on the surface ----------
const at = () => L[Math.max(0, Math.min(L.length - 1, Math.round(rotT / STEP)))];
function around() { const e = at(), b = $('#jrCur'); if (!b) return; b.hidden = !e; if (!e || b.dataset.id === e.id) return; b.dataset.id = e.id; b.innerHTML = `<b>${esc(title(e))}</b><small>${ago(e.at)}</small>`; }
let ROWS = [];
function build() { const l = $('#jrL'); if (!deep) { ROWS = []; const d = str(localStorage.getItem(DRAFT)); l.innerHTML = `<div id="jrHint">${d ? 'להמשיך לכתוב' : 'נגיעה, לכתוב'}</div><button type="button" id="jrCur" hidden></button>`; around(); }
  else l.innerHTML = '<button type="button" data-id="" class="now"><span>מה שבא לך</span></button>' + L.map(e => `<button type="button" data-id="${esc(e.id)}"><span>${esc(title(e))}</span><small>${ago(e.at)}</small></button>`).join(''); if (deep) ROWS = [...l.children]; place(); }
const str = t => String(t || '').trim();
function place() {
  if (!deep) { const h = $('#jrHint'); if (!h) return; h.style.transform = `translate(${(st.rg[0] - W / 2).toFixed(1)}px,${(st.rg[1] - 14).toFixed(1)}px)`; $('#jrCur').style.top = cy0() + R00() + 48 + 'px'; return; }
  const c = Math.floor(H * .12 / GAP + 1) * GAP; ROWS.forEach((b, i) => { let y = c + i * GAP * 2 - st.sc, d = y - st.oy; if (st.oh > 1) y += Math.sign(d || -1) * st.oh; if (y < -60 || y > H + 60) { b.style.visibility = 'hidden'; return; } y -= flow(W * .5, y) + wake(W * .5, y); const a = Math.max(0, Math.min(1, (y - 8) / 40, (H - 96 - y) / 40)); b.style.transform = `translateY(${(y - 17).toFixed(2)}px)`; b.style.opacity = a.toFixed(2); b.style.visibility = a < .05 ? 'hidden' : ''; });
}
const lim = v => Math.max(0, Math.min(v, Math.max(0, (L.length + 1) * GAP * 2 - H * .5)));

// ---------- writing and reading ----------
let ask = '', dead = null;
function frameIn() { const i = $('#jrIn'), kb = el.classList.contains('kb'); i.style.top = (kb ? 4 : H * .1) + 'px'; i.style.height = (kb ? H - 10 : H * .76) + 'px'; }
function show(m, e) { MODE = m; CUR = e || null; pull = null; hide(); frameIn(); const home = m === 'home'; $('#jrL').classList.toggle('on', home); $('#jrD').classList.toggle('on', home); $('#jrD').classList.toggle('deep', deep); const i = $('#jrIn'); i.classList.remove('on'); if (home) build(); else { paint(); i.classList.add('on'); if (m === 'write') $('#jrT').focus({ preventScroll: true }); else i.focus({ preventScroll: true }); } wakeUp(); }
function paint() {
  const i = $('#jrIn'), e = CUR;
  if (MODE === 'write') { const d = localStorage.getItem(DRAFT) || ''; i.innerHTML = `<textarea id="jrT" placeholder="${esc(ask || 'מה שבא לך')}" aria-label="${esc(ask || 'מה שבא לך')}"></textarea><p id="jrM" role="status"></p><div class="row"><button type="button" data-a="nosave">לא לשמור</button><button type="button" data-a="save">לשמור</button></div>`; const t = $('#jrT'); t.value = d; t.oninput = () => { draft(t.value); push(W * (.86 - (t.value.length * 7 % 64) / 100), H * .8, .5, 3); }; }
  else if (MODE === 'read') i.innerHTML = `<small>${esc(when(e.at))}</small><div id="jrB">${e.q ? `<p class="m">${esc(e.q)}</p>` : ''}<p class="tx">${esc(e.b)}</p>${HARD.test(e.b) ? `<p class="m">${esc(CARE)}</p>` : ''}${(e.n || []).map(n => `<div class="late"><small>${ago(n.at)}</small><p class="tx">${esc(n.w)}</p></div>`).join('')}<div class="late"><label for="jrN"><small>שורה מהיום. המקור לא משתנה.</small></label><input id="jrN" autocomplete="off" maxlength="600" placeholder="מה אני רואה בזה עכשיו" enterkeyhint="done"></div><p class="end"><button type="button" data-a="quiet">לקחת למקום השקט</button><button type="button" data-a="gone">למחוק</button></p></div><div class="row"><button type="button" data-a="home">חזרה</button><button type="button" data-a="late" id="jrAdd" hidden>להוסיף</button></div>`;
}
const draft = t => { try { t.trim() ? localStorage.setItem(DRAFT, t) : localStorage.removeItem(DRAFT); } catch (_) {} };
const log = a => { try { window.DS && DS.log && DS.log('jour', { a }); } catch (_) {} };
function save() { const t = $('#jrT').value.trim(); if (!t) { draft(''); show('home'); return; } const id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), e = { id, at: Date.now(), b: t, n: [] }; if (ask) e.q = ask; let ok = false; try { ok = store(b => b.items.push(e)) && L.some(x => x.id === id && x.b === t); } catch (_) {} if (!ok) { load(); $('#jrM').textContent = 'המכשיר לא נתן לשמור. מה שכתבת נשאר כאן.'; return; } draft(''); ask = ''; rotT = 0; scT = 0; log('save'); if (window.Snd) Snd.hit('bell', null, .2); show(HARD.test(t) ? 'read' : 'home', HARD.test(t) ? L.find(x => x.id === id) : null); }
function late() { const x = $('#jrN'), w = x && x.value.trim(); if (!w || !CUR) return; const id = CUR.id; if (!store(b => { const e = b.items.find(y => y.id === id); if (e) { e.n = (e.n || []).concat({ at: Date.now(), w }); } })) return; CUR = L.find(y => y.id === id); if (!CUR) { show('home'); return; } paint(); const b = $('#jrB'); b.scrollTop = b.scrollHeight; push(W * .5, H * .7, .5, 4); }
function gone() { const id = CUR.id; store(b => { b.items = b.items.filter(e => e.id !== id); b.gone = b.gone.filter(g => g.id !== id).concat({ id, t: Date.now() }); }); log('gone'); rotT = Math.min(rotT, Math.max(0, L.length - 1) * STEP); scT = lim(scT); show('home'); }
function sure(b, f) { if (dead === b) { dead = null; f(); return; } dead = b; const t = b.textContent; b.textContent = 'בטוח? עוד נגיעה מוחקת'; setTimeout(() => { if (dead === b) { dead = null; b.textContent = t; } }, 4000); }
const USES = [['לפרוק', 'מה יושב עכשיו?'], ['לפני שיחה קשה', 'מה אני רוצה שיבינו?'], ['מכתב לעצמי', 'למי שאהיה בעוד חודש'], ['חלום', 'לפני שהוא נעלם'], ['דבר אחד לאורך זמן', 'איך זה היום?'], ['לתעד מסודר', 'מה קרה, מתי, ומי היה שם?']];
function hide() { const s = $('#jrS'); if (!s.classList.contains('on')) return; s.classList.remove('on'); }
function sheet(k) {
  const s = $('#jrS'), top = t => `<div class="row"><h2>${t}</h2><button type="button" data-a="close">לסגור</button></div>`;
  if (k === 'uses') s.innerHTML = top('בשביל מה') + USES.map((u, n) => `<button type="button" class="it" data-use="${n}"><span>${u[0]}</span><small>${u[1]}</small></button>`).join('');
  else { const rows = q => { const l = L.filter(e => !q || (e.b + ' ' + (e.n || []).map(n => n.w).join(' ')).toLowerCase().includes(q.toLowerCase())); return l.slice(0, 200).map(e => `<button type="button" class="it" data-id="${esc(e.id)}"><span>${esc(title(e))}</span><small>${ago(e.at)}</small></button>`).join('') || `<p class="m">${L.length ? 'לא נמצא.' : 'עוד לא כתבת כאן.'}</p>`; }; s.innerHTML = top('למצוא') + `<input id="jrQ" placeholder="מילה שזכורה לך" aria-label="חיפוש ביומן" autocomplete="off"><div id="jrR">${rows('')}</div>`; $('#jrQ').oninput = () => { $('#jrR').innerHTML = rows($('#jrQ').value.trim()); }; }
  s.scrollTop = 0; s.classList.add('on'); (k === 'uses' ? s.querySelector('.it') : $('#jrQ')).focus({ preventScroll: true }); wakeUp();
}
function dive(v) { deep = v; scT = st.sc = 0; pull = null; if (!v) st.rg = targets().rg; show('home'); }

function make() {
  const c = document.createElement('style'); c.textContent = `#jour{--jb:#0a0c0e;--ji:#e9edef;--jm:#9aa4aa;--jl:rgba(225,235,240,.16);--js:rgba(14,17,19,.985);position:fixed;inset:0;top:calc(52px + env(safe-area-inset-top));z-index:9;display:none;background:var(--jb);color:var(--ji);font:300 17px/1.6 Heebo,Assistant,system-ui,sans-serif;overflow:hidden;overflow:clip;touch-action:none;user-select:none;-webkit-user-select:none}
:root.light #jour{--jb:#edeff0;--ji:#1a2024;--jm:#59646a;--jl:rgba(26,32,36,.18);--js:rgba(247,248,248,.985)}#jour.on{display:block}#jour *{box-sizing:border-box;min-width:0}#jour [hidden]{display:none!important}
#jour button,#jour input,#jour textarea{font:inherit;color:inherit;background:none;border:0;padding:0;border-radius:0;margin:0;box-shadow:none}#jour button{cursor:pointer;min-height:44px;-webkit-tap-highlight-color:transparent}#jour :focus-visible{outline:1px solid var(--jm);outline-offset:4px;border-radius:4px}#jrIn:focus,#jrIn:focus-visible{outline:0!important}
#jour canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#jour.nogl canvas{display:none}#jour.nogl::before{content:"";position:absolute;left:50%;top:40%;width:min(54%,34vh,264px);aspect-ratio:1;transform:translate(-50%,-50%);border:1px solid var(--jm);border-radius:50%;opacity:.6}#jour.nogl.busy::before{opacity:0}
#jour .fd{opacity:0;pointer-events:none;visibility:hidden;transition:opacity .45s,visibility .45s}#jour .fd.on{opacity:1;pointer-events:auto;visibility:visible;transition:opacity .45s}
#jrX{position:absolute;top:6px;left:14px;z-index:7;width:44px;font-size:24px!important;color:var(--jm)!important}#jour.busy #jrX{display:none}
#jrHint{position:absolute;top:0;inset-inline:0;text-align:center;font-size:18px;line-height:28px;pointer-events:none}#jrCur{position:absolute;inset-inline:60px;text-align:center}#jrCur b,#jrCur small{display:block}#jrCur b{font-weight:400;font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#jour small,#jour .m{color:var(--jm);font-size:15px}#jrL{position:absolute;inset:0}#jrL [data-id]:not(#jrCur){position:absolute;top:0;inset-inline:0;height:34px;min-height:0;padding:0 26px;display:flex;align-items:center;justify-content:space-between;gap:18px;text-align:start;will-change:transform}#jrL [data-id]:not(#jrCur)::before{content:"";position:absolute;inset:-6px 0}#jrL span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 0 10px var(--jb),0 0 4px var(--jb)}#jrL small{flex:none;font-size:14px;text-shadow:0 0 8px var(--jb)}#jrL .now span{font-size:21px}
#jrIn{position:absolute;inset-inline:0;display:flex;flex-direction:column;padding:0 28px;max-width:620px;margin-inline:auto}#jrB{flex:1;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:10px 0;font-size:18px;line-height:1.75}#jrB .tx{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 10px;user-select:text;-webkit-user-select:text}#jrB p.m{margin:0 0 10px}#jrT{flex:1;width:100%;resize:none;outline:0!important;font-size:21px!important;line-height:1.65!important;touch-action:auto;user-select:text;-webkit-user-select:text}#jour ::placeholder{color:var(--jm);opacity:1}#jrM{margin:0;font-size:15px;color:var(--jm)}#jrM:empty{display:none}
#jour .row{display:flex;align-items:center;justify-content:space-between;gap:20px}#jour .row button{font-weight:400}#jour .late{border-top:1px solid var(--jl);margin-top:14px;padding-top:10px}#jrN{width:100%;font-size:17px!important;padding:8px 0!important;outline:0;user-select:text;-webkit-user-select:text}#jrB .end{display:flex;justify-content:space-between;gap:16px;margin:14px 0 0}#jrB .end button{color:var(--jm);font-size:15px}
#jrD{position:absolute;bottom:calc(14px + env(safe-area-inset-bottom));inset-inline:0;margin:auto;width:min(300px,calc(100% - 40px));display:flex;justify-content:space-around;z-index:3}#jrD button{min-width:72px;font-size:14px;display:grid;justify-items:center;gap:3px;padding:7px 0}#jrD svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.25;stroke-linecap:round;stroke-linejoin:round}#jrD .fg,#jrD.deep .al{display:none}#jrD.deep .fg{display:grid}#jour.kb #jrD{display:none}
#jrS{position:absolute;inset:auto 0 0;z-index:8;max-height:78%;overflow:auto;touch-action:pan-y;background:var(--js);padding:14px 26px calc(22px + env(safe-area-inset-bottom))}#jrS>*{max-width:560px;margin-inline:auto!important}#jrS h2{font:400 20px/1.3 Heebo,sans-serif;margin:0}#jrQ{display:block;width:100%;font-size:19px!important;padding:8px 0!important;border-bottom:1px solid var(--jl)!important}#jour #jrQ:focus,#jour #jrN:focus{outline:0}#jrS .it{display:flex;width:100%;justify-content:space-between;align-items:center;gap:16px;text-align:start;padding:10px 0;border-bottom:1px solid var(--jl)}#jrS .it small{flex:none;font-size:14px}@media(max-height:330px),(max-height:460px) and (orientation:landscape){#jour:not(.kb) #jrD{inset-inline:auto 14px;width:84px;flex-direction:column;margin:0}#jrCur small{display:none!important}}@media(prefers-reduced-motion:reduce){#jour *{transition:none!important}}`;
  document.head.appendChild(c); el = document.createElement('section'); el.id = 'jour'; el.dir = 'rtl'; el.setAttribute('aria-label', 'היומן');
  el.innerHTML = `<canvas aria-hidden="true"></canvas><button type="button" id="jrX" aria-label="סגור">×</button><div id="jrL" class="fd"></div><section id="jrIn" class="fd" tabindex="-1"></section><nav id="jrD" class="fd" aria-label="פעולות"><button type="button" data-a="fig" class="fg"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>הדמות</button><button type="button" data-a="all" class="al"><svg viewBox="0 0 24 24"><path d="M4 7c5-2 11 2 16 0M4 12c5-2 11 2 16 0M4 17c5-2 11 2 16 0"/></svg>הכול</button><button type="button" data-a="find"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>למצוא</button><button type="button" data-a="uses"><svg viewBox="0 0 24 24"><path d="M4 20h16M6 15.5 15.8 5.7l2.5 2.5L8.5 18H6z"/></svg>בשביל מה</button></nav><section id="jrS" class="fd" aria-label="בחירה"></section>`;
  document.body.appendChild(el); cv = $('canvas'); glOn(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { glOn(); wakeUp(); });
  // touch: inside the ring to write, around it to turn, up to go down into everything
  let P = null, moved = false, fig = '', fa = 0; const pt = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  el.addEventListener('pointerdown', e => { moved = false; P = null; if (e.target.closest('#jrS,#jrX')) return; if ($('#jrS').classList.contains('on')) { hide(); moved = true; return; } const [x, y] = pt(e); push(x, y, 9, 0); if (MODE !== 'home' || e.target.closest('#jrD')) return; const q = [x - st.rg[0], y - st.rg[1]], r = Math.hypot(...q); fig = deep ? '' : r < st.rg[2] + 6 ? 'in' : r < st.rg[2] + 90 ? 'turn' : ''; fa = Math.atan2(q[0], -q[1]); P = { x, y, x0: x, y0: y, s: scT, v: 0 }; });
  el.addEventListener('pointermove', e => { const [x, y] = pt(e); if (!P) { if (MODE === 'home' && e.pointerType === 'mouse' && !e.target.closest('#jrS') && Math.hypot(x - wk[wi][0], y - wk[wi][1]) > 34) push(x, y, 5, 0); return; } const dy = y - P.y; if (Math.hypot(x - P.x0, y - P.y0) > 8) moved = true; if (Math.hypot(x - wk[wi][0], y - wk[wi][1]) > 22) push(x, y, 11, Math.max(-9, Math.min(9, -dy * .5))); else { wk[wi][0] = x; wk[wi][1] = y; wakeUp(); }
    if (deep) { P.v = P.v * .6 - dy * .4; if (moved) scT = lim(P.s - (y - P.y0)); } else if (fig === 'in' && moved) { const rx = x - P.x0, ry = y - P.y0, d = Math.hypot(rx, ry) || 1, k = 48 * (1 - Math.exp(-d / 70)) / d; pull = [rx * k, ry * k]; } else if (fig === 'turn' && L.length) { const q = Math.atan2(x - st.rg[0], -(y - st.rg[1])); let da = q - fa; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; fa = q; rotT = Math.max(-.1, Math.min((L.length - 1) * STEP + .1, rotT - da)); around(); } P.x = x; P.y = y; });
  const up = e => { if (!P) return; const p = P, ry = p.y - p.y0, rx = p.x - p.x0; P = null; pull = null; rotT = Math.max(0, Math.min(Math.max(0, L.length - 1), Math.round(rotT / STEP))) * STEP; if (e.type !== 'pointercancel' && moved && Math.abs(ry) > 70 && Math.abs(ry) > Math.abs(rx) * 1.6) { if (!deep && fig === '' && ry < 0) { dive(true); return; } if (deep && ry > 0 && p.s < 8) { dive(false); return; } } if (deep) scT = Math.round(lim(scT + p.v * 9) / GAP) * GAP; around(); wakeUp(); };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { if (deep && MODE === 'home' && !e.target.closest('#jrS')) { scT = lim(scT + e.deltaY); wakeUp(); } }, { passive: true });
  el.addEventListener('click', e => {
    if (moved) { moved = false; return; } const b = e.target.closest('button'); if (!b) { const [x, y] = pt(e); if (MODE === 'home' && !deep && !e.target.closest('#jrS') && Math.hypot(x - st.rg[0], y - st.rg[1]) < st.rg[2]) { ask = ''; show('write'); } return; }
    if (b.id === 'jrX') { close(); return; } if (b.dataset.use) { ask = USES[+b.dataset.use][1]; show('write'); return; }
    if (b.dataset.id !== undefined) { if (deep && b.closest('#jrL')) st.oy = pt(e)[1] || H * .4; const x = L.find(q => q.id === b.dataset.id); if (x) show('read', x); else { ask = ''; show('write'); } return; }
    const a = b.dataset.a; if (a === 'all' || a === 'fig') dive(a === 'all'); else if (a === 'find' || a === 'uses') sheet(a); else if (a === 'close') hide(); else if (a === 'home') show('home'); else if (a === 'save') save(); else if (a === 'late') late(); else if (a === 'gone') sure(b, gone);
    else if (a === 'nosave') { if ($('#jrT').value.trim()) sure(b, () => { draft(''); ask = ''; show('home'); }); else { draft(''); ask = ''; show('home'); } }
    else if (a === 'quiet') { const t = CUR.b; close(); if (window.daseOpen) Promise.resolve(window.daseOpen('here')).then(() => { if (window.Here && Here.put) Here.put(t); }); } });
  el.addEventListener('input', e => { if (e.target.id === 'jrN') $('#jrAdd').hidden = !e.target.value.trim(); });
  document.addEventListener('keydown', e => { if (!on() || (window.DSound && DSound.isOpen)) return; if (e.target.id === 'jrN' && e.key === 'Enter' && !e.isComposing) { late(); return; } if (e.key === 'Escape') { if ($('#jrS').classList.contains('on')) hide(); else if (MODE !== 'home') show('home'); else close(); return; } if (MODE === 'home' && !deep && !$('#jrS').classList.contains('on') && /^Arrow(Left|Right)$/.test(e.key) && L.length) { rotT = Math.max(0, Math.min(L.length - 1, Math.round(rotT / STEP) + (e.key === 'ArrowLeft' ? 1 : -1))) * STEP; around(); wakeUp(); } });
  const vv = window.visualViewport, fit = () => { if (!on()) return; const k = Math.max(0, innerHeight - vv.height - vv.offsetTop); el.style.bottom = k > 60 ? k + 'px' : ''; el.classList.toggle('kb', k > 60); size(); }; if (vv) vv.addEventListener('resize', fit); window.addEventListener('resize', () => size());
  window.addEventListener('dase-theme', wakeUp); document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeUp(); });
  window.addEventListener('dase-sync', () => { if (!on()) return; const n = L.map(e => e.id + (e.t || 0)).join(); load(); if (MODE === 'home' && n !== L.map(e => e.id + (e.t || 0)).join()) { rotT = Math.max(0, Math.min(rotT, (L.length - 1) * STEP)); build(); wakeUp(); } });
  new MutationObserver(() => { const b = MODE !== 'home'; if (el.classList.contains('busy') !== b) el.classList.toggle('busy', b); }).observe($('#jrIn'), { attributes: true, attributeFilter: ['class'] });
}
const on = () => !!el && el.classList.contains('on');
function close() { el.classList.remove('on', 'kb'); el.style.bottom = ''; }
window.Journal = { open() { if (!el) make(); load(); el.classList.add('on'); deep = false; rotT = scT = 0; ask = ''; MODE = 'home'; st.th = light() ? 1 : 0; st.mc = 0; st.mf = 1; W = el.clientWidth; H = el.clientHeight; size(true); show('home'); $('#jrX').focus({ preventScroll: true }); }, close() { if (el) close(); }, _s: { st, get run() { return run; }, get L() { return L; }, get gl() { return !!gl; } } };
})();
