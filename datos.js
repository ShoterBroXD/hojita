'use strict';
/* ---------- Fechas ---------- */
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const pad = n => String(n).padStart(2, '0');
const key = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parts = k => { const [y, m, d] = k.split('-').map(Number); return [y, m - 1, d]; };
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const serial = k => { const [y, m, d] = parts(k); return Math.round(Date.UTC(y, m, d) / 864e5); };
const nowKey = () => { const t = new Date(); return key(t.getFullYear(), t.getMonth(), t.getDate()); };
const cap = s => s[0].toUpperCase() + s.slice(1);
const longDate = k => { const [y, m, d] = parts(k); return `${DIA[new Date(y, m, d).getDay()]} ${d} de ${MES[m]}`; };
function niceDate(k) {
  const diff = serial(k) - serial(today);
  const [, m, d] = parts(k);
  const near = { '-1': 'Ayer', 0: 'Hoy', 1: 'Mañana' }[diff];
  return near ? `${near}, ${d} de ${MES[m]}` : cap(longDate(k));
}

/* ---------- Datos ---------- */
const STORE = 'hojita.v1';
const FREQ = { semanal: 'Cada semana', mensual: 'Cada mes', trimestral: 'Cada 3 meses', semestral: 'Cada 6 meses', anual: 'Cada año' };
const STEP = { mensual: 1, trimestral: 3, semestral: 6, anual: 12 };
const COLORS = ['#1c1e24', '#d8322a', '#e8701a', '#d99a00', '#2f9e4f', '#0f8f8a', '#2a6fe0', '#4f4bd0', '#8a3fc4', '#cf3f86', '#8b5a3c', '#66707f'];
const SIGN = { PEN: 'S/', USD: 'US$' };
const CATS = { musica: 'Música', video: 'Video', ia: 'Inteligencia artificial', nube: 'Nube', trabajo: 'Trabajo', estudio: 'Estudio', juegos: 'Juegos', salud: 'Salud', compras: 'Compras', otros: 'Otros' };
const GUESS = [
  ['musica', /spotify|apple music|youtube music|deezer|tidal|soundcloud|m[uú]sica/i],
  ['video', /netflix|disney|\bmax\b|hbo|prime video|crunchyroll|youtube|twitch|paramount|movistar tv|\bvix\b|apple tv|series/i],
  ['ia', /claude|chatgpt|openai|gemini|copilot|midjourney|perplexity|cursor/i],
  ['nube', /icloud|google one|dropbox|onedrive|\bmega\b|nube|archivos/i],
  ['trabajo', /notion|figma|adobe|canva|office|microsoft 365|github|slack|zoom|dise[nñ]o|notas/i],
  ['estudio', /duolingo|coursera|platzi|udemy|crehana|domestika/i],
  ['juegos', /xbox|playstation|ps plus|nintendo|steam|game pass|discord|ea play/i],
  ['salud', /\bgym\b|gimnasio|smart ?fit|bodytech|strava|headspace|\bcalm\b/i],
  ['compras', /amazon|rappi|pedidosya|mercado|uber/i]
];
const guessCat = n => (GUESS.find(([, r]) => r.test(n)) || ['otros'])[0];
/* ask: cada cuántos meses se pregunta si una suscripción se sigue usando (0 = nunca)
   warn: días de anticipación de los avisos. got: partes que ya devolvieron, por cobro y persona */
const blank = () => ({ subs: [], paid: {}, got: {}, main: 'PEN', rate: null, sort: 'fecha', ask: 3, warn: 1, demo: false });
const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const cents = n => Math.round(Number(n) * 100) / 100;
/* Revisa cada dato antes de usarlo. También completa lo que falta en registros de versiones anteriores. */
function cleanSub(s) {
  if (!s || typeof s.name !== 'string' || !s.name.trim() || !isDate(s.date) || !FREQ[s.freq]) return null;
  let prices = (Array.isArray(s.prices) ? s.prices : []).filter(p => p && isDate(p.from) && p.amount > 0).map(p => ({ from: p.from, amount: cents(p.amount) }));
  if (!prices.length) { if (!(Number(s.amount) > 0)) return null; prices = [{ from: s.date, amount: cents(s.amount) }]; }
  prices.sort((a, b) => a.from < b.from ? -1 : 1);
  const now = nowKey(), t = s.trial, sp = s.split;
  const people = sp && Array.isArray(sp.people) ? sp.people.filter(p => p && typeof p.name === 'string' && p.name.trim()).slice(0, 12)
    .map(p => ({ name: p.name.trim().slice(0, 24), amount: p.amount != null && Number(p.amount) >= 0 ? cents(p.amount) : null })) : [];
  const o = {
    id: String(s.id || uid()), name: s.name.trim().slice(0, 40), amount: 0, prices,
    cur: s.cur === 'USD' ? 'USD' : 'PEN', date: s.date, freq: s.freq,
    color: COLORS.includes(s.color) ? s.color : COLORS[0],
    img: typeof s.img === 'string' && /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(s.img) ? s.img : null,
    end: isDate(s.end) ? s.end : null,
    trial: t && isDate(t.until) && Number(t.amount) >= 0 ? { until: t.until, amount: cents(t.amount) } : null,
    pay: typeof s.pay === 'string' ? s.pay.trim().slice(0, 24) : '',
    cat: Object.hasOwn(CATS, s.cat) ? s.cat : guessCat(s.name),
    split: people.length ? { since: isDate(sp.since) ? sp.since : now, people } : null,
    asked: isDate(s.asked) ? s.asked : now
  };
  o.amount = priceAt(o, now);
  return o;
}
function cleanState(o) {
  const b = blank();
  if (!o || !Array.isArray(o.subs)) return null;
  b.subs = o.subs.map(cleanSub).filter(Boolean);
  for (const f of ['paid', 'got']) for (const [k, v] of Object.entries(o[f] || {})) if (typeof v === 'boolean') b[f][k] = v;
  b.main = o.main === 'USD' ? 'USD' : 'PEN';
  b.rate = Number(o.rate) > 0 ? Number(o.rate) : null;
  b.sort = o.sort === 'monto' ? 'monto' : 'fecha';
  if ([0, 1, 3, 6].includes(o.ask)) b.ask = o.ask;
  if ([0, 1, 2, 3].includes(o.warn)) b.warn = o.warn;
  b.demo = o.demo === true;
  return b;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(STORE); } catch { return blank(); }
  if (!raw) return blank();
  try {
    const old = JSON.parse(raw), o = cleanState(old);
    if (o && o.subs.length === old.subs.length) return o;
    keep(raw); return o || blank();
  } catch { keep(raw); return blank(); }
}
/* Si algo guardado no se pudo leer completo, se conserva una copia intacta antes de escribir encima */
function keep(raw) { try { localStorage.setItem(STORE + '.rescate', raw); } catch {} }
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); return true; }
  catch { toast('No se pudo guardar en este navegador'); return false; }
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* Días del mes en que cobra una suscripción */
function daysIn(s, y, m) {
  const [ay, am, ad] = parts(s.date), out = [];
  if (s.freq === 'semanal') {
    const a = serial(s.date), first = serial(key(y, m, 1));
    for (let d = 1; d <= dim(y, m); d++) { const x = first + d - 1 - a; if (x >= 0 && x % 7 === 0) out.push(d); }
  } else {
    const gap = (y * 12 + m) - (ay * 12 + am);
    if (gap >= 0 && gap % STEP[s.freq] === 0) out.push(Math.min(ad, dim(y, m)));
  }
  return out.filter(d => !s.end || key(y, m, d) <= s.end);
}
function isPaid(s, k) { const v = state.paid[s.id + '|' + k]; return v === undefined ? k < today : v; }
/* Precio normal vigente en una fecha. Los cambios de precio no alteran los meses anteriores. */
function priceAt(s, k) { let a = s.prices[0].amount; for (const p of s.prices) if (p.from <= k) a = p.amount; return a; }
const inPromo = (s, k) => !!s.trial && k < s.trial.until;
/* Reparte un cobro: montos fijos primero y el resto en partes iguales, contándote a ti */
function shares(s, k, amt) {
  if (!s.split || k < s.split.since || !(amt > 0)) return { mine: amt, others: [] };
  let left = Math.round(amt * 100); const open = s.split.people.filter(p => p.amount === null).length;
  const fix = s.split.people.map(p => { if (p.amount === null) return null; const c = Math.min(left, Math.round(p.amount * 100)); left -= c; return c; });
  const each = Math.floor(left / (open + 1));
  const others = s.split.people.map((p, i) => ({ name: p.name, amt: (fix[i] ?? each) / 100 }));
  return { mine: (left - each * open) / 100, others };
}
function charge(s, k) {
  const full = priceAt(s, k), promo = inPromo(s, k), amt = promo ? s.trial.amount : full;
  return { s, d: parts(k)[2], k, paid: isPaid(s, k), amt, full, promo, end: !!s.trial && s.trial.until === k, ...shares(s, k, amt) };
}
const order = (a, b) => a.d - b.d || a.s.name.localeCompare(b.s.name, 'es');
function charges(y, m) {
  const out = [];
  for (const s of state.subs) for (const d of daysIn(s, y, m)) out.push(charge(s, key(y, m, d)));
  return out.sort(order);
}
/* Cobros del mes más los días en que termina una prueba o promo */
function events(y, m) {
  const out = charges(y, m), a = key(y, m, 1), b = key(y, m, dim(y, m));
  for (const s of state.subs) {
    const u = s.trial && s.trial.until;
    if (!u || u < a || u > b || (s.end && u > s.end) || out.some(x => x.s === s && x.k === u)) continue;
    out.push({ ...charge(s, u), only: true, paid: false, amt: 0, mine: 0, others: [] });
  }
  return out.sort(order);
}
/* Partes de cobros ya hechos que todavía no te devuelven */
const gotKey = (s, k, name) => `${s.id}|${k}|${name}`;
function debts() {
  const out = [], [ty, tm] = parts(today);
  for (const s of state.subs) {
    if (!s.split) continue;
    let [y, m] = parts(s.split.since > s.date ? s.split.since : s.date);
    for (; y * 12 + m <= ty * 12 + tm; m === 11 ? (y++, m = 0) : m++) for (const d of daysIn(s, y, m)) {
      const x = charge(s, key(y, m, d)); if (!x.paid) continue;
      for (const o of x.others) if (o.amt > 0 && !state.got[gotKey(s, x.k, o.name)]) out.push({ s, k: x.k, name: o.name, amount: o.amt, cur: s.cur });
    }
  }
  return out;
}
const isActive = s => !s.end || s.end > today;
const perMonth = s => s.freq === 'semanal' ? 365.25 / 84 : 1 / STEP[s.freq];
/* Lo que te cuesta de verdad al mes, sin las partes de los demás */
const monthly = s => { const p = priceAt(s, today); return shares(s, s.split ? s.split.since : today, p).mine * perMonth(s); };
function nextCharge(s) {
  let [y, m] = parts(today);
  for (let i = 0; i < 1300; i++) {
    for (const d of daysIn(s, y, m)) { const k = key(y, m, d); if (k >= today && !isPaid(s, k)) return k; }
    if (s.end && key(y, m, 1) > s.end) return null;
    if (++m > 11) { m = 0; y++; }
  }
  return null;
}

/* ---------- Dinero ---------- */
const money = (n, cur) => `${SIGN[cur]} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/* Suma por moneda. Con tipo de cambio, todo pasa a la moneda principal. */
function sum(items) {
  const cents = { PEN: 0, USD: 0 };
  for (const { amount, cur } of items) cents[cur] += amount * 100;
  if (state.rate) {
    const o = state.main === 'PEN' ? 'USD' : 'PEN';
    cents[state.main] += state.main === 'PEN' ? cents.USD * state.rate : cents.PEN / state.rate;
    cents[o] = 0;
  }
  let a = state.main, b = a === 'PEN' ? 'USD' : 'PEN';
  if (Math.round(cents[a]) === 0 && Math.round(cents[b]) > 0) [a, b] = [b, a];
  return { a: { cur: a, n: Math.round(cents[a]) / 100 }, b: { cur: b, n: Math.round(cents[b]) / 100 } };
}
const sumText = t => money(t.a.n, t.a.cur) + (t.b.n ? ` + ${money(t.b.n, t.b.cur)}` : '');
function parseAmount(v) {
  v = v.replace(/[^\d.,]/g, '');
  const c = v.lastIndexOf(','), p = v.lastIndexOf('.');
  if (c > -1 && p > -1) v = c > p ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '');
  else if (c > -1) v = /,\d{3}$/.test(v) ? v.replace(/,/g, '') : v.replace(',', '.');
  return Math.round(parseFloat(v) * 100) / 100;
}

/* ---------- Ayudas de interfaz ---------- */
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(x => x != null && x !== false));
  return n;
}
function svg(path) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', path); s.append(p); return s;
}
const initials = name => {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  return (w.length > 1 ? [...w[0]][0] + [...w[1]][0] : [...w[0]][0]).toUpperCase();
};
function icon(s) {
  const n = el('span', { class: 'ico', 'aria-hidden': 'true' });
  if (s.img) n.style.backgroundImage = `url("${s.img}")`;
  else { n.style.background = s.color; n.textContent = initials(s.name || ''); }
  return n;
}
let toastT;
function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove('on'), 2400); }
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Estado inicial ---------- */
let today = nowKey();
let state = load();
let view = (() => { const [y, m] = parts(today); return { y, m }; })();
