/* Assistente a dettatura: capisce frasi fisse e prepara le modifiche. Non salva niente da solo e non usa internet. */
(function (root) {
  const NUM = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18, diciannove: 19, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70, ottanta: 80, novanta: 90, cento: 100, duecento: 200, trecento: 300, quattrocento: 400, cinquecento: 500 };
  const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const SPECIES = [['Cane', /^can[ei]$/], ['Gatto', /^gatt[oi]$/], ['Coniglio', /^conigli[o]?$/], ['Altro', /^(criceti?|criceto|porcellin[oi]|pappagall[oi]|uccellin[oi]|tartarug[ae]|furett[oi]|pesc[ei]|animal[ei])$/]];
  const pad = (n) => String(n).padStart(2, '0');

  // "trecento settanta" -> 370, "venti" -> 20, "ventitre" -> 23
  function wordsToNumbers(t) {
    t = t.replace(/\b(venti|trenta|quaranta|cinquanta|sessanta|settanta|ottanta|novanta)(uno|due|tre|tré|quattro|cinque|sei|sette|otto|nove)\b/g, (m, a, b) => String(NUM[a] + NUM[b === 'tré' ? 'tre' : b]));
    t = t.replace(/\b(vent|trent|quarant|cinquant|sessant|settant|ottant|novant)(uno|otto)\b/g, (m, a, b) => String(NUM[a + (a === 'vent' ? 'i' : 'a')] + NUM[b]));
    t = t.replace(/\b(duecento|trecento|quattrocento|cinquecento|cento)\s*(e\s+)?(\d+|venti|trenta|quaranta|cinquanta|sessanta|settanta|ottanta|novanta|dieci|uno|due|tre|quattro|cinque|sei|sette|otto|nove)\b/g, (m, a, e, b) => {
      const x = NUM[a], y = /^\d+$/.test(b) ? +b : NUM[b];
      return x >= 100 && y < 100 ? String(x + y) : m;
    });
    return t.replace(/\b(uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|tredici|quattordici|quindici|sedici|diciassette|diciotto|diciannove|venti|trenta|quaranta|cinquanta|sessanta|settanta|ottanta|novanta|cento|duecento|trecento|quattrocento|cinquecento)\b/g, (w) => String(NUM[w]));
  }
  function norm(t) {
    return wordsToNumbers(String(t || '').toLowerCase().replace(/[€]/g, ' euro ').replace(/\s+/g, ' ').replace(/[.!?;]/g, ',').trim())
      .replace(/\bun\b/g, '1');
  }

  function guessYear(m, d, today, after) {
    const ty = +today.slice(0, 4); let s = `${ty}-${pad(m)}-${pad(d)}`;
    const ref = after || today;
    if (after ? s < after : s < addDaysStr(today, -30)) s = `${ty + 1}-${pad(m)}-${pad(d)}`;
    if (after && s < ref) s = `${+s.slice(0, 4) + 1}${s.slice(4)}`;
    return s;
  }
  function addDaysStr(s, n) { const [y, m, d] = s.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d + n)); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; }
  const MON = `(${MONTHS.join('|')})`;
  function parseDates(t, today) {
    let m = t.match(new RegExp(`\\bdal(?:l')?\\s*(\\d{1,2})\\s*(?:${MON})?\\s*(?:al(?:l')?|fino al)\\s*(\\d{1,2})\\s*${MON}?`));
    if (m) {
      const d1 = +m[1], d2 = +m[3]; let mo2 = m[4] ? MONTHS.indexOf(m[4]) + 1 : null; let mo1 = m[2] ? MONTHS.indexOf(m[2]) + 1 : mo2;
      if (!mo1 && !mo2) { mo1 = mo2 = +today.slice(5, 7); }
      if (!mo2) mo2 = mo1;
      const from = guessYear(mo1, d1, today), to = guessYear(mo2, d2, today, from);
      return { from, to };
    }
    m = t.match(/\bdal(?:l')?\s*(\d{1,2})[\/\-](\d{1,2})\s*al(?:l')?\s*(\d{1,2})[\/\-](\d{1,2})/);
    if (m) { const from = guessYear(+m[2], +m[1], today); return { from, to: guessYear(+m[4], +m[3], today, from) }; }
    m = t.match(new RegExp(`\\b(?:il|per il|solo il)\\s*(\\d{1,2})\\s*${MON}`));
    if (m) { const d = guessYear(MONTHS.indexOf(m[2]) + 1, +m[1], today); return { from: d, to: d }; }
    if (/\bdomani\b/.test(t)) { const d = addDaysStr(today, 1); return { from: d, to: d }; }
    if (/\boggi\b/.test(t)) return { from: today, to: today };
    return null;
  }
  function parseAnimals(t) {
    const out = []; const re = /\b(\d+)\s+([a-zà-ù']+)/g; let m;
    while ((m = re.exec(t))) {
      const w = m[2]; const sp = SPECIES.find(([, r]) => r.test(w));
      if (sp && +m[1] < 20) for (let i = 0; i < +m[1]; i++) out.push({ species: sp[0] });
    }
    // nomi: "di nome Rex" / "si chiama Rex" / "chiamati Bunny e Fiocco"
    const nm = t.match(/\b(?:di nome|si chiama(?:no)?|chiamat[oiae])\s+([a-zà-ù' ,]+?)\s*(?:$|,?\s*\b(?:dal|da|il|con|telefono|numero|cellulare|alle|in macchina|a piedi|abita|indirizzo)\b)/);
    if (nm) nm[1].replace(/,+$/, '').split(/\s*(?:,| e )\s*/).filter(Boolean).forEach((n, i) => { if (!out[i]) out[i] = { species: 'Cane' }; out[i].name = n.replace(/\b\w/g, (c) => c.toUpperCase()); });
    return out;
  }
  function parseTimes(t) {
    const out = []; const re = /\b(?:alle|all'|ore)\s*(\d{1,2})(?:[:.,]\s*(\d{2})|\s+e\s+(mezza|un quarto|\d{2}))?/g; let m;
    while ((m = re.exec(t))) { let mm = m[2] || (m[3] === 'mezza' ? '30' : m[3] === 'un quarto' ? '15' : m[3]) || '00'; if (+m[1] < 24) out.push(`${pad(+m[1])}:${pad(+mm)}`); }
    // "alle 9 e alle 18" è già preso; "alle 9 e 18" -> ambiguo, lo lasciamo come 9:18 solo se < 60
    return out;
  }
  function parseMoney(t, words) { const m = t.match(new RegExp(`\\b(?:${words})\\s*(?:di|da)?\\s*(\\d+(?:[.,]\\d+)?)`)); return m ? Number(m[1].replace(',', '.')) : null; }
  function parsePhone(t) { const m = t.match(/\b(?:telefono|numero|cellulare)\s*(?:è|e)?\s*([\d\s]{8,16})/); if (!m) return ''; const d = m[1].replace(/\s/g, ''); return d.length >= 9 ? d : ''; }

  function findClient(t, clients) {
    let best = null;
    for (const c of clients) {
      const n = String(c.name || '').toLowerCase().trim(); if (!n) continue;
      if (t.includes(n)) { if (!best || n.length > best.n.length) best = { c, n }; continue; }
      const parts = n.split(/\s+/);
      if (parts.length > 1 && parts.every((p) => new RegExp(`\\b${p}\\b`).test(t)) && !best) best = { c, n };
    }
    if (best) return best.c;
    // solo il cognome o solo il nome, se è unico
    const hits = clients.filter((c) => String(c.name || '').toLowerCase().split(/\s+/).some((p) => p.length > 2 && new RegExp(`\\b${p}\\b`).test(t)));
    return hits.length === 1 ? hits[0] : null;
  }
  function newClientName(t) {
    const m = t.match(/\b(?:per|cliente|signora|signor|signore)\s+([a-zà-ù']+(?:\s+[a-zà-ù']+)?)/);
    if (!m) return '';
    const stop = /^(il|la|dal|dalla|da|un|una|\d+|nuovo|nuova|lavoro|cliente|i|gli|le|con|due|tre)$/;
    const ws = m[1].split(' ').filter((w) => !stop.test(w));
    return ws.slice(0, 2).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  function matchServices(t, settings) {
    const out = [];
    const nPass = (t.match(/\b(\d+)\s+passaggi?\b/) || [])[1];
    if (nPass) for (let i = 0; i < +nPass; i++) out.push('passaggio');
    else if (/\bpassaggio\b/.test(t)) out.push('passaggio');
    for (const s of settings.services) {
      if (s.id === 'passaggio') continue;
      const words = [s.group, s.name].filter(Boolean).join(' ').toLowerCase();
      if (/pernott/.test(words) && /\bpernott/.test(t)) out.push(s.id);
      else if (/giornata/.test(words) && /\bgiornata\b/.test(t)) out.push(s.id);
      else if (/passeggiat/.test(words) && /\bpasseggiat/.test(t)) {
        const long = /più di (1|un'?) ?ora|oltre (1|un'?) ?ora|2 ore/.test(t);
        if (long === /più di|oltre/.test(words)) out.push(s.id);
      } else if (!/pernott|giornata|passeggiat|passaggio/.test(words) && words.length > 3 && t.includes(s.name.toLowerCase())) out.push(s.id);
    }
    return out;
  }

  /* Ritorna { kind, client, newClient, ...campi, understood: [frasi] } */
  function parse(text, ctx) {
    const t = norm(text), today = ctx.today, understood = [];
    const rawPhone = String(text || '').toLowerCase().match(/\b(?:telefono|numero|cellulare)\s*(?:è|e)?\s*:?\s*((?:\+?\d[\s.-]?){8,14}\d)/);
    const r = { text: t, understood };
    const client = findClient(t, ctx.clients);
    r.client = client || null;
    const isNewJob = /\bnuov[oa]\s+lavoro\b|\blavoro nuovo\b|\bpreventivo\b/.test(t);
    const isNewClient = /\bnuov[oa]\s+client[ei]\b|\bsalva(mi)?\s+(il\s+)?cliente\b/.test(t);
    r.kind = isNewJob ? 'job' : isNewClient ? 'client' : client ? 'edit' : 'unknown';
    if (!client && (isNewJob || isNewClient)) { r.newClientName = newClientName(t); }
    r.animals = parseAnimals(t);
    r.phone = rawPhone ? rawPhone[1].replace(/\D/g, '') : parsePhone(t);
    if (r.kind === 'job') {
      r.dates = parseDates(t, today);
      r.services = matchServices(t, ctx.settings);
      r.times = parseTimes(t);
      r.travel = /\bin macchina\b|\bmacchina\b/.test(t) ? (/più di 10|oltre 10|più di dieci|lontan/.test(t) ? 'lunga' : 'breve') : /\ba piedi\b/.test(t) ? 'piedi' : null;
      r.fisso = /\bogni\s+(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|giorno)|\bfisso\b/.test(t);
    }
    // modifiche di prezzo (per lavoro nuovo o esistente)
    r.discount = parseMoney(t, 'sconto|scontare|togli(?:mi)?|meno');
    r.add = parseMoney(t, 'aggiungi(?:mi)?|metti(?:mi)? in più|in più|più');
    if (r.add != null && /\bpiù di 10|oltre 10/.test(t) && r.add === 10) r.add = null;
    r.price = parseMoney(t, 'prezzo(?: finale)?|totale|concordato|fallo a|fammelo a|a');
    if (r.price != null && !/\beuro\b|prezzo|totale|concordato|fallo|fammelo/.test(t)) r.price = null;
    if (r.price != null && (r.price === r.discount || r.price === r.add)) r.price = null;
    if (r.price != null && r.price < 20 && !/prezzo|totale|concordato/.test(t)) r.price = null; // "a 1 cane", "a 10 minuti"...
    r.holiday = /festiv|natale|capodanno|santo stefano/.test(t) ? (/\b(togli|senza|niente|non (applicare|mettere)|levami|leva)\b/.test(t) ? false : (/\b(applica|metti|aggiungi|con|maggiorazione|è (un )?(giorno )?festivo)\b/.test(t) ? true : null)) : null;
    r.paid = /\bha pagato\b|\bpagato\b|\bsaldato\b/.test(t) && !/non ha pagato|da pagare/.test(t) ? true : /non ha pagato|da pagare/.test(t) ? false : null;
    r.deposit = parseMoney(t, 'acconto');
    r.note = (t.match(/\bnota[:]?\s+(.+)$/) || [])[1] || '';
    return r;
  }
  const V = { parse, norm, parseDates, parseAnimals, parseTimes, wordsToNumbers };
  if (typeof module !== 'undefined' && module.exports) module.exports = V; else root.V = V;
})(this);
