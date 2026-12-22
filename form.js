'use strict';
/* Formulario para agregar o editar una suscripción */
function form(s, date) {
  const f = s ? { ...s, amount: priceAt(s, today) } : { name: '', amount: '', cur: state.main, date: date || today, freq: 'mensual', color: COLORS[state.subs.length % COLORS.length], img: null, end: null, trial: null, pay: '', cat: 'otros', split: null };
  const old = s ? f.amount : null; let catByHand = !!s;
  const field = (t, n, cls = '') => el('label', { class: 'field ' + cls }, el('span', {}, t), n);

  /* Ícono */
  const pic = el('div'), sw = el('div', { class: 'sw', role: 'group', 'aria-label': 'Color' }), err = el('p', { class: 'err-t', role: 'alert', hidden: true });
  const drop = el('button', { class: 'linkbtn', type: 'button', onclick: () => { f.img = null; look(); } }, 'Quitar imagen');
  const look = () => {
    pic.replaceChildren(icon(f)); drop.hidden = !f.img;
    sw.replaceChildren(...COLORS.map((c, i) => { const b = el('button', { type: 'button', 'aria-label': 'Color ' + (i + 1), 'aria-pressed': String(c === f.color && !f.img), onclick: () => { f.color = c; f.img = null; look(); } }, el('i')); b.firstChild.style.setProperty('--c', c); return b; }));
  };
  const bump = () => { if (!calm.matches) pic.animate([{ transform: 'scale(.6) rotate(-10deg)' }, { transform: 'scale(1.12) rotate(3deg)', offset: .55 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.8,.3,1)' }); };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
    const x = e.target.files[0]; e.target.value = ''; if (!x) return;
    try { f.img = await shrink(x); look(); bump(); } catch { toast('No se pudo leer esa imagen. Prueba con PNG o JPG'); }
  } });

  /* Nombre y sugerencias de la App Store */
  const cat = el('select', { class: 'in', onchange: () => { catByHand = true; } }, ...Object.entries(CATS).map(([k, v]) => el('option', { value: k }, v))); cat.value = f.cat;
  const setCat = c => { if (!catByHand && c) cat.value = c; };
  const name = el('input', { class: 'in', value: f.name, maxlength: 40, placeholder: 'Ej. Spotify', autocomplete: 'off', enterkeyhint: 'next', oninput: e => { f.name = e.target.value; setCat(guessCat(f.name)); if (!f.img) pic.replaceChildren(icon(f)); } });
  const found = el('div', { class: 'found', hidden: true });
  let wait = 0, turn = 0;
  name.addEventListener('input', () => {
    clearTimeout(wait); const q = name.value.trim(), n = ++turn;
    if (q.length < 2) { found.hidden = true; return; }
    wait = setTimeout(async () => {
      const apps = await searchApps(q); if (n !== turn) return;
      found.hidden = !apps.length;
      found.replaceChildren(...apps.map((a, i) => {
        const b = el('button', { type: 'button', style: `--i:${i}`, 'aria-label': `Usar el ícono de ${a.name}`, onclick: async () => {
          b.classList.add('busy');
          try {
            f.img = await shrink(await (await fetch(a.icon)).blob()); name.value = f.name = a.name;
            const g = guessCat(a.name); setCat(g !== 'otros' ? g : a.cat); look(); bump(); found.hidden = true;
          } catch { toast('No se pudo traer ese ícono'); }
          b.classList.remove('busy');
        } }, el('img', { src: a.icon, alt: '', width: 52, height: 52 }), el('span', {}, a.name));
        return b;
      }));
    }, 380);
  });

  /* Monto. Si cambia al editar, se pregunta desde cuándo para no alterar los meses pasados */
  const amt = el('input', { class: 'in', value: f.amount === '' ? '' : f.amount.toFixed(2), inputmode: 'decimal', placeholder: '0.00', autocomplete: 'off', oninput: () => { ask(); mine(); } });
  const cur = el('div', { class: 'seg', role: 'group', 'aria-label': 'Moneda' });
  const curs = () => { cur.dataset.i = f.cur === 'PEN' ? 0 : 1; cur.replaceChildren(...['PEN', 'USD'].map(c => el('button', { type: 'button', 'aria-pressed': String(f.cur === c), 'aria-label': c === 'PEN' ? 'Soles' : 'Dólares', onclick: () => { f.cur = c; curs(); mine(); } }, SIGN[c]))); };
  let fix = false;
  const since = el('input', { class: 'in', type: 'date', value: today });
  const how = el('div', { class: 'seg', role: 'group', 'aria-label': 'Tipo de cambio de precio' }), sinceF = field('Cuesta esto desde', since), hint2 = el('p', { class: 'note' });
  const hows = () => {
    how.dataset.i = fix ? 1 : 0;
    how.replaceChildren(...['Cambió el precio', 'Corregir error'].map((t, i) => el('button', { type: 'button', 'aria-pressed': String(fix === !!i), onclick: () => { fix = !!i; hows(); } }, t)));
    sinceF.hidden = fix;
    if (s) hint2.textContent = fix ? `Reemplaza ${money(old, f.cur)} en los meses en que ya aparecía.` : `Los cobros anteriores conservan ${money(old, f.cur)}.`;
  };
  const change = el('div', { class: 'sub', hidden: true }, how, sinceF, hint2);
  const ask = () => { const n = parseAmount(amt.value); change.hidden = !s || !(n > 0) || n === old; if (!change.hidden) hows(); };
  const dt = el('input', { class: 'in', type: 'date', value: f.date, required: true });
  const fr = el('select', { class: 'in' }, ...Object.entries(FREQ).map(([k, v]) => el('option', { value: k }, v))); fr.value = f.freq;

  /* Secciones opcionales con interruptor */
  const section = (title, text, on, body, fn) => {
    body.hidden = !on;
    const t = toggle(on, title, v => { body.hidden = !v; fn && fn(v); if (v && !calm.matches) body.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); });
    return { t, n: el('div', { class: 'opt' }, el('div', { class: 'opt-h' }, el('span', {}, el('b', {}, title), el('small', {}, text)), t), body) };
  };
  const isOn = x => x.t.getAttribute('aria-checked') === 'true';

  const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return key(d.getFullYear(), d.getMonth(), d.getDate()); };
  const tAmt = el('input', { class: 'in', inputmode: 'decimal', placeholder: '0.00', value: f.trial && f.trial.amount ? f.trial.amount.toFixed(2) : '', autocomplete: 'off' });
  const tEnd = el('input', { class: 'in', type: 'date', value: f.trial ? f.trial.until : plus(30) });
  const promo = section('Prueba gratis o promo', 'Un precio distinto por un tiempo', !!f.trial, el('div', { class: 'sub' },
    el('div', { class: 'two' }, field('Precio en promo', tAmt), field('Termina el', tEnd)),
    el('p', { class: 'note' }, 'Déjalo vacío si es gratis. Desde el día en que termina se usa el monto normal.')));

  const people = f.split ? f.split.people.map(p => ({ ...p })) : [{ name: '', amount: null }];
  const rows = el('div'), mineP = el('p', { class: 'note' });
  const mine = () => {
    const n = parseAmount(amt.value), ps = people.filter(p => p.name.trim());
    mineP.textContent = n > 0 && ps.length ? `Tu parte: ${money(shares({ split: { since: '0', people: ps } }, '1', n).mine, f.cur)}. Sin monto, se divide en partes iguales.` : 'Sin monto, se divide en partes iguales contigo incluido.';
  };
  const team = () => {
    rows.replaceChildren(...people.map((p, i) => el('div', { class: 'who' },
      el('input', { class: 'in', placeholder: 'Nombre', 'aria-label': `Persona ${i + 1}`, maxlength: 24, value: p.name, autocomplete: 'off', oninput: e => { p.name = e.target.value; mine(); } }),
      el('input', { class: 'in', placeholder: 'Igual', 'aria-label': `Monto de la persona ${i + 1}`, inputmode: 'decimal', value: p.amount === null ? '' : p.amount.toFixed(2), autocomplete: 'off', oninput: e => { const v = parseAmount(e.target.value); p.amount = v >= 0 ? v : null; mine(); } }),
      el('button', { class: 'round', type: 'button', 'aria-label': `Quitar persona ${i + 1}`, onclick: () => { people.splice(i, 1); if (!people.length) people.push({ name: '', amount: null }); team(); } }, svg('M7 7l10 10M17 7L7 17')))));
    mine();
  };
  const shared = section('La comparto', 'Otras personas te devuelven su parte', !!f.split, el('div', { class: 'sub' }, rows,
    el('button', { class: 'linkbtn', type: 'button', onclick: () => { if (people.length < 12) people.push({ name: '', amount: null }); team(); rows.lastChild.querySelector('input').focus(); } }, 'Agregar persona'), mineP));

  const pay = el('input', { class: 'in', placeholder: 'Ej. Visa débito', maxlength: 24, value: f.pay, autocomplete: 'off', oninput: () => chips() });
  const used = [...new Set([...state.subs.map(x => x.pay).filter(Boolean), 'Yape', 'Efectivo', 'Tarjeta débito', 'Tarjeta crédito'])].slice(0, 8);
  const chipBox = el('div', { class: 'chips' });
  const chips = () => chipBox.replaceChildren(...used.map(u => el('button', { type: 'button', 'aria-pressed': String(pay.value.trim() === u), onclick: () => { pay.value = pay.value.trim() === u ? '' : u; chips(); } }, u)));
  look(); curs(); team(); chips();

  const all = [name, amt, dt, since, tAmt, tEnd, pay];
  const bad = (n, t) => { all.forEach(x => x.classList.toggle('err', x === n)); err.textContent = t; err.hidden = false; n.focus(); };
  const submit = e => {
    e.preventDefault();
    const n = parseAmount(amt.value), o = { ...f, name: name.value.trim(), date: dt.value, freq: fr.value, cat: cat.value, pay: pay.value.trim() };
    if (!o.name) return bad(name, 'Escribe el nombre del servicio.');
    if (!(n > 0)) return bad(amt, 'Escribe cuánto te cobran, por ejemplo 22.90.');
    if (!o.date) return bad(dt, 'Elige la fecha de un cobro.');
    if (o.pay.replace(/\D/g, '').length > 4) return bad(pay, 'No pongas números de tarjeta. Usa solo un nombre, como Visa débito.');
    // precio
    if (!s) o.prices = [{ from: o.date, amount: n }];
    else if (n !== old) {
      let ps = s.prices.map(p => ({ ...p }));
      if (fix) { let i = 0; ps.forEach((p, j) => { if (p.from <= today) i = j; }); ps[i].amount = n; }
      else {
        if (!since.value) return bad(since, 'Elige desde cuándo cuesta esto.');
        if (since.value <= ps[0].from) return bad(since, `Elige una fecha posterior al ${dayOf(ps[0].from)}, o usa Corregir error.`);
        ps = ps.filter(p => p.from !== since.value); ps.push({ from: since.value, amount: n });
      }
      o.prices = ps;
    }
    // promo
    if (isOn(promo)) {
      const a = tAmt.value.trim() ? parseAmount(tAmt.value) : 0;
      if (!(a >= 0)) return bad(tAmt, 'Escribe el precio de la promo, o déjalo vacío si es gratis.');
      if (!tEnd.value) return bad(tEnd, 'Elige cuándo termina la promo.');
      o.trial = { until: tEnd.value, amount: a };
    } else o.trial = null;
    // compartida: cuenta desde el último cobro ya hecho, no desde meses que quizá ya arreglaron
    const ps = people.filter(p => p.name.trim());
    if (isOn(shared) && ps.length) {
      const low = ps.map(p => p.name.trim().toLowerCase());
      if (new Set(low).size < low.length) { err.textContent = 'Hay dos personas con el mismo nombre. Agrégales un apellido.'; err.hidden = false; return; }
      o.split = { since: s && s.split ? s.split.since : lastCharge(o), people: ps };
    } else o.split = null;

    if (state.demo && !s) state = { ...blank(), main: state.main };
    const done = cleanSub({ ...o, asked: s ? s.asked : today });
    if (s) Object.assign(s, done); else state.subs.push(done);
    const ok = save();
    render(true); shut(); if (ok) toast(s ? 'Cambios guardados' : 'Suscripción agregada');
    if (!s) {
      const t = parts2(done.date); scrollTo({ top: 0, behavior: 'smooth' });
      if (cmp(t, view)) setTimeout(() => go(t), 250); else play(done.date, 'drop', 200);
      hint(2600);
    }
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  };
  open(s ? 'Editar suscripción' : 'Nueva suscripción', el('form', { onsubmit: submit, novalidate: true },
    el('div', { class: 'look' }, pic, sw),
    el('div', { class: 'imgline' }, el('button', { class: 'linkbtn', type: 'button', onclick: () => file.click() }, 'Usar una imagen'), drop, file),
    field('Nombre', name), found,
    el('div', { class: 'two' }, field('Monto', amt), el('div', { class: 'field' }, el('span', {}, 'Moneda'), cur)), change,
    el('div', { class: 'two' }, field('Fecha de cobro', dt), field('Se repite', fr)),
    el('p', { class: 'note up' }, 'Puede ser el último cobro o el próximo. Se repite desde esa fecha.'),
    field('Categoría', cat), field('Se paga con', pay, 'tight'), chipBox,
    promo.n, shared.n,
    err, el('button', { class: 'btn main wide', type: 'submit' }, s ? 'Guardar cambios' : 'Agregar suscripción')));
}
function lastCharge(s) {
  let [y, m] = parts(today), best = null;
  for (let i = 0; i < 13 && !best; i++) { for (const d of daysIn(s, y, m)) { const k = key(y, m, d); if (k <= today) best = k; } if (--m < 0) { m = 11; y--; } }
  return best || today;
}

/* Busca la app en la App Store para usar su ícono. Sin conexión, el formulario sigue igual. */
/* Géneros de la App Store que coinciden con una categoría */
const GENRE = { 6011: 'musica', 6016: 'video', 6008: 'video', 6014: 'juegos', 6013: 'salud', 6017: 'estudio', 6007: 'trabajo', 6000: 'trabajo', 6026: 'trabajo', 6027: 'trabajo', 6024: 'compras' };
const appCache = new Map();
async function searchApps(q) {
  const id = q.toLowerCase(); if (appCache.has(id)) return appCache.get(id);
  try {
    const r = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term: q, entity: 'software', country: 'pe', limit: '6' })}`);
    const j = await r.json(), seen = new Set();
    const out = (j.results || []).map(a => ({ name: String(a.trackName || '').split(/\s*[:|]\s*|\s+[-\u2013\u2014]\s+/)[0].trim().slice(0, 40), icon: String(a.artworkUrl512 || a.artworkUrl100 || ''), cat: GENRE[a.primaryGenreId] }))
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
