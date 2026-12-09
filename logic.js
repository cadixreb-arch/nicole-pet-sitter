/* Logica pura: prezzi, festivi, date. Nessun accesso a internet. */
(function (root) {
  const pad = (n) => String(n).padStart(2, '0');
  const toStr = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return toStr(d); };
  const weekday = (s) => parse(s).getUTCDay(); // 0 = domenica

  function easter(y) { // algoritmo gregoriano anonimo
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return `${y}-${pad(month)}-${pad(day)}`;
  }
  const FIXED = ['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '11-01', '12-08', '12-25', '12-26'];
  function isHoliday(s) {
    if (FIXED.includes(s.slice(5))) return true;
    const e = easter(Number(s.slice(0, 4)));
    return s === e || s === addDays(e, 1);
  }
  function datesBetween(from, to) {
    const out = []; if (!from || !to || from > to) return out;
    for (let s = from; s <= to; s = addDays(s, 1)) out.push(s);
    return out;
  }
  const round5 = (x, step = 5) => Math.round((x + 1e-9) / step) * step;

  function defaultSettings() {
    return {
      services: [
        { id: 'passaggio', name: 'Passaggio', group: '', price: 15, priceLarge: null, isPass: true },
        { id: 'pass-30', name: "Mezz'ora", group: 'Passeggiata', price: 10, priceLarge: null, isPass: false },
        { id: 'pass-1h', name: '1 ora', group: 'Passeggiata', price: 10, priceLarge: null, isPass: false },
        { id: 'pass-oltre', name: 'Più di 1 ora', group: 'Passeggiata', price: 20, priceLarge: null, isPass: false },
        { id: 'giornata', name: 'Giornata intera in casa', group: '', price: 35, priceLarge: null, isPass: false },
        { id: 'pernotto', name: 'Pernotto', group: '', price: 45, priceLarge: null, isPass: false },
      ],
      extras: [
        { id: 'pastiglia', name: 'Terapia: pastiglia', price: 2, freePerDay: 1 },
        { id: 'sottocute', name: 'Terapia: puntura sottocutanea', price: 5 },
      ],
      travel: { piedi: 0, breve: 5, lunga: 5 },
      multiPassDiscount: 5, holidayPct: 30, roundTo: 5, extraDog: 5, regularDiscount: 5,
    };
  }
  const TRAVEL_LABEL = { piedi: 'A piedi', breve: 'In macchina fino a 10 min', lunga: 'In macchina oltre 10 min' };

  function itemsOnDay(job, date) {
    return (job.items || []).map((it, idx) => ({ ...it, idx }))
      .filter((it) => job.kind === 'fisso' || it.allDays || (it.dates || []).includes(date));
  }
  function activeItemsOn(job, date) {
    if (job.ended && date > job.ended) return [];
    if (job.kind === 'fisso') {
      if (!job.from || date < job.from) return [];
      if (!(job.weekdays || []).includes(weekday(date))) return [];
      return itemsOnDay(job, date);
    }
    if (!job.from || !job.to || date < job.from || date > job.to) return [];
    return itemsOnDay(job, date);
  }

  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

  function quote(job, client, settings) {
    const svc = Object.fromEntries(settings.services.map((s) => [s.id, s]));
    const ext = Object.fromEntries(settings.extras.map((e) => [e.id, e]));
    const dogs = (client && client.dogs) || [];
    const large = dogs.some((d) => d.size === 'Grande');
    const regularOn = !!(client && client.regular);
    const days = job.kind === 'fisso' ? ['fisso'] : datesBetween(job.from, job.to);
    const acc = {}; const add = (k, label, amount) => { acc[k] = acc[k] || { label, amount: 0, count: 0 }; acc[k].amount += amount; acc[k].count++; };
    let holidayAmount = 0, regularAmount = 0; const dayRows = [];
    for (const date of days) {
      const items = job.kind === 'fisso' ? itemsOnDay(job, date) : itemsOnDay(job, date);
      if (!items.length) continue;
      let gross = 0;
      for (const it of items) {
        const s = svc[it.serviceId]; if (!s) continue;
        const p = large && num(s.priceLarge) ? s.priceLarge : num(s.price);
        const name = s.group ? `${s.group} ${s.name.toLowerCase()}` : s.name;
        add('s:' + s.id, name, p); gross += p;
      }
      const passes = items.filter((it) => svc[it.serviceId] && svc[it.serviceId].isPass).length;
      if (passes >= 2 && num(settings.multiPassDiscount)) { add('disc', 'Sconto più passaggi', -settings.multiPassDiscount); gross -= settings.multiPassDiscount; }
      if (dogs.length > 1 && num(settings.extraDog)) { const v = (dogs.length - 1) * settings.extraDog; add('dog', `Cani in più (${dogs.length - 1})`, v); gross += v; }
      for (const e of job.extras || []) { const x = ext[e.extraId]; if (!x) continue; const v = num(x.price) * Math.max(0, (num(e.perDay) || 1) - num(x.freePerDay)); add('e:' + x.id, x.name, v); gross += v; }
      const t = num(settings.travel[job.travel]) * items.length;
      if (t) { add('travel', `Spostamento (${TRAVEL_LABEL[job.travel] || ''})`, t); gross += t; }
      const hol = date !== 'fisso' && isHoliday(date) ? gross * num(settings.holidayPct) / 100 : 0;
      holidayAmount += hol;
      if (regularOn && job.applyRegular) regularAmount += num(settings.regularDiscount) * items.length;
      dayRows.push({ date, total: gross, holiday: hol > 0 });
    }
    const lines = Object.values(acc).map((l) => ({ label: l.label, amount: l.amount, count: l.count }));
    if (regularAmount) lines.push({ label: 'Cliente fisso', amount: -regularAmount, count: 0 });
    const subtotal = lines.reduce((s, l) => s + l.amount, 0);
    const total = Math.max(0, subtotal + (job.applyHoliday !== false ? holidayAmount : 0) - num(job.manualDiscount));
    return { days: dayRows, lines, subtotal, holidayAmount, regularAmount, total, suggested: round5(total, settings.roundTo || 5) };
  }

  function visitsDone(job) {
    return new Set(Object.keys(job.done || {}).filter((k) => job.done[k]).map((k) => k.split('|')[0])).size;
  }
  function jobValue(job) { return job.kind === 'fisso' ? visitsDone(job) * num(job.finalPrice) : num(job.finalPrice); }

  const L = { easter, isHoliday, datesBetween, addDays, weekday, round5, defaultSettings, quote, activeItemsOn, itemsOnDay, visitsDone, jobValue, TRAVEL_LABEL, toStr };
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.L = L;
})(this);
