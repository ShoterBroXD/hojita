'use strict';
/* ---------- Pantalla principal ---------- */
/* Total con dígitos que giran: cada cifra es una columna del 0 al 9 */
let shownCur = null;
function setAmount(cur, n, anim) {
  const box = $('amount'), txt = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (shownCur !== cur || !box.firstChild) {
    box.replaceChildren(el('span', { class: 'cur', 'aria-hidden': 'true' }, SIGN[cur]), el('span', { class: 'odo', 'aria-hidden': 'true' }), el('span', { class: 'sr' }));
    shownCur = cur;
  }
  const [, odo, sr] = box.children, old = [...odo.children].reverse(), live = anim && !calm.matches;
  sr.textContent = money(n, cur);
  const out = [...txt].reverse().map((ch, i) => {
    const digit = /\d/.test(ch), was = old[i];
    let q = was && was.dataset.t === (digit ? 'd' : ch) ? was : null;
    if (!q) {
      q = el('span', { class: digit ? 'dg' : 'pt', 'data-t': digit ? 'd' : ch }, digit ? el('span', { class: 'col' }, ...Array.from({ length: 10 }, (_, k) => el('i', {}, String(k)))) : ch);
      if (live) q.classList.add('new');
    }
    return q;
  });
  const same = out.length === old.length && out.every((q, i) => q === old[i]);
  if (!same) odo.replaceChildren(...[...out].reverse());
  if (live) odo.offsetWidth;
  [...txt].reverse().forEach((ch, i) => {
    const col = out[i].firstElementChild; if (!col) return;
    col.style.transition = live ? '' : 'none'; col.style.transitionDelay = live ? i * 28 + 'ms' : '';
    col.style.transform = `translateY(${-ch * 10}%)`;
  });
}
function totals(v, anim) {
  const list = charges(v.y, v.m), c = cmp(v, parts2(today)), un = list.filter(x => !x.paid);
  const use = c < 0 && !un.length ? list : un, t = sum(use.map(x => x.s));
  $('amountLabel').textContent = !state.subs.length ? 'Sin suscripciones todavía'
    : c < 0 && !un.length ? `Pagado en ${MES[v.m]}` : c === 0 ? 'Falta pagar este mes' : c < 0 ? `Quedó pendiente en ${MES[v.m]}` : `Por pagar en ${MES[v.m]}`;
  // la línea se reserva si usas dos monedas, así el calendario no salta entre meses
  $('amount2').hidden = !!state.rate || new Set(state.subs.map(s => s.cur)).size < 2;
  $('amount2').textContent = t.b.n ? '+ ' + money(t.b.n, t.b.cur) : '\u00a0';
  $('btnToday').hidden = c === 0;
  setAmount(t.a.cur, t.a.n, anim);
}
const parts2 = k => { const [y, m] = parts(k); return { y, m }; };

function hits() {
  const box = $('hits'), by = {};
  for (const x of charges(view.y, view.m)) (by[x.d] ||= []).push(x);
  const at = (n, x, y, w, h) => { Object.assign(n.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); return n; };
  box.replaceChildren(
    at(el('button', { 'aria-label': 'Mes anterior', onclick: () => move(-1) }), G.W - 92, 20, 44, 44),
    at(el('button', { 'aria-label': 'Mes siguiente', onclick: () => move(1) }), G.W - 48, 20, 44, 44),
    ...cells(view.y, view.m).filter(q => q.inM).map(q => {
      const k = key(q.y, q.m, q.d), ch = by[q.d];
      const lab = cap(longDate(k)) + (ch ? ': ' + ch.map(x => `${x.s.name} ${money(x.s.amount, x.s.cur)}${x.paid ? ', pagado' : ''}`).join('; ') : ', agregar cobro');
      return at(el('button', { 'aria-label': lab, onclick: () => !ch ? form(null, k) : ch.length === 1 ? detail(ch[0].s, k, spot(k)) : daySheet(k) }), q.x, q.yy, q.w, q.h);
    }));
}
/* Lugar del sticker en la pantalla, para que el ícono salga volando desde ahí */
function spot(k) {
  const it = cur.items.find(i => i.k === k), b = cal.getBoundingClientRect();
  return it && { left: b.left + it.cx - 1 - it.size / 2, top: b.top + it.cy - 1 - it.size / 2, width: it.size, rot: it.rot };
}
function row(x, i) {
  return el('button', { class: 'row' + (x.paid ? ' paid' : ''), 'data-f': x.s.id + '|' + (x.n || 0), onclick: e => detail(x.s, x.k, e.currentTarget.querySelector('.ico').getBoundingClientRect()) }, icon(x.s),
    el('span', { class: 'txt' }, el('b', {}, x.s.name), el('small', {}, x.paid ? `Pagado, ${parts(x.k)[2]} de ${MES[parts(x.k)[1]]}` : niceDate(x.k))),
    el('span', { class: 'amt' }, money(x.s.amount, x.s.cur)));
}
/* Cada fila se desliza desde donde estaba; las nuevas entran en cadena */
function slide(box, fn) {
  const at = new Map([...box.querySelectorAll('[data-f]')].map(n => [n.dataset.f, n.getBoundingClientRect().top]));
  fn();
  if (calm.matches || !at.size) return;
  let i = 0;
  for (const n of box.querySelectorAll('[data-f]')) {
    const o = { duration: 460, easing: 'cubic-bezier(.22,1.12,.36,1)', delay: Math.min(i++, 8) * 18, fill: 'backwards' }, a = at.get(n.dataset.f);
    if (a === undefined) n.animate([{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }], o);
    else { const d = a - n.getBoundingClientRect().top; if (Math.abs(d) > 1) n.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], o); }
  }
}
function renderList(v = view) { slide($('list'), () => fillList(v)); }
function fillList(v) {
  const box = $('list'), ch = charges(v.y, v.m), out = [], seen = {};
  for (const x of ch) x.n = seen[x.s.id] = (seen[x.s.id] ?? -1) + 1;
  if (state.demo) out.push(el('div', { class: 'demo' }, 'Datos de ejemplo', el('button', { onclick: () => { state = { ...blank(), main: state.main }; save(); render(true); } }, 'Empezar con los míos')));
  if (!state.subs.length) {
    out.push(el('div', { class: 'empty' }, el('h2', { style: 'color:var(--ink);margin-bottom:6px' }, 'Agrega tu primera suscripción'),
      el('p', {}, 'Toca el día en que te cobran o el botón +. Quedará pegada en el calendario.'),
      el('button', { class: 'btn main wide', onclick: () => form() }, 'Agregar suscripción'),
      el('button', { class: 'btn wide', style: 'margin-top:8px', onclick: demo }, 'Ver con datos de ejemplo')));
    return box.replaceChildren(...out);
  }
  const by = state.sort === 'monto' ? (a, b) => val(b.s) - val(a.s) || a.d - b.d : () => 0;
  const un = ch.filter(x => !x.paid).sort(by), pd = ch.filter(x => x.paid).sort(by);
  const sel = el('select', { 'aria-label': 'Ordenar', onchange: e => { state.sort = e.target.value; save(); renderList(); } },
    el('option', { value: 'fecha' }, 'Por fecha'), el('option', { value: 'monto' }, 'Por monto'));
  sel.value = state.sort;
  out.push(el('div', { class: 'list-head' }, el('h2', {}, un.length ? 'Próximos cobros' : ch.length ? 'Todo pagado' : 'Cobros'), ch.length > 1 && el('span', { class: 'sort' }, sel, svg('M5 9l7 7 7-7'))));
  if (!ch.length) out.push(el('div', { class: 'empty' }, el('p', {}, `No tienes cobros en ${MES[v.m]}.`)));
  out.push(...un.map(row));
  if (pd.length) { if (un.length) out.push(el('h3', { class: 'sub-h' }, 'Pagados')); out.push(...pd.map(row)); }
  box.replaceChildren(...out);
}
/* Para ordenar por monto entre monedas hace falta el tipo de cambio; sin él se compara el número */
const val = s => state.rate && s.cur === 'USD' ? s.amount * state.rate : s.amount;
function render(anim) { rush(); drawPage(); hits(); totals(view, anim); renderList(); }
function onTurn(v) { totals(v, true); renderList(v); }
/* Muestra una sola vez que la hoja se puede levantar */
function hint(ms) {
  try { if (localStorage.getItem('hojita.hint')) return; localStorage.setItem('hojita.hint', '1'); } catch {}
  setTimeout(() => { if (!sheet.open && state.subs.length) peek(); }, ms);
}

function demo() {
  const [y, m] = parts(today), p = shift({ y, m }, -2);
  const mk = (name, amount, d, color, cur = 'PEN', freq = 'mensual') => ({ id: uid(), name, amount, cur, date: key(p.y, p.m, d), freq, color, img: null, end: null });
  state = { ...blank(), demo: true, subs: [mk('Notas', 18.9, 2, COLORS[0]), mk('Nube', 9.9, 6, COLORS[3]), mk('Música', 22.9, 18, COLORS[4]), mk('Diseño', 16, 21, COLORS[8], 'USD'), mk('Archivos', 39.9, 24, COLORS[6]), mk('Series', 44.9, 28, COLORS[1])] };
  save(); render(true); popAll(80); scrollTo({ top: 0, behavior: 'smooth' }); hint(1500);
}

/* ---------- Paneles ---------- */
const sheet = $('sheet');
let leaving = null;
function open(title, ...body) {
  if (leaving) { leaving.onfinish = null; leaving.cancel(); leaving = null; sheet.classList.remove('out'); }
  $('sheetBody').replaceChildren(el('div', { class: 'sh' }, el('h2', { id: 'sheetTitle' }, title),
    el('button', { class: 'round', 'aria-label': 'Cerrar', autofocus: true, onclick: () => shut() }, svg('M6 6l12 12M18 6L6 18'))), ...body);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function shut(from = 0) {
  if (!sheet.open || leaving) return;
  if (calm.matches) return sheet.close();
  sheet.classList.add('out');
  leaving = sheet.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(102%)' }], { duration: 270, easing: 'cubic-bezier(.4,0,.8,.5)', fill: 'forwards' });
  leaving.onfinish = () => { sheet.close(); sheet.style.transform = ''; sheet.classList.remove('out'); leaving.cancel(); leaving = null; };
}
sheet.addEventListener('cancel', e => { e.preventDefault(); shut(); });
sheet.addEventListener('click', e => { if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) shut(); });
/* El panel se cierra arrastrándolo hacia abajo desde su encabezado */
let pull = null;
sheet.addEventListener('pointerdown', e => { if (!e.button && e.target.closest('.grab,.sh') && !e.target.closest('button')) pull = { y: e.clientY, d: 0, t: e.timeStamp, v: 0 }; });
addEventListener('pointermove', e => {
  if (!pull) return;
  const d = e.clientY - pull.y; pull.v = (d - pull.d) / Math.max(1, e.timeStamp - pull.t); pull.t = e.timeStamp; pull.d = d;
  sheet.style.animation = 'none'; sheet.style.transform = `translateY(${d > 0 ? d : d * .12}px)`;
});
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => {
  if (!pull) return;
  const { d, v } = pull; pull = null;
  if (d > 110 || (d > 20 && v > .5)) return shut(d);
  sheet.style.transform = '';
  if (d && !calm.matches) sheet.animate([{ transform: `translateY(${d > 0 ? d : d * .12}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,1.2,.3,1)' });
});
sheet.addEventListener('close', () => { sheet.style.animation = ''; });
/* El ícono viaja desde el calendario o la lista hasta el panel */
function fly(from, s) {
  const to = sheet.querySelector('.det .ico');
  if (!from || !to || calm.matches || !to.showPopover) return;
  const w = to.offsetWidth, left = to.getBoundingClientRect().left, top = innerHeight - sheet.offsetHeight + to.offsetTop;
  const f = icon(s); f.classList.add('fly'); f.setAttribute('popover', 'manual'); document.body.append(f);
  Object.assign(f.style, { left: left + 'px', top: top + 'px' });
  try { f.showPopover(); } catch { return f.remove(); }
  to.style.visibility = 'hidden';
  const k = from.width / w, dx = from.left + from.width / 2 - left - w / 2, dy = from.top + from.width / 2 - top - w / 2;
  const a = f.animate([{ transform: `translate(${dx}px,${dy}px) rotate(${from.rot || 0}rad) scale(${k})` }, { transform: `translate(${dx * .32}px,${dy * .3 - 26}px) rotate(-.1rad) scale(${k + (1.1 - k) * .75})`, offset: .55 }, { transform: 'none' }], { duration: 470, easing: 'cubic-bezier(.3,.7,.25,1)' });
  a.onfinish = a.oncancel = () => { f.remove(); to.style.visibility = ''; };
}
/* Botón que pide un segundo toque antes de algo que no se puede deshacer */
function twice(label, ask, fn) {
  let armed = 0;
  const b = el('button', { class: 'btn bad wide', onclick: () => {
    if (armed) { clearTimeout(armed); return fn(); }
    b.textContent = ask; armed = setTimeout(() => { armed = 0; b.textContent = label; }, 3500);
  } }, label);
  return b;
}
function daySheet(k) {
  const [y, m, d] = parts(k);
  open(cap(longDate(k)), ...charges(y, m).filter(x => x.d === d).map(row),
    el('div', { class: 'acts' }, el('button', { class: 'btn wide', onclick: () => form(null, k) }, 'Agregar otra en este día')));
}
function detail(s, k, from) {
  const paid = isPaid(s, k), nx = nextCharge(s);
  const kv = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
  open(s.name,
    el('div', { class: 'det' }, icon(s), el('div', { class: 'big' }, money(s.amount, s.cur)), el('p', {}, FREQ[s.freq])),
    el('dl', { class: 'kv' }, kv('Este cobro', `${niceDate(k)}${paid ? ', pagado' : ''}`),
      s.end ? kv('De baja desde', cap(longDate(s.end))) : nx && nx !== k ? kv('Próximo pendiente', niceDate(nx)) : null,
      kv('Al año', money(monthly(s) * 12, s.cur))),
    el('div', { class: 'acts' },
      el('button', { class: 'btn main wide', onclick: () => { state.paid[s.id + '|' + k] = !paid; save(); render(true); play(k, 'paid', 210); shut(); toast(paid ? 'Marcado como pendiente' : 'Marcado como pagado'); } }, paid ? 'Marcar como pendiente' : 'Marcar como pagado'),
      el('button', { class: 'btn wide', onclick: () => form(s) }, 'Editar'),
      s.end ? el('button', { class: 'btn wide', onclick: () => { s.end = null; save(); render(true); shut(); toast('Suscripción reactivada'); } }, 'Reactivar')
        : el('button', { class: 'btn wide', onclick: () => { s.end = today; save(); render(true); shut(); toast('De baja. Los cobros anteriores se conservan'); } }, 'Dar de baja'),
      twice('Eliminar con todo su historial', 'Toca otra vez para eliminar', () => {
        state.subs = state.subs.filter(x => x.id !== s.id);
        for (const p of Object.keys(state.paid)) if (p.startsWith(s.id + '|')) delete state.paid[p];
        save(); render(true); shut(); toast('Suscripción eliminada');
      })));
  fly(from, s);
}
const monthly = s => s.freq === 'semanal' ? s.amount * 365.25 / 84 : s.amount / STEP[s.freq];

function form(s, date) {
  const f = s ? { ...s } : { name: '', amount: '', cur: state.main, date: date || today, freq: 'mensual', color: COLORS[state.subs.length % COLORS.length], img: null, end: null };
  const pic = el('div'), sw = el('div', { class: 'sw', role: 'group', 'aria-label': 'Color' }), err = el('p', { class: 'err-t', role: 'alert', hidden: true });
  const drop = el('button', { class: 'linkbtn', type: 'button', onclick: () => { f.img = null; look(); } }, 'Quitar imagen');
  const look = () => {
    pic.replaceChildren(icon(f)); drop.hidden = !f.img;
    sw.replaceChildren(...COLORS.map((c, i) => { const b = el('button', { type: 'button', 'aria-label': 'Color ' + (i + 1), 'aria-pressed': String(c === f.color && !f.img), onclick: () => { f.color = c; f.img = null; look(); } }, el('i')); b.firstChild.style.setProperty('--c', c); return b; }));
  };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
    const x = e.target.files[0]; e.target.value = ''; if (!x) return;
    try { f.img = await shrink(x); look(); bump(); } catch { toast('No se pudo leer esa imagen. Prueba con PNG o JPG'); }
  } });
  const name = el('input', { class: 'in', value: f.name, maxlength: 40, placeholder: 'Ej. Spotify', autocomplete: 'off', enterkeyhint: 'next', oninput: e => { f.name = e.target.value; if (!f.img) pic.replaceChildren(icon(f)); } });
  const found = el('div', { class: 'found', hidden: true });
  let wait = 0, turn = 0;
  const seek = () => {
    clearTimeout(wait); const q = name.value.trim(), n = ++turn;
    if (q.length < 2) { found.hidden = true; return; }
    wait = setTimeout(async () => {
      const apps = await searchApps(q); if (n !== turn) return;
      found.hidden = !apps.length;
      found.replaceChildren(...apps.map((a, i) => {
        const im = el('img', { src: a.icon, alt: '', width: 52, height: 52 });
        const b = el('button', { type: 'button', style: `--i:${i}`, 'aria-label': `Usar el ícono de ${a.name}`, onclick: async () => {
          b.classList.add('busy');
          try { f.img = await shrink(await (await fetch(a.icon)).blob()); name.value = f.name = a.name; look(); bump(); found.hidden = true; }
          catch { toast('No se pudo traer ese ícono'); }
          b.classList.remove('busy');
        } }, im, el('span', {}, a.name));
        return b;
      }));
    }, 380);
  };
  const bump = () => { if (!calm.matches) pic.animate([{ transform: 'scale(.6) rotate(-10deg)' }, { transform: 'scale(1.12) rotate(3deg)', offset: .55 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.8,.3,1)' }); };
  name.addEventListener('input', seek);
  const amt = el('input', { class: 'in', value: f.amount === '' ? '' : f.amount.toFixed(2), inputmode: 'decimal', placeholder: '0.00', autocomplete: 'off' });
  const cur = el('div', { class: 'seg', role: 'group', 'aria-label': 'Moneda' });
  const curs = () => { cur.dataset.i = f.cur === 'PEN' ? 0 : 1; cur.replaceChildren(...['PEN', 'USD'].map(c => el('button', { type: 'button', 'aria-pressed': String(f.cur === c), 'aria-label': c === 'PEN' ? 'Soles' : 'Dólares', onclick: () => { f.cur = c; curs(); } }, SIGN[c]))); };
  const dt = el('input', { class: 'in', type: 'date', value: f.date, required: true });
  const fr = el('select', { class: 'in' }, ...Object.entries(FREQ).map(([k, v]) => el('option', { value: k }, v))); fr.value = f.freq;
  look(); curs();
  const bad = (n, t) => { [name, amt, dt].forEach(x => x.classList.toggle('err', x === n)); err.textContent = t; err.hidden = false; n.focus(); };
  const submit = e => {
    e.preventDefault();
    f.name = name.value.trim(); f.amount = parseAmount(amt.value); f.date = dt.value; f.freq = fr.value;
    if (!f.name) return bad(name, 'Escribe el nombre del servicio.');
    if (!(f.amount > 0)) return bad(amt, 'Escribe cuánto te cobran, por ejemplo 22.90.');
    if (!f.date) return bad(dt, 'Elige la fecha de un cobro.');
    if (state.demo && !s) state = { ...blank(), main: state.main };
    if (s) Object.assign(s, f); else state.subs.push({ id: uid(), ...f });
    const ok = save();
    render(true); shut(); if (ok) toast(s ? 'Cambios guardados' : 'Suscripción agregada');
    if (!s) {
      const t = parts2(f.date); scrollTo({ top: 0, behavior: 'smooth' });
      if (cmp(t, view)) setTimeout(() => go(t), 250); else play(f.date, 'drop', 200);
      hint(2600);
    }
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  };
  open(s ? 'Editar suscripción' : 'Nueva suscripción', el('form', { onsubmit: submit, novalidate: true },
    el('div', { class: 'look' }, pic, sw),
    el('div', { class: 'imgline' }, el('button', { class: 'linkbtn', type: 'button', onclick: () => file.click() }, 'Usar una imagen'), drop, file),
    el('label', { class: 'field' }, el('span', {}, 'Nombre'), name), found,
    el('div', { class: 'two' }, el('label', { class: 'field' }, el('span', {}, 'Monto'), amt), el('div', { class: 'field' }, el('span', {}, 'Moneda'), cur)),
    el('div', { class: 'two' }, el('label', { class: 'field' }, el('span', {}, 'Fecha de cobro'), dt), el('label', { class: 'field' }, el('span', {}, 'Se repite'), fr)),
    el('p', { class: 'label', style: 'margin:-6px 0 18px;font-size:14px' }, 'Puede ser el último cobro o el próximo. Se repite desde esa fecha.'),
    err, el('button', { class: 'btn main wide', type: 'submit' }, s ? 'Guardar cambios' : 'Agregar suscripción')));
}
/* Busca la app en la App Store para usar su ícono. Sin conexión, el formulario sigue igual. */
const appCache = new Map();
async function searchApps(q) {
  const id = q.toLowerCase(); if (appCache.has(id)) return appCache.get(id);
  try {
    const r = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term: q, entity: 'software', country: 'pe', limit: '6' })}`);
    const j = await r.json(), seen = new Set();
    const out = (j.results || []).map(a => ({ name: String(a.trackName || '').split(/\s*[:|]\s*|\s+[-\u2013\u2014]\s+/)[0].trim().slice(0, 40), icon: String(a.artworkUrl512 || a.artworkUrl100 || '') }))
      .filter(a => a.name && /^https:\/\/[\w.-]+\.mzstatic\.com\//.test(a.icon) && !seen.has(a.name) && seen.add(a.name))
      .map(a => ({ ...a, icon: a.icon.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/, '/256x256bb.$2') }));
    appCache.set(id, out); return out;
  } catch { return []; }
}
/* Recorta la imagen al centro y la achica para que ocupe poco */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const n = 160, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), k = Math.min(im.naturalWidth, im.naturalHeight);
    x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.imageSmoothingQuality = 'high';
    x.drawImage(im, (im.naturalWidth - k) / 2, (im.naturalHeight - k) / 2, k, k, 0, 0, n, n);
    return c.toDataURL('image/jpeg', .88);
  } finally { URL.revokeObjectURL(url); }
}

function setTheme(t) {
  THEME = t; try { localStorage.setItem('hojita.theme', t); } catch {}
  const run = () => { applyTheme(); layout(); };
  if (document.startViewTransition && !calm.matches) document.startViewTransition(run); else run();
}
function settings() {
  const looks = [['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']];
  const theme = el('div', { class: 'seg', role: 'group', 'aria-label': 'Apariencia', 'data-n': '3' });
  theme.append(...looks.map(([k, t]) => el('button', { type: 'button', onclick: () => { setTheme(k); mark(); } }, t)));
  const mark = () => looks.forEach(([k], i) => { const on = THEME === k; theme.children[i].setAttribute('aria-pressed', String(on)); if (on) theme.dataset.i = i; });
  mark();
  const act = state.subs.filter(s => !s.end || s.end > today);
  const tot = k => sumText(sum(act.map(s => ({ amount: monthly(s) * k, cur: s.cur }))));
  const kv = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
  const cur = el('div', { class: 'seg', role: 'group', 'aria-label': 'Moneda principal' });
  const curs = () => cur.replaceChildren(...[['PEN', 'Soles'], ['USD', 'Dólares']].map(([c, t]) => el('button', { type: 'button', 'aria-pressed': String(state.main === c), onclick: () => { state.main = c; save(); render(); settings(); } }, t)));
  cur.dataset.i = state.main === 'PEN' ? 0 : 1; curs();
  const rate = el('input', { class: 'in', inputmode: 'decimal', placeholder: 'Sin convertir', value: state.rate || '', onchange: e => {
    const n = parseFloat(e.target.value.replace(',', '.')); state.rate = n > 0 ? n : null; save(); render(); settings();
  } });
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    let n = null; try { n = cleanState(JSON.parse(await f.text())); } catch {}
    if (!n) return toast('Ese archivo no es un respaldo de Hojita');
    state = n; save(); render(true); shut(); toast(`Respaldo cargado: ${n.subs.length} suscripciones`);
  } });
  open('Ajustes',
    el('dl', { class: 'kv' }, kv('Suscripciones activas', String(act.length)), kv('Promedio al mes', tot(1)), kv('Al año', tot(12))),
    el('div', { class: 'field' }, el('span', {}, 'Apariencia'), theme),
    el('div', { class: 'field' }, el('span', {}, 'Moneda principal'), cur),
    el('label', { class: 'field' }, el('span', {}, 'Tipo de cambio, soles por dólar'), rate, el('small', {}, 'Si lo dejas vacío, soles y dólares se suman por separado.')),
    el('p', { class: 'legend' }, 'Respaldo'),
    el('p', { style: 'color:var(--muted);font-size:15px;margin-bottom:12px' }, 'Tus datos viven solo en este celular. Guarda una copia de vez en cuando.'),
    el('div', { class: 'acts' }, el('button', { class: 'btn wide', onclick: backup }, 'Guardar una copia'),
      el('button', { class: 'btn wide', onclick: () => file.click() }, 'Cargar una copia'), file,
      state.subs.length ? twice('Borrar todos los datos', 'Toca otra vez para borrar todo', () => { state = blank(); save(); render(true); shut(); toast('Datos borrados'); }) : null));
}
async function backup() {
  const name = `hojita-${today}.json`, blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  try {
    const f = new File([blob], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- Inicio ---------- */
$('btnAdd').onclick = () => form();
$('btnSettings').onclick = settings;
$('btnToday').onclick = () => go(parts2(today));
$('rings').append(...Array.from({ length: 12 }, () => el('i')));
function layout() {
  G.W = cal.clientWidth; G.dpr = Math.min(3, devicePixelRatio || 1);
  sprites.clear(); cal.style.height = G.H + 'px';
  Object.assign(curlCv.style, { left: -G.pad + 'px', top: -G.pad + 'px', width: G.W + 2 * G.pad + 'px', height: G.H + 2 * G.pad + 'px' });
  readColors(); render();
}
let lastW = cal.clientWidth;
addEventListener('resize', () => { if (cal.clientWidth !== lastW) { lastW = cal.clientWidth; layout(); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); layout(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const n = nowKey(); if (n === today) return;
  const wasNow = cmp(view, parts2(today)) === 0; today = n; if (wasNow) view = parts2(today); if (!sheet.open) layout();
});
layout();
if (state.subs.length) { popAll(120); hint(1700); }
(window.requestIdleCallback || (f => setTimeout(f, 300)))(initGL);   // compila el papel antes del primer gesto
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
