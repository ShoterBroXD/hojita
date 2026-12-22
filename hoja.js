'use strict';
/* La hoja del calendario: se pinta en un canvas y, al pasar de mes, se dobla como papel con WebGL. */
const cal = $('cal'), pageCv = $('page');
let curlCv = $('curl');
const G = { W: 0, H: 348, top: 60, wd: 24, grid: 252, side: 12, pad: 64, dpr: 1 };
const FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const backOut = (t, s = 1.9) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
let C = {};
function readColors() {
  const cs = getComputedStyle(document.documentElement);
  for (const k of ['paper', 'paper-lo', 'paper-back', 'edge', 'ink', 'muted', 'faint', 'ok', 'warn']) C[k] = cs.getPropertyValue('--' + k).trim();
}
function rgb(s) { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = s; const h = c.fillStyle; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }

function cells(y, m) {
  const lead = (new Date(y, m, 1).getDay() + 6) % 7, n = dim(y, m), rows = Math.max(5, Math.ceil((lead + n) / 7));
  const cw = (G.W - 2 * G.side) / 7, rh = G.grid / rows, out = [];
  for (let i = 0; i < rows * 7; i++) {
    const t = new Date(y, m, 1 - lead + i);
    out.push({ y: t.getFullYear(), m: t.getMonth(), d: t.getDate(), inM: i >= lead && i < lead + n,
      x: G.side + (i % 7) * cw, yy: G.top + G.wd + Math.floor(i / 7) * rh, w: cw, h: rh });
  }
  return out;
}

/* ---------- Stickers ---------- */
const imgs = new Map(), sprites = new Map();
function getImg(src) {
  let i = imgs.get(src);
  if (!i) { i = new Image(); i.onload = () => { sprites.clear(); if (!flip) drawPage(); }; i.src = src; imgs.set(src, i); }
  return i.complete && i.naturalWidth ? i : null;
}
/* Cada sticker se dibuja una vez con su sombra y luego solo se copia, para que animar sea barato */
const SP = 14;
function sprite(s, size) {
  const id = `${s.id}|${s.color}|${s.name}|${s.img ? s.img.length + s.img.slice(-24) : ''}|${size}`;
  let cv = sprites.get(id); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil((size + SP * 2) * G.dpr);
  const c = cv.getContext('2d'); c.scale(G.dpr, G.dpr); c.translate(SP + size / 2, SP + size / 2);
  const h = size / 2, box = () => rr(c, -h, -h, size, size, size * .275);
  const im = s.img && getImg(s.img);
  c.fillStyle = s.img ? '#fff' : s.color;
  c.shadowColor = 'rgba(12,16,28,.20)'; c.shadowBlur = 10 * G.dpr; c.shadowOffsetY = 5 * G.dpr; box(); c.fill();
  c.shadowColor = 'rgba(12,16,28,.22)'; c.shadowBlur = 2.5 * G.dpr; c.shadowOffsetY = 1 * G.dpr; box(); c.fill();
  c.shadowColor = 'transparent';
  c.save(); box(); c.clip();
  if (im) { c.imageSmoothingQuality = 'high'; c.drawImage(im, -h, -h, size, size); }
  else if (!s.img) {
    const g = c.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(.55, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
    c.fillStyle = g; c.fillRect(-h, -h, size, size);
    const t = initials(s.name);
    c.fillStyle = '#fff'; c.font = `700 ${size * (t.length > 1 ? .42 : .54)}px ui-rounded,${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, size * .03);
  }
  c.restore();
  // filo de luz arriba
  const e = c.createLinearGradient(0, -h, 0, h); e.addColorStop(0, 'rgba(255,255,255,.42)'); e.addColorStop(.4, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(0,0,0,.14)');
  rr(c, -h + .4, -h + .4, size - .8, size - .8, size * .265); c.strokeStyle = e; c.lineWidth = .8; c.stroke();
  sprites.set(id, cv); return cv;
}
function stamp(c, s, size, x, y, rot, k) {
  const w = size + SP * 2; c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.drawImage(sprite(s, size), -w / 2, -w / 2, w, w); c.restore();
}
/* t: { s: escala, a: opacidad, r: giro extra, ck: trazo del check de 0 a 1 } */
function drawItem(c, it, t) {
  t = t || {};
  const k = t.s ?? 1, a = t.a ?? 1; if (a <= 0 || k <= 0) return;
  c.save(); c.globalAlpha *= a;
  const n = it.list.length, r = it.rot + (t.r || 0);
  if (n > 1) stamp(c, it.list[1].s, it.size - 3, it.cx + 5 * k, it.cy - 4 * k, r + .2, k);
  stamp(c, it.list[0].s, it.size, it.cx - (n > 1 ? 3 : 1), it.cy - 1, r, k);
  if (it.end) {                          // aro punteado: ese día termina una prueba o promo
    const h = it.size / 2 * k + 3.5; c.save(); c.translate(it.cx - (n > 1 ? 3 : 1), it.cy - 1); c.rotate(r);
    rr(c, -h, -h, 2 * h, 2 * h, h * .56); c.setLineDash([4.2, 3.2]); c.lineCap = 'round'; c.lineWidth = 1.8; c.strokeStyle = C.warn; c.stroke(); c.restore();
  } else if (it.promo) {                 // punto: cobro con precio de prueba o promo
    c.beginPath(); c.arc(it.cx + (it.size / 2 - 2) * k, it.cy - (it.size / 2 - 1) * k, 5 * k, 0, 7); c.fillStyle = C.paper; c.fill();
    c.beginPath(); c.arc(it.cx + (it.size / 2 - 2) * k, it.cy - (it.size / 2 - 1) * k, 3.4 * k, 0, 7); c.fillStyle = C.warn; c.fill();
  }
  const ck = it.paid ? t.ck ?? 1 : 0, txt = String(it.d), bk = clamp(k * 1.05, 0, 1.15);
  c.font = `650 11px ${FONT}`; c.textBaseline = 'middle';
  const bw = c.measureText(txt).width + 10 + 10 * Math.min(1, ck * 2), bx = Math.min(it.cx + 21 - bw / 2, G.W - bw - 5), by = it.cy + 8;
  c.translate(bx + bw / 2, by + 8); c.scale(bk, bk); c.translate(-bw / 2, -8);
  c.shadowColor = 'rgba(12,16,28,.22)'; c.shadowBlur = 5 * G.dpr; c.shadowOffsetY = 1.5 * G.dpr;
  rr(c, 0, 0, bw, 16, 8); c.fillStyle = it.now ? C.ink : C.paper; c.fill(); c.shadowColor = 'transparent';
  if (ck > 0) {
    const u = clamp(ck * 1.4 - .4), P = [[5, 8.3], [7.6, 10.8], [12, 5.6]];
    c.strokeStyle = C.ok; c.lineWidth = 1.9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...P[0]);
    const f = clamp(u / .35), g = clamp((u - .35) / .65);
    c.lineTo(P[0][0] + (P[1][0] - P[0][0]) * f, P[0][1] + (P[1][1] - P[0][1]) * f);
    if (g) c.lineTo(P[1][0] + (P[2][0] - P[1][0]) * g, P[1][1] + (P[2][1] - P[1][1]) * g);
    if (u) c.stroke();
  }
  c.fillStyle = it.now ? C.paper : C.ink; c.textAlign = 'right'; c.fillText(txt, bw - 5, 8.5);
  c.restore();
}

/* ---------- La página de un mes ---------- */
/* Devuelve el papel sin stickers y la lista de stickers aparte, para poder animarlos */
function makePage({ y, m }) {
  const { W, H, dpr } = G, cv = document.createElement('canvas');
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const pg = c.createLinearGradient(0, 0, 0, H); pg.addColorStop(0, C.paper); pg.addColorStop(.6, C.paper); pg.addColorStop(1, C['paper-lo']);
  rr(c, 0, 0, W, H, 22); c.fillStyle = pg; c.fill();
  rr(c, .5, .5, W - 1, H - 1, 21.5); c.strokeStyle = C.edge; c.lineWidth = 1; c.stroke();
  for (let i = 0; i < 12; i++) {
    const x = 34 + 3.5 + i * (W - 68 - 7) / 11;
    c.beginPath(); c.arc(x, 12.5, 4.6, 0, 7); c.fillStyle = 'rgba(20,24,34,.42)'; c.fill();
    c.beginPath(); c.arc(x, 13.2, 4.6, .3, 2.84); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .8; c.stroke();
  }
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = `650 20px ${FONT}`; c.fillStyle = C.ink; c.fillText(cap(MES[m]), 22, 43);
  const tw = c.measureText(cap(MES[m])).width;
  c.font = `400 20px ${FONT}`; c.fillStyle = C.muted; c.fillText(y, 22 + tw + 6, 43);
  c.strokeStyle = C.ink; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round';
  for (const [x, s] of [[W - 70, -1], [W - 27, 1]]) { c.beginPath(); c.moveTo(x - 2.8 * s, 37.4); c.lineTo(x + 2.8 * s, 43); c.lineTo(x - 2.8 * s, 48.6); c.stroke(); }
  const cw = (W - 2 * G.side) / 7;
  c.textAlign = 'center'; c.font = `450 12.5px ${FONT}`; c.fillStyle = C.muted;
  ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].forEach((t, i) => c.fillText(t, G.side + (i + .5) * cw, G.top + 13));
  const by = {}, items = [];
  for (const x of events(y, m)) (by[x.d] ||= []).push(x);
  for (const q of cells(y, m)) {
    const cx = q.x + q.w / 2, cy = q.yy + q.h / 2, k = key(q.y, q.m, q.d), now = k === today, list = q.inM && by[q.d];
    if (list) { items.push({ k, d: q.d, cx, cy, now, list, paid: list.some(x => !x.only) && list.every(x => x.only || x.paid), end: list.some(x => x.end), promo: list.some(x => x.promo), size: Math.min(36, q.h - 8), rot: (((q.d * 37) % 11) - 5) * .02 }); continue; }
    if (now && q.inM) { c.fillStyle = C.ink; c.beginPath(); c.arc(cx, cy, 16.5, 0, 7); c.fill(); }
    c.font = `${now ? 600 : 500} 16px ${FONT}`; c.fillStyle = !q.inM ? C.faint : now ? C.paper : C.ink;
    c.fillText(q.d, cx, cy + .5);
  }
  return { cv, items };
}
let cur = null;                         // página que se ve en reposo
function compose(target, page, fn) {
  const { W, H, dpr } = G, w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
  const c = target.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.drawImage(page.cv, 0, 0); c.scale(dpr, dpr);
  for (const it of page.items) drawItem(c, it, fn && fn(it));
}
function drawPage() { cur = makePage(view); compose(pageCv, cur, fxAt); }

/* ---------- Efectos sueltos de un sticker ---------- */
const fx = new Map(); let fxRaf = 0;
function play(k, type, delay = 0) { if (calm.matches) return; fx.set(k, { type, t0: performance.now() + delay }); fxRun(); }
function fxAt(it) {
  const f = fx.get(it.k); if (!f) return;
  const ms = performance.now() - f.t0;
  if (f.type === 'pop') { const t = clamp(ms / 420); if (t === 1) fx.delete(it.k); return t <= 0 ? { a: 0 } : { s: .3 + .7 * backOut(t, 2.4), a: clamp(t * 4) }; }
  if (f.type === 'press') return { s: 1 - .11 * smooth(0, 110, ms) };
  if (f.type === 'free') { const t = clamp(ms / 300); if (t === 1) fx.delete(it.k); return { s: .89 + .11 * backOut(t, 4) }; }
  if (f.type === 'drop') {              // cae sobre la hoja y rebota
    const t = clamp(ms / 720); if (t === 1) fx.delete(it.k); if (t <= 0) return { a: 0 };
    if (t < .42) { const u = t / .42; return { s: 2.5 - 1.6 * u * u * u, a: clamp(u * 2.4), r: .34 * (1 - u), ck: 0 }; }
    const u = (t - .42) / .58; return { s: 1 - .1 * Math.cos(u * 9) * Math.pow(1 - u, 2), ck: u };
  }
  if (f.type === 'paid') {              // se hunde y se traza el check
    const t = clamp(ms / 640); if (t === 1) fx.delete(it.k); if (t <= 0) return { ck: 0 };
    return { s: 1 - .17 * Math.sin(Math.min(1, t * 1.7) * Math.PI) + .05 * Math.sin(t * Math.PI * 2) * (t > .59 ? -1 : 0), ck: smooth(.2, .95, t) };
  }
}
function fxRun() {
  cancelAnimationFrame(fxRaf);
  const tick = () => {
    if (!fx.size) return;
    if (!flip && cur) { compose(pageCv, cur, fxAt); for (const k of fx.keys()) if (!cur.items.some(i => i.k === k)) fx.delete(k); }
    if ([...fx.values()].every(f => f.type === 'press' && performance.now() - f.t0 > 130)) return;
    fxRaf = requestAnimationFrame(tick);
  };
  tick();
}
function popAll(from = 0) { cur.items.forEach((it, i) => play(it.k, 'pop', from + i * 55)); }

/* ---------- Papel en 3D ---------- */
/* El papel sigue plano hasta acercarse al doblez, ahí se levanta y se enrolla sobre un cono suave */
const VS = `
attribute vec2 a; uniform vec2 S,P,N; uniform float c,R,L,h,K; varying vec2 uv; varying vec3 n; varying float dd;
void main(){
  vec2 p=a*S; float d=dot(p-vec2(S.x*.5,c),N), R2=R*(1.+K*(a.x-.5)), A=atan(2.*h/L); vec3 q=vec3(p,0.); n=vec3(0.,0.,1.);
  if(d>0.){ float t=d/R2, r=max(R2-.6*t,4.), g=A+t;
    q=vec3(p-N*d+N*(r*sin(g)-R2*sin(A)), h+R2*cos(A)-r*cos(g)); n=vec3(-N*sin(g),cos(g)); }
  else if(d>-L){ float u=(d+L)/L, g=atan(2.*h*u/L); q.z=h*u*u; n=vec3(-N*sin(g),cos(g)); }
  uv=a; dd=d; vec2 H=S*.5+P; float w=1.-q.z/880.; vec2 e=(q.xy-S*.5)/H;
  gl_Position=vec4(e.x,-e.y,-q.z/300.*w,w);
}`;
const FS = `
precision highp float; uniform sampler2D T; uniform vec3 B; uniform float al,on; varying vec2 uv; varying vec3 n; varying float dd;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
void main(){
  vec4 t=texture2D(T,uv); if(t.a<.02) discard; vec3 m=normalize(n), col;
  if(m.z>0.){
    float l=dd>0.?mix(.5,.86,m.z):1.-.17*on*smoothstep(-64.,0.,dd);
    col=t.rgb*l;
  } else {
    vec3 o=-m; float l=dot(o,normalize(vec3(.10,-.52,.85))), s=pow(max(dot(o,normalize(vec3(.05,-.30,.95))),0.),26.);
    vec3 ink=t.rgb/t.a; col=mix(B,ink,.055)*(.56+.47*l)+s*.07;
    col+=(hash(floor(uv*vec2(420.,410.)))-.5)*.016;
    col+=.10*smoothstep(.9925,.9975,uv.y);
    col*=t.a;
  }
  gl_FragColor=vec4(col,t.a)*al;
}`;
/* Sombra que el rollo deja sobre la hoja de abajo: una marcada junto al papel y otra amplia */
const VS2 = `attribute vec2 a; uniform vec2 S,P; varying vec2 p; void main(){ p=a*S; vec2 e=(p-S*.5)/(S*.5+P); gl_Position=vec4(e.x,-e.y,0.,1.); }`;
const FS2 = `precision highp float; uniform vec2 S,N; uniform float c,R,k; varying vec2 p; void main(){
  vec2 q=abs(p-S*.5)-(S*.5-22.); float e=length(max(q,0.))+min(max(q.x,q.y),0.)-22., d=dot(p-vec2(S.x*.5,c),N);
  float s=.26*exp(-max(d-R*.6,0.)/(R*1.05))+.17*exp(-max(d-R*.6,0.)/(R*3.6));
  gl_FragColor=vec4(0.,0.,0.,s*k*step(0.,d)*(1.-smoothstep(-1.,.5,e))); }`;
let gl = null, X = null, dead = false;
function initGL() {
  if (gl || dead) return !!gl;
  try {
    const g = curlCv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!g) throw 0;
    const build = (v, f, names) => {
      const p = g.createProgram();
      for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) {
        const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h);
        if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h));
        g.attachShader(p, h);
      }
      g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
      return { p, u: Object.fromEntries(names.map(k => [k, g.getUniformLocation(p, k)])) };
    };
    const paper = build(VS, FS, ['S', 'P', 'N', 'c', 'R', 'L', 'h', 'K', 'B', 'al', 'on']), shade = build(VS2, FS2, ['S', 'P', 'N', 'c', 'R', 'k']);
    const nx = 16, ny = 260, v = [], ix = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(i / nx, j / ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const [k, x] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, x);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthFunc(g.LEQUAL);
    gl = g; X = { paper, shade, n: ix.length };
  } catch { noGL(); }
  return !!gl;
}
/* Sin WebGL se usa un canvas normal con una versión más simple del rollo */
function noGL() { dead = true; gl = null; const n = curlCv.cloneNode(); curlCv.replaceWith(n); curlCv = n; }
curlCv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; if (flip) endFlip(flip.goal === 1); });
curlCv.addEventListener('webglcontextrestored', () => { gl = null; });

const texCv = document.createElement('canvas');
/* q: 0 hoja plana, 1 hoja fuera. Devuelve la posición del doblez */
function pose(q, tilt) {
  const R = 21 + 7 * smooth(0, .7, q), c = G.H - q * (G.H + R * 1.15);
  const ph = tilt * Math.sin(Math.PI * clamp(q * 1.04)), L = Math.min(100, Math.max(c - 8, 1));
  return { R, c, L, h: 25 * L / 100 * smooth(0, .16, q), nx: Math.sin(ph), ny: Math.cos(ph), ph, al: 1 - smooth(.91, 1, q), K: tilt * 2.6 };
}
function drawCurl(q, tilt) {
  const { W, H, pad: P, dpr } = G, z = pose(q, tilt);
  const w = Math.round((W + 2 * P) * dpr), h = Math.round((H + 2 * P) * dpr);
  if (curlCv.width !== w || curlCv.height !== h) { curlCv.width = w; curlCv.height = h; }
  if (!gl) { curl2D(q, z); return z; }
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const set = ({ p, u }) => { gl.useProgram(p); gl.uniform2f(u.S, W, H); gl.uniform2f(u.P, P, P); gl.uniform2f(u.N, z.nx, z.ny); gl.uniform1f(u.c, z.c); gl.uniform1f(u.R, z.R); return u; };
  let u = set(X.shade); gl.disable(gl.DEPTH_TEST);
  gl.uniform1f(u.k, smooth(0, .07, q) * (1 - smooth(.86, 1, q))); gl.drawElements(gl.TRIANGLES, X.n, gl.UNSIGNED_SHORT, 0);
  u = set(X.paper); gl.enable(gl.DEPTH_TEST);
  gl.uniform1f(u.L, z.L); gl.uniform1f(u.h, z.h); gl.uniform1f(u.K, z.K); gl.uniform3fv(u.B, flip.back); gl.uniform1f(u.al, z.al); gl.uniform1f(u.on, smooth(0, .09, q));
  gl.drawElements(gl.TRIANGLES, X.n, gl.UNSIGNED_SHORT, 0);
  return z;
}
function curl2D(q, z) {
  const { W, H, pad: P, dpr } = G, c = curlCv.getContext('2d'), line = x => z.c - (x - W / 2) * Math.tan(z.ph);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, curlCv.width, curlCv.height); c.scale(dpr, dpr); c.translate(P, P); c.globalAlpha = z.al;
  c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, line(W)); c.lineTo(0, line(0)); c.clip(); c.drawImage(texCv, 0, 0, W, H); c.restore();
  if (q < .002) return;
  const r = z.R * smooth(0, .1, q);
  c.save(); rr(c, 0, 0, W, H, 22); c.clip(); c.translate(W / 2, z.c); c.rotate(-z.ph);
  let g = c.createLinearGradient(0, r * .5, 0, r * 4); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(-W, 0, 2 * W, r * 4); c.restore();
  c.save(); c.translate(W / 2, z.c); c.rotate(-z.ph); const b = C['paper-back'];
  rr(c, -W / 2 - 9 * smooth(0, .2, q), -r, W + 18 * smooth(0, .2, q), 2 * r, 5); c.fillStyle = b; c.fill();
  g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, 'rgba(0,0,0,.05)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); c.fillStyle = g; c.fill(); c.restore();
}

/* ---------- Pasar la hoja ---------- */
let flip = null, raf = 0;
const shift = (v, n) => { const t = v.y * 12 + v.m + n; return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 }; };
const cmp = (a, b) => (a.y * 12 + a.m) - (b.y * 12 + b.m);
/* dir 1: se levanta la hoja actual. dir -1: baja la hoja anterior. */
function beginFlip(target) {
  rush();
  const dir = Math.sign(cmp(target, view)); if (!dir) return false;
  initGL(); fx.clear();
  const next = makePage(target), here = cur || makePage(view), moving = dir > 0 ? here : next;
  compose(texCv, moving);
  if (gl) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCv);
  flip = { dir, target, under: dir > 0 ? next : here, p: 0, v: 0, goal: null, tilt: .085, back: rgb(C['paper-back']) };
  step(); curlCv.style.visibility = 'visible';
  return true;
}
/* Los stickers de la hoja de abajo saltan apenas el rollo los destapa */
function step() {
  const z = drawCurl(flip.dir > 0 ? flip.p : 1 - flip.p, flip.tilt);
  compose(pageCv, flip.under, calm.matches ? null : it => {
    const d = (it.cx - G.W / 2) * z.nx + (it.cy - z.c) * z.ny, t = clamp((d - z.R * .35) / 92);
    return t >= 1 ? null : { s: .2 + .8 * backOut(t, 2.6), a: clamp(t * 5), r: (1 - t) * -.5 };
  });
}
function settle(goal, v = 0, then) {
  if (!flip) return;
  flip.goal = goal; flip.v = v;
  if (goal === 1) onTurn(flip.target);
  let last = performance.now(); cancelAnimationFrame(raf);
  const tick = t => {
    if (!flip) return;
    let left = clamp((t - last) / 1000, 0, .12); last = t;
    for (const w = then ? 9 : 6.8; left > 0; left -= .008) {
      const dt = Math.min(.008, left);
      flip.v += (-w * w * (flip.p - goal) - 2 * w * flip.v) * dt;
      flip.p = clamp(flip.p + flip.v * dt);
    }
    if (Math.abs(flip.p - goal) < .003) return then ? then() : endFlip(goal === 1);
    step(); raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
function endFlip(done) {
  cancelAnimationFrame(raf);
  const f = flip; flip = null;
  if (done) { if (f.goal !== 1) onTurn(f.target); view = f.target; }
  drawPage(); hits(); curlCv.style.visibility = 'hidden';
}
function rush() { if (flip) endFlip(flip.goal === 1); }   // termina el giro en curso para no perder toques seguidos
function go(target) { rush(); if (beginFlip(target)) settle(1); }
const move = n => { rush(); go(shift(view, n)); };
/* La primera vez la hoja se asoma sola para mostrar que se puede levantar */
function peek() {
  if (calm.matches || flip || drag || !beginFlip(shift(view, 1))) return;
  flip.tilt = .16; settle(.2, 0, () => settle(0));
}

/* ---------- Gestos ---------- */
let drag = null, swallow = false, held = null;
const letGo = () => { if (held) { if (fx.has(held)) play(held, 'free'); held = null; } };
cal.addEventListener('pointerdown', e => {
  if (e.button || drag) return;
  if (flip && flip.goal !== 1) rush();
  swallow = false; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, t: e.timeStamp, vel: 0 };
  const b = cal.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  const it = !flip && cur.items.find(i => Math.abs(i.cx - x) < 24 && Math.abs(i.cy - y) < 24);
  if (it) { held = it.k; play(held, 'press'); }
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < 9) return;
    letGo();
    drag.axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
    const f = drag.axis === 'y' ? dy : dx;
    drag.dir = f < 0 ? 1 : -1; drag.on = swallow = true; drag.base = f;
    rush(); drag.ok = beginFlip(shift(view, drag.dir));
    try { cal.setPointerCapture(drag.id); } catch {}
  }
  if (!drag.ok || !flip) return;
  // el lado del dedo sube primero
  const side = drag.axis === 'x' ? .17 : ((e.clientX - cal.getBoundingClientRect().left) / G.W - .5) * .34;
  flip.tilt = drag.tilt = drag.tilt === undefined ? side : drag.tilt + (side - drag.tilt) * .25;
  const f = ((drag.axis === 'y' ? dy : dx) - drag.base) * -drag.dir, p = clamp(f / (G.H * (drag.axis === 'y' ? .95 : .8)));
  const dt = Math.max(1, e.timeStamp - drag.t) / 1000;
  drag.vel = drag.vel * .6 + ((p - flip.p) / dt) * .4; drag.t = e.timeStamp;
  flip.p = p; if (!drag.raf) drag.raf = requestAnimationFrame(() => { if (drag) drag.raf = 0; if (flip && flip.goal === null) step(); });
});
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; letGo();
  if (d.on && d.ok && flip) {
    const v = e.timeStamp - d.t > 90 ? 0 : d.vel;
    settle(e.type === 'pointercancel' ? 0 : flip.p + v * .18 > .3 ? 1 : 0, clamp(v, -4, 5));
  }
  if (d.on) setTimeout(() => { swallow = false; }, 60);
}
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
cal.addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); swallow = false; } }, true);
