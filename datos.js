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
const blank = () => ({ subs: [], paid: {}, main: 'PEN', rate: null, sort: 'fecha', demo: false });
let mem = null;            // respaldo en memoria si el navegador bloquea el guardado
let state = load();
let today = nowKey();
let view = (() => { const [y, m] = parts(today); return { y, m }; })();

function cleanSub(s) {
  if (!s || typeof s.name !== 'string' || !s.name.trim()) return null;
  const amount = Number(s.amount);
  if (!(amount > 0) || !/^\d{4}-\d\d-\d\d$/.test(s.date) || !FREQ[s.freq]) return null;
  return {
    id: String(s.id || uid()), name: s.name.trim().slice(0, 40), amount: Math.round(amount * 100) / 100,
    cur: s.cur === 'USD' ? 'USD' : 'PEN', date: s.date, freq: s.freq,
    color: COLORS.includes(s.color) ? s.color : COLORS[0],
    img: typeof s.img === 'string' && /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(s.img) ? s.img : null,
    end: /^\d{4}-\d\d-\d\d$/.test(s.end || '') ? s.end : null
  };
}
function cleanState(o) {
  const b = blank();
  if (!o || !Array.isArray(o.subs)) return null;
  b.subs = o.subs.map(cleanSub).filter(Boolean);
  for (const [k, v] of Object.entries(o.paid || {})) if (typeof v === 'boolean') b.paid[k] = v;
  b.main = o.main === 'USD' ? 'USD' : 'PEN';
  b.rate = Number(o.rate) > 0 ? Number(o.rate) : null;
  b.sort = o.sort === 'monto' ? 'monto' : 'fecha';
  b.demo = o.demo === true;
  return b;
}
function load() {
  try { return cleanState(JSON.parse(localStorage.getItem(STORE))) || blank(); } catch { return mem || blank(); }
}
function save() {
  mem = state;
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
function charges(y, m) {
  const out = [];
  for (const s of state.subs) for (const d of daysIn(s, y, m)) { const k = key(y, m, d); out.push({ s, d, k, paid: isPaid(s, k) }); }
  return out.sort((a, b) => a.d - b.d || a.s.name.localeCompare(b.s.name, 'es'));
}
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
