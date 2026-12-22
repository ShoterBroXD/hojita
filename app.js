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
  const use = c < 0 && !un.length ? list : un, t = sum(use.map(x => ({ amount: x.amt, cur: x.s.cur })));
  $('amountLabel').textContent = !state.subs.length ? 'Sin suscripciones todavía'
    : c < 0 && !un.length ? `Pagado en ${MES[v.m]}` : c === 0 ? 'Falta pagar este mes' : c < 0 ? `Quedó pendiente en ${MES[v.m]}` : `Por pagar en ${MES[v.m]}`;
  if (t.b.n) $('amountLabel').append(', más ', el('b', {}, money(t.b.n, t.b.cur)));
  $('btnToday').hidden = c === 0;
  const owe = debts(); $('owed').hidden = !owe.length;
  $('owed').textContent = owe.length ? `Te deben ${sumText(sum(owe))}` : '';
  setAmount(t.a.cur, t.a.n, anim);
}
const parts2 = k => { const [y, m] = parts(k); return { y, m }; };

function hits() {
  const box = $('hits'), by = {};
  for (const x of events(view.y, view.m)) (by[x.d] ||= []).push(x);
  const at = (n, x, y, w, h) => { Object.assign(n.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); return n; };
  box.replaceChildren(
    at(el('button', { 'aria-label': 'Mes anterior', onclick: () => move(-1) }), G.W - 92, 20, 44, 44),
    at(el('button', { 'aria-label': 'Mes siguiente', onclick: () => move(1) }), G.W - 48, 20, 44, 44),
    ...cells(view.y, view.m).filter(q => q.inM).map(q => {
      const k = key(q.y, q.m, q.d), ch = by[q.d];
      const lab = cap(longDate(k)) + (ch ? ': ' + ch.map(x => x.only ? `${x.s.name}, termina la promo` : `${x.s.name} ${price(x.amt, x.s.cur)}${x.paid ? ', pagado' : ''}`).join('; ') : ', agregar cobro');
      return at(el('button', { 'aria-label': lab, onclick: () => !ch ? form(null, k) : ch.length === 1 ? detail(ch[0].s, k, spot(k)) : daySheet(k) }), q.x, q.yy, q.w, q.h);
    }));
}
/* Lugar del sticker en la pantalla, para que el ícono salga volando desde ahí */
function spot(k) {
  const it = cur.items.find(i => i.k === k), b = cal.getBoundingClientRect();
  return it && { left: b.left + it.cx - 1 - it.size / 2, top: b.top + it.cy - 1 - it.size / 2, width: it.size, rot: it.rot };
}
const price = (n, cur) => n > 0 ? money(n, cur) : 'Gratis';
const dayOf = k => `${parts(k)[2]} de ${MES[parts(k)[1]]}`;
function row(x) {
  const c = x.s.cur, side = x.only ? 'desde ese día' : x.promo ? `luego ${money(x.full, c)}` : x.others.length ? `tu parte ${money(x.mine, c)}` : '';
  const when = x.only ? `Termina la promo, ${dayOf(x.k)}` : x.paid ? `Pagado, ${dayOf(x.k)}` : x.end ? `${niceDate(x.k)}, ya sin promo` : niceDate(x.k);
  return el('button', { class: 'row' + (x.paid ? ' paid' : '') + (x.end && !x.paid ? ' ends' : ''), 'data-f': x.s.id + '|' + (x.only ? 'fin' : x.n || 0), onclick: e => detail(x.s, x.k, e.currentTarget.querySelector('.ico').getBoundingClientRect()) }, icon(x.s),
    el('span', { class: 'txt' }, el('b', {}, x.s.name), el('small', {}, when)),
    el('span', { class: 'amt' }, x.only ? money(x.full, c) : price(x.amt, c), side && el('small', {}, side)));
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
  const box = $('list'), ch = events(v.y, v.m).filter(x => !x.only || x.k >= today), out = [], seen = {};
  for (const x of ch) if (!x.only) x.n = seen[x.s.id] = (seen[x.s.id] ?? -1) + 1;
  if (state.demo) out.push(el('div', { class: 'demo' }, 'Datos de ejemplo', el('button', { onclick: () => { state = { ...blank(), main: state.main }; save(); render(true); } }, 'Empezar con los míos')));
  if (!state.subs.length) {
    out.push(el('div', { class: 'empty' }, el('h2', { style: 'color:var(--ink);margin-bottom:6px' }, 'Agrega tu primera suscripción'),
      el('p', {}, 'Toca el día en que te cobran o el botón +. Quedará pegada en el calendario.'),
      el('button', { class: 'btn main wide', onclick: () => form() }, 'Agregar suscripción'),
      el('button', { class: 'btn wide', style: 'margin-top:8px', onclick: demo }, 'Ver con datos de ejemplo')));
    return box.replaceChildren(...out);
  }
  const due = state.subs.filter(isDue);
  if (due.length && cmp(v, parts2(today)) === 0) out.push(askCard(due));
  const by = state.sort === 'monto' ? (a, b) => val(b) - val(a) || a.d - b.d : () => 0;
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
const val = x => state.rate && x.s.cur === 'USD' ? x.amt * state.rate : x.amt;
function render(anim) { rush(); drawPage(); hits(); totals(view, anim); renderList(); }
function onTurn(v) { totals(v, true); renderList(v); }
/* Muestra una sola vez que la hoja se puede levantar */
function hint(ms) {
  try { if (localStorage.getItem('hojita.hint')) return; localStorage.setItem('hojita.hint', '1'); } catch {}
  setTimeout(() => { if (!sheet.open && state.subs.length) peek(); }, ms);
}

function demo() {
  const [y, m] = parts(today), p = shift({ y, m }, -2);
  const mk = (name, amount, d, color, more = {}) => cleanSub({ name, amount, cur: 'PEN', date: key(p.y, p.m, d), freq: 'mensual', color, ...more });
  const next = shift({ y, m }, 1), last = shift({ y, m }, -1);
  state = { ...blank(), demo: true, subs: [
    mk('Notas', 18.9, 2, COLORS[0], { pay: 'Visa débito' }), mk('Nube', 9.9, 6, COLORS[3], { pay: 'Yape' }),
    mk('Música', 22.9, 18, COLORS[4], { pay: 'Visa débito', prices: [{ from: key(p.y, p.m, 18), amount: 19.9 }, { from: key(last.y, last.m, 18), amount: 22.9 }] }),
    mk('Diseño', 16, 21, COLORS[8], { cur: 'USD', pay: 'Visa crédito' }),
    mk('Archivos', 39.9, 24, COLORS[6], { date: key(y, m, 24), pay: 'Visa crédito', trial: { until: key(next.y, next.m, 24), amount: 0 } }),
    mk('Series', 44.9, 28, COLORS[1], { pay: 'Yape', split: { since: key(p.y, p.m, 28), people: [{ name: 'Ana', amount: null }, { name: 'Luis', amount: null }] } })] };
  save(); render(true); popAll(80); scrollTo({ top: 0, behavior: 'smooth' }); hint(1500);
}

/* ---------- Paneles ---------- */
const sheet = $('sheet');
let leaving = null;
function open(title, ...body) {
  if (leaving) { leaving.onfinish = null; leaving.cancel(); leaving = null; sheet.classList.remove('out'); }
  $('sheetBody').replaceChildren(el('div', { class: 'sh' }, el('h2', { id: 'sheetTitle' }, title),
    el('button', { class: 'round', 'aria-label': 'Cerrar', autofocus: true, onclick: () => shut() }, svg('M6 6l12 12M18 6L6 18'))), ...body.filter(Boolean));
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
  open(cap(longDate(k)), ...events(y, m).filter(x => x.d === d).map(row),
    el('div', { class: 'acts' }, el('button', { class: 'btn wide', onclick: () => form(null, k) }, 'Agregar otra en este día')));
}
const kv = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
function detail(s, k, from) {
  const x = events(...parts(k).slice(0, 2)).find(e => e.s === s && e.k === k); if (!x) return;
  const nx = nextCharge(s), c = s.cur, redo = () => { save(); render(true); detail(s, k); };
  const hist = s.prices.length > 1 && el('section', { class: 'block' }, el('h3', {}, 'Historial de precios'),
    ...s.prices.map((p, i) => { const was = i && s.prices[i - 1].amount, pct = was ? Math.round((p.amount / was - 1) * 100) : 0;
      return el('div', { class: 'line' }, el('span', {}, el('b', {}, money(p.amount, c)), el('small', {}, `Desde ${parts(p.from)[2]} ${MES[parts(p.from)[1]].slice(0, 3)} ${parts(p.from)[0]}`)),
        i ? el('span', { class: 'delta' + (pct > 0 ? ' up' : '') }, `${pct > 0 ? 'Subió' : 'Bajó'} ${Math.abs(pct)}%`) : null,
        i ? el('button', { class: 'linkbtn', 'aria-label': `Quitar el precio ${money(p.amount, c)}`, onclick: () => { s.prices.splice(i, 1); s.amount = priceAt(s, today); redo(); } }, 'Quitar') : null); }));
  const team = x.others.length > 0 && el('section', { class: 'block' }, el('h3', {}, 'Compartida'),
    el('div', { class: 'line' }, el('span', {}, el('b', {}, 'Tú')), el('span', { class: 'num' }, money(x.mine, c))),
    ...x.others.map(o => { const g = gotKey(s, k, o.name), on = !!state.got[g];
      return el('div', { class: 'line' }, el('span', {}, el('b', {}, o.name), el('small', {}, on ? 'Ya te pagó' : x.paid ? 'Te debe su parte' : 'Le toca')), el('span', { class: 'num' }, money(o.amt, c)),
        toggle(on, `${o.name} ya me pagó`, v => { if (v) state.got[g] = true; else delete state.got[g]; save(); totals(view); detail(s, k); })); }));
  open(s.name,
    el('div', { class: 'det' }, icon(s), el('div', { class: 'big' }, x.only ? money(x.full, c) : price(x.amt, c)),
      el('p', {}, x.only ? 'Desde este día pagas el precio normal' : FREQ[s.freq])),
    el('dl', { class: 'kv' }, kv(x.only ? 'Termina la promo' : 'Este cobro', `${niceDate(k)}${x.paid ? ', pagado' : ''}`),
      s.trial && s.trial.until > today && !x.only ? kv('Promo', `${price(s.trial.amount, c)} hasta el ${dayOf(s.trial.until)}, luego ${money(priceAt(s, s.trial.until), c)}`) : null,
      s.end ? kv('De baja desde', cap(longDate(s.end))) : nx && nx !== k ? kv('Próximo pendiente', niceDate(nx)) : null,
      s.pay ? kv('Se paga con', s.pay) : null, kv('Categoría', CATS[s.cat]),
      kv(s.split ? 'Tu parte al año' : 'Al año', money(cents(monthly(s) * 12), c))),
    team, hist,
    el('div', { class: 'acts' },
      x.only ? null : el('button', { class: 'btn main wide', onclick: () => { state.paid[s.id + '|' + k] = !x.paid; save(); render(true); play(k, 'paid', 210); shut(); toast(x.paid ? 'Marcado como pendiente' : 'Marcado como pagado'); } }, x.paid ? 'Marcar como pendiente' : 'Marcar como pagado'),
      el('button', { class: 'btn wide', onclick: () => form(s) }, 'Editar'),
      s.end ? el('button', { class: 'btn wide', onclick: () => { s.end = null; save(); render(true); shut(); toast('Suscripción reactivada'); } }, 'Reactivar')
        : el('button', { class: 'btn wide', onclick: () => { quit(s); shut(); toast('De baja. Los cobros anteriores se conservan'); } }, 'Dar de baja'),
      twice('Eliminar con todo su historial', 'Toca otra vez para eliminar', () => {
        state.subs = state.subs.filter(q => q.id !== s.id);
        for (const f of ['paid', 'got']) for (const p of Object.keys(state[f])) if (p.startsWith(s.id + '|')) delete state[f][p];
        save(); render(true); shut(); toast('Suscripción eliminada');
      })));
  fly(from, s);
}
function quit(s) { s.end = today; save(); render(true); }
function toggle(on, label, fn) {
  const b = el('button', { class: 'tog', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v); } }, el('i'));
  return b;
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
  const pick = (list, val, fn) => { const n = el('select', { class: 'in', onchange: e => { fn(Number(e.target.value)); save(); } }, ...list.map(([v, t]) => el('option', { value: String(v) }, t))); n.value = String(val); return n; };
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
    el('div', { class: 'field' }, el('span', {}, 'Apariencia'), theme),
    el('div', { class: 'field' }, el('span', {}, 'Moneda principal'), cur),
    el('label', { class: 'field' }, el('span', {}, 'Tipo de cambio, soles por dólar'), rate, el('small', {}, 'Si lo dejas vacío, soles y dólares se suman por separado.')),
    el('h3', { class: 'part' }, 'Avisos antes de cada cobro'),
    el('p', { class: 'note' }, 'Pasa los cobros de los próximos 12 meses al Calendario de tu celular, con una alerta a las 9 a. m.'),
    el('label', { class: 'field' }, el('span', {}, 'Avisarme'), pick([[0, 'El mismo día'], [1, 'Un día antes'], [2, 'Dos días antes'], [3, 'Tres días antes']], state.warn, v => { state.warn = v; })),
    el('div', { class: 'acts' }, el('button', { class: 'btn wide', onclick: sendCalendar }, 'Pasar cobros al Calendario')),
    el('p', { class: 'note after' }, 'En el menú que se abre, elige Calendario. Si no aparece, guárdalo en Archivos y ábrelo desde ahí. Usa un calendario nuevo llamado Hojita: si luego cambias algo, lo borras y vuelves a pasarlos.'),
    el('h3', { class: 'part' }, 'Revisión de uso'),
    el('label', { class: 'field' }, el('span', {}, 'Preguntarme si todavía las uso'), pick([[1, 'Cada mes'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses'], [0, 'Nunca']], state.ask, v => { state.ask = v; renderList(); })),
    el('h3', { class: 'part' }, 'Respaldo'),
    el('p', { style: 'color:var(--muted);font-size:15px;margin-bottom:12px' }, 'Tus datos viven solo en este celular. Guarda una copia de vez en cuando.'),
    el('div', { class: 'acts' }, el('button', { class: 'btn wide', onclick: backup }, 'Guardar una copia'),
      el('button', { class: 'btn wide', onclick: () => file.click() }, 'Cargar una copia'), file,
      state.subs.length ? twice('Borrar todos los datos', 'Toca otra vez para borrar todo', () => { state = blank(); save(); render(true); shut(); toast('Datos borrados'); }) : null));
}
const backup = () => deliver(`hojita-${today}.json`, JSON.stringify(state), 'application/json');

/* ---------- Inicio ---------- */
$('btnAdd').onclick = () => form();
$('btnSettings').onclick = settings;
$('btnSum').onclick = $('amount').onclick = () => resumen();
$('owed').onclick = owedSheet;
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
if (state.subs.length) save();   // deja guardado lo que se completó de versiones anteriores
if (state.subs.length) { popAll(120); hint(1700); }
(window.requestIdleCallback || (f => setTimeout(f, 300)))(initGL);   // compila el papel antes del primer gesto
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
