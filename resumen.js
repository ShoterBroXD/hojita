'use strict';
/* ---------- Resumen del gasto ---------- */
/* Cuenta solo tu parte. Con tipo de cambio todo va a la moneda principal; sin él se mira una moneda a la vez. */
let sumCur = null;
function resumen() {
  let y = view.y, sel = null;
  const both = !state.rate && new Set(state.subs.map(s => s.cur)).size > 1;
  sumCur = state.rate ? state.main : both ? sumCur || state.main : state.subs[0] ? state.subs[0].cur : state.main;
  const conv = (n, c) => c === sumCur ? n : state.rate ? (sumCur === 'PEN' ? n * state.rate : n / state.rate) : 0;
  const cash = n => money(cents(n), sumCur);
  let data = [];
  const read = () => { data = MES.map((_, m) => charges(y, m).map(x => ({ x, v: conv(x.mine, x.s.cur) })).filter(q => q.v > 0)); };
  const add = l => l.reduce((a, q) => a + q.v, 0);

  const year = el('b', { 'aria-live': 'polite' }), hero = el('div', { class: 'big' }), sub = el('p', {}), body = el('div'), top = el('span', { class: 'cap' });
  const nav = el('div', { class: 'yr' }, el('button', { class: 'round', 'aria-label': 'Año anterior', onclick: () => { y--; sel = null; paint(); } }, svg('M14.5 6l-6 6 6 6')), year,
    el('button', { class: 'round', 'aria-label': 'Año siguiente', onclick: () => { y++; sel = null; paint(); } }, svg('M9.5 6l6 6-6 6')));
  const cols = MES.map((n, m) => el('button', { class: 'mon', onclick: () => { sel = sel === m ? null : m; paint(); } }, el('span', { class: 'track' }, el('i', { class: 'soon' }), el('i', { class: 'done' })), el('small', {}, n[0].toUpperCase())));
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Moneda del resumen' });
  const segs = () => { seg.dataset.i = sumCur === 'PEN' ? 0 : 1; seg.replaceChildren(...[['PEN', 'Soles'], ['USD', 'Dólares']].map(([c, t]) => el('button', { type: 'button', 'aria-pressed': String(sumCur === c), onclick: () => { sumCur = c; segs(); paint(); } }, t))); };

  const group = (list, by) => { const g = new Map(); for (const q of list) { const k = by(q); g.set(k, (g.get(k) || 0) + q.v); } return [...g].sort((a, b) => b[1] - a[1]); };
  const bars = (title, list) => {
    const max = Math.max(...list.map(r => r[1])), all = list.reduce((a, r) => a + r[1], 0);
    return el('section', { class: 'block' }, el('h3', {}, title), ...list.map(([k, v]) => {
      const f = el('i'); f.style.width = Math.max(1.5, v / max * 100) + '%';
      return el('div', { class: 'hb' }, el('div', {}, el('span', {}, k), el('span', { class: 'num' }, cash(v), el('small', {}, `${Math.round(v / all * 100)}%`))), el('span', { class: 'rail' }, f));
    }));
  };
  function paint() {
    read();
    const tot = data.map(add), done = data.map(l => add(l.filter(q => q.x.paid))), max = Math.max(...tot, .01), list = sel === null ? data.flat() : data[sel];
    year.textContent = y; hero.textContent = cash(add(list));
    const left = add(list.filter(q => !q.x.paid)), prev = sel === null ? null : sel ? tot[sel - 1] : add(charges(y - 1, 11).map(x => ({ v: conv(x.mine, x.s.cur) })));
    const diff = prev === null ? 0 : cents(tot[sel] - prev);
    sub.textContent = sel === null ? (left > 0 && left < add(list) - .005 ? `En ${y}, con ${cash(left)} por venir` : `En ${y}`)
      : `En ${MES[sel]}` + (prev > 0 && diff ? `, ${cash(Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'} que el mes anterior` : '');
    top.textContent = max > .01 ? cash(max) : '';
    cols.forEach((b, m) => {
      const [soon, ok] = b.firstChild.children, gap = done[m] > 0 && tot[m] - done[m] > .004;
      ok.style.height = done[m] / max * 100 + '%'; soon.style.height = `calc(${(tot[m] - done[m]) / max * 100}% - ${gap ? 2 : 0}px)`; soon.style.marginBottom = gap ? '2px' : 0; ok.style.borderRadius = tot[m] - done[m] > .004 ? 0 : '4px 4px 0 0';
      b.classList.toggle('dim', sel !== null && sel !== m); b.setAttribute('aria-pressed', String(sel === m));
      b.title = `${cap(MES[m])}: ${cash(tot[m])}`; b.setAttribute('aria-label', b.title);
    });
    if (!list.length) return body.replaceChildren(el('p', { class: 'note', style: 'text-align:center;padding:18px 0' }, sel === null ? `No hay cobros en ${y}.` : `No hay cobros en ${MES[sel]}.`));
    const rank = [...list.reduce((g, q) => g.set(q.x.s, (g.get(q.x.s) || 0) + q.v), new Map())].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const ups = state.subs.flatMap(s => s.prices.slice(1).map((p, i) => ({ s, p, was: s.prices[i].amount }))).filter(u => parts(u.p.from)[0] === y && (sel === null || parts(u.p.from)[1] === sel) && u.p.amount !== u.was);
    body.replaceChildren(...[
      bars('Por categoría', group(list, q => CATS[q.x.s.cat])),
      list.some(q => q.x.s.pay) && bars('Se paga con', group(list, q => q.x.s.pay || 'Sin indicar')),
      el('section', { class: 'block' }, el('h3', {}, 'Las más caras'), ...rank.map(([s, v]) => el('div', { class: 'line' }, icon(s), el('span', {}, el('b', {}, s.name), el('small', {}, FREQ[s.freq])), el('span', { class: 'num' }, cash(v))))),
      ups.length > 0 && el('section', { class: 'block' }, el('h3', {}, 'Cambios de precio'), ...ups.map(({ s, p, was }) => el('div', { class: 'line' }, icon(s), el('span', {}, el('b', {}, s.name), el('small', {}, `De ${money(was, s.cur)} a ${money(p.amount, s.cur)}`)), el('span', { class: 'delta' + (p.amount > was ? ' up' : '') }, `${p.amount > was ? 'Subió' : 'Bajó'} ${Math.abs(Math.round((p.amount / was - 1) * 100))}%`))))
    ].filter(Boolean));
  }
  const act = state.subs.filter(isActive);
  open('Resumen', !state.subs.length ? el('p', { class: 'note' }, 'Agrega una suscripción para ver cuánto gastas por mes y por categoría.') : el('div', {},
    both && el('div', { class: 'field' }, seg), nav, el('div', { class: 'det sum' }, hero, sub),
    el('div', { class: 'chart' }, top, el('div', { class: 'cols' }, ...cols)),
    el('p', { class: 'leg' }, el('i', { class: 'done' }), 'Pagado', el('i', { class: 'soon' }), 'Por venir'),
    body,
    el('section', { class: 'block' }, el('h3', {}, 'Hoy tienes'), el('dl', { class: 'kv' }, kv('Suscripciones activas', String(act.length)),
      kv('Promedio al mes', sumText(sum(act.map(s => ({ amount: monthly(s), cur: s.cur }))))), kv('Al año', sumText(sum(act.map(s => ({ amount: monthly(s) * 12, cur: s.cur }))))))),
    state.subs.some(s => s.split) && el('p', { class: 'note' }, 'En las compartidas solo se cuenta tu parte.'),
    act.length > 0 && el('div', { class: 'acts' }, el('button', { class: 'btn wide', onclick: () => review(act) }, 'Revisar cuáles todavía uso'))));
  if (state.subs.length) { segs(); paint(); }
}

/* ---------- Quién te debe ---------- */
function owedSheet() {
  const list = debts(), who = new Map();
  for (const d of list) { const k = d.name.toLowerCase(); if (!who.has(k)) who.set(k, []); who.get(k).push(d); }
  const settle1 = ds => { for (const d of ds) state.got[gotKey(d.s, d.k, d.name)] = true; save(); totals(view); if (debts().length) owedSheet(); else { shut(); toast('Ya nadie te debe'); } };
  open('Te deben', ...[...who.values()].map(ds => el('section', { class: 'block' },
    el('div', { class: 'line head' }, el('span', {}, el('b', {}, ds[0].name)), el('span', { class: 'num' }, sumText(sum(ds)))),
    ...ds.map(d => el('div', { class: 'line' }, icon(d.s), el('span', {}, el('b', {}, d.s.name), el('small', {}, `${dayOf(d.k)}, ${money(d.amount, d.cur)}`)), el('button', { class: 'btn small', onclick: () => settle1([d]) }, 'Ya pagó'))),
    ds.length > 1 && el('button', { class: 'btn wide', onclick: () => settle1(ds) }, `${ds[0].name} me pagó todo`))));
}

/* ---------- ¿Todavía la usas? ---------- */
function isDue(s) {
  if (!state.ask || state.demo || !isActive(s)) return false;
  const [y, m, d] = parts(s.asked), t = shift({ y, m }, state.ask);
  return key(t.y, t.m, Math.min(d, dim(t.y, t.m))) <= today;
}
const yearCost = s => money(cents(monthly(s) * 12), s.cur);
function askCard(due) {
  const s = due[0];
  return el('div', { class: 'askc' }, icon(s), el('span', { class: 'txt' }, el('b', {}, `¿Todavía usas ${s.name}?`), el('small', {}, `Te cuesta ${yearCost(s)} al año`)),
    el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => { s.asked = today; save(); verdict([s]); renderList(); } }, 'Ya no'),
      el('button', { class: 'btn main', onclick: () => { s.asked = today; save(); renderList(); toast('Anotado'); } }, 'Sí, la uso')));
}
function review(list) {
  const no = []; let i = 0;
  const box = el('div', { class: 'deck' }), count = el('p', { class: 'note', style: 'text-align:center' });
  const next = keep => {
    const s = list[i], card = box.lastElementChild; s.asked = today; save(); if (!keep) no.push(s);
    i++; if (i >= list.length) { renderList(); return verdict(no); }
    if (!calm.matches && card) { const x = keep ? 1 : -1; card.classList.add('gone'); card.animate([{ transform: 'none' }, { transform: `translateX(${x * 120}%) rotate(${x * 14}deg)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).onfinish = () => card.remove(); } else if (card) card.remove();
    show();
  };
  const show = () => {
    const s = list[i]; count.textContent = `${i + 1} de ${list.length}`;
    const c = el('div', { class: 'card det' }, icon(s), el('h3', {}, s.name), el('p', {}, `${yearCost(s)} al año`)); box.prepend(c);
    if (i && !calm.matches) c.animate([{ transform: 'scale(.9) translateY(14px)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,1.2,.3,1)' });
  };
  show();
  open('¿Todavía las usas?', box, count, el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => next(false) }, 'Ya no'), el('button', { class: 'btn main', onclick: () => next(true) }, 'Sí, la uso')));
}
function verdict(no) {
  if (!no.length) return open('Todo en uso', el('p', { class: 'note' }, 'Usas todas tus suscripciones. No hay nada que recortar por ahora.'), el('div', { class: 'acts' }, el('button', { class: 'btn main wide', onclick: () => shut() }, 'Listo')));
  const t = sum(no.map(s => ({ amount: monthly(s) * 12, cur: s.cur })));
  open('Podrías ahorrar', el('div', { class: 'det sum' }, el('div', { class: 'big' }, sumText(t)), el('p', {}, 'al año si las cancelas')),
    el('section', { class: 'block' }, ...no.map(s => { const b = el('button', { class: 'btn small', onclick: () => { quit(s); b.textContent = 'De baja'; b.disabled = true; } }, 'Dar de baja');
      return el('div', { class: 'line' }, icon(s), el('span', {}, el('b', {}, s.name), el('small', {}, `${yearCost(s)} al año`)), b); })),
    el('p', { class: 'note' }, 'Hojita solo lleva la cuenta. Para que no te cobren más, cancélalas también en cada servicio.'),
    el('div', { class: 'acts' }, el('button', { class: 'btn main wide', onclick: () => shut() }, 'Listo')));
}
