'use strict';
/* Arma un archivo de calendario con los cobros de los próximos 12 meses y sus alertas */
function calendarFile() {
  const esc = t => t.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'), enc = new TextEncoder();
  const fold = l => { let out = '', n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += ch; n += b; } return out; };
  const flat = k => k.replace(/-/g, ''), after = k => { const [y, m, d] = parts(k), t = new Date(y, m, d + 1); return key(t.getFullYear(), t.getMonth(), t.getDate()); };
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const alarm = (days, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(text)}`, days ? `TRIGGER:-PT${days * 24 - 9}H` : 'TRIGGER:PT9H', 'END:VALARM'];
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hojita//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Hojita'];
  let count = 0; const [ty, tm] = parts(today);
  for (let i = 0; i <= 12; i++) {
    const v = shift({ y: ty, m: tm }, i);
    for (const x of events(v.y, v.m)) {
      if (x.k < today || (!x.only && (x.paid || !(x.amt > 0)))) continue;
      const name = x.s.name, c = x.s.cur, title = x.only ? `Termina la promo de ${name}` : `Cobro de ${name}: ${money(x.amt, c)}`;
      const note = x.end ? `Desde este día pagas ${money(x.full, c)}. Si no la quieres, cancélala antes.` : x.others.length ? `Tu parte: ${money(x.mine, c)}.` : x.s.pay ? `Se paga con ${x.s.pay}.` : '';
      out.push('BEGIN:VEVENT', `UID:${x.s.id}-${flat(x.k)}${x.only ? '-fin' : ''}@hojita`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${flat(x.k)}`, `DTEND;VALUE=DATE:${flat(after(x.k))}`,
        `SUMMARY:${esc(title)}`, ...(note ? [`DESCRIPTION:${esc(note)}`] : []), 'TRANSP:TRANSPARENT', ...alarm(x.end ? Math.max(2, state.warn) : state.warn, title), 'END:VEVENT');
      count++;
    }
  }
  out.push('END:VCALENDAR');
  return { count, text: out.map(fold).join('\r\n') + '\r\n' };
}
async function sendCalendar() {
  const { count, text } = calendarFile();
  if (!count) return toast('No hay cobros pendientes para avisar');
  await deliver('hojita-cobros.ics', text, 'text/calendar');
}
/* En el celular abre el menú de compartir; en la laptop descarga el archivo */
async function deliver(name, text, type) {
  const blob = new Blob([text], { type });
  try {
    const f = new File([blob], name, { type });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
