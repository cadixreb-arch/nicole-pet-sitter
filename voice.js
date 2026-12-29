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
  const FILLERS = /(^|[\s,])(ehm+|ehh*|eh|uhm+|mmm+|mh+|cioè|cioe|tipo|allora|praticamente|diciamo|vabbè|vabbe|insomma|aspetta|boh|ecco|senti|dunque|comunque|quindi|ok|okay)(?=[\s,.!?]|$)[,]?/giu;
  function cleanSpeech(raw) {
    let t = String(raw || '').replace(FILLERS, '$1').replace(FILLERS, '$1').replace(/\.{2,}|…/g, ' ').replace(/\s+/g, ' ').trim();
    const ws = t.split(' '); const out = [];
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i], n = ws[i + 1], lw = w.toLowerCase().replace(/[-,]/g, ''), ln = (n || '').toLowerCase().replace(/[-,]/g, '');
      if (!lw) continue;
      if (n && lw === ln && !/^\d+$/.test(lw)) continue;                // "bartoli bartoli"
      if (n && lw.length <= 4 && ln.length > lw.length && ln.startsWith(lw)) continue; // "bar- bartoli", "ba bartoli"
      out.push(w.replace(/-$/, ''));
    }
    return out.join(' ').replace(/^[,\s]+|[,\s]+$/g, '');
  }
  function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9; const d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  function norm(t) {
    return wordsToNumbers(String(t || '').toLowerCase().replace(/[€]/g, ' euro ').replace(/\s+/g, ' ').replace(/[.!?;]/g, ',').trim())
      .replace(/\bun\b/g, '1')
      .replace(/(\d+)\s*[°º]/g, '$1')
      .replace(/\b(dal|dall'|al|all'|il|del|dell'|fino al|e)\s*(primo|prima)\b/g, '$1 1')
      .replace(/\b(primo|prima)\s+(?=(di\s+)?(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b)/g, '1 ')
      .replace(/\bdall'\s*/g, 'dal ').replace(/\ball'\s*/g, 'al ').replace(/\bdell'\s*/g, 'del ')
      .replace(/\b(\d{1,2})\s+di\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/g, '$1 $2');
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
    m = t.match(new RegExp(`\\b(\\d{1,2})\\s*(?:-|e|al|fino al)\\s*(\\d{1,2})\\s*${MON}`));
    if (m) { const mo = MONTHS.indexOf(m[3]) + 1, from = guessYear(mo, +m[1], today); return { from, to: guessYear(mo, +m[2], today, from) }; }
    m = t.match(new RegExp(`\\b(?:il|per il|solo il|dal|del|al|in|a|giorno|di)\\s*(\\d{1,2})\\s*${MON}`)) || t.match(new RegExp(`^(\\d{1,2})\\s*${MON}`));
    if (m) { const d = guessYear(MONTHS.indexOf(m[2]) + 1, +m[1], today); return { from: d, to: d }; }
    if (/\bdopodomani\b/.test(t)) { const d = addDaysStr(today, 2); return { from: d, to: d }; }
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
    if (!nm && out.length) {
      const STOP = /^(dal|al|il|la|lo|con|alle|in|a|da|di|per|telefono|numero|cellulare|un|una|uno|e|che|sono|ha|passaggi?|giorni?|e\s)$/;
      const sw = SPECIES.map(([, r]) => r.source.replace(/^\^|\$$/g, '')).join('|');
      const mm = t.match(new RegExp(`\\b\\d+\\s+(?:${sw})\\s*[,:]?\\s*(?:che si chiamano\\s+)?([a-zà-ù']+(?:\\s*(?:,|\\be\\b)\\s*[a-zà-ù']+)*)`));
      if (mm && mm[mm.length - 1]) { const names = mm[mm.length - 1].split(/\s*(?:,|\be\b)\s*/).filter(Boolean); if (names.length === out.length && names.every((n) => !STOP.test(n) && !/^\d/.test(n))) names.forEach((n, i) => { out[i].name = n.charAt(0).toUpperCase() + n.slice(1); }); }
    }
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
    if (hits.length === 1) return hits[0];
    // nomi capiti male dal microfono (es. Bertoli/Bartoli)
    const words = t.split(/[\s,]+/).filter((w) => w.length >= 5);
    const near = clients.filter((c) => String(c.name || '').toLowerCase().split(/\s+/).some((p) => p.length >= 5 && words.some((w) => lev(w, p) <= (p.length >= 7 ? 2 : 1))));
    return near.length === 1 ? near[0] : null;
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
    text = cleanSpeech(text);
    const t = norm(text), today = ctx.today, understood = [];
    const rawPhone = String(text || '').toLowerCase().match(/\b(?:telefono|numero|cellulare)\s*(?:è|e)?\s*:?\s*((?:\+?\d[\s.-]?){8,14}\d)/);
    const r = { text: t, understood };
    const client = findClient(t, ctx.clients);
    r.client = client || null;
    const raw = String(text || '').trim();
    // DOMANDE
    const isQ = /\?\s*$/.test(raw) || /^(chi|cosa|che cosa|che|quanto|quanti|quante|quali|quale|quando|a chi|sono libera|sono disponibile|ho (dei|qualche|lavori|impegni|da|qualcosa)|dimmi|fammi vedere|mostrami|elenca|qual è|c'è|ci sono)/.test(t);
    if (isQ) {
      r.kind = 'ask'; r.dates = parseDates(t, today);
      if (/preventiv/.test(t) && /mandar|inviar|devo|fare|ancora/.test(t)) r.ask = 'preventivo';
      else if (/attesa|aspett|rispost|risposto/.test(t)) r.ask = 'attesa';
      else if (/rifiutat|detto (di )?no/.test(t)) r.ask = 'rifiutati';
      else if (/conferm/.test(t)) r.ask = 'confermati';
      else if (/guadagn|incassat|quanto ho fatto|entrat/.test(t)) r.ask = 'guadagno';
      else if (/pagar|pagato|pagat|incassare|deve(no)? (ancora )?(dei )?soldi|mi deve/.test(t)) r.ask = 'pagare';
      else if (/non ci sono|bloccat|ferie|vacanz|non sono disponibile|giorni liberi|indisponibil/.test(t)) r.ask = 'blocchi';
      else if (/liber[ao]|disponibil|posso prendere|posso fare|occupat/.test(t)) r.ask = 'libera';
      else if (client && /telefono|numero|chiamare|indirizzo|dove abita|veterinari/.test(t)) r.ask = 'contatti';
      else if (client) r.ask = 'cliente';
      else if (/settimana/.test(t)) r.ask = 'settimana';
      else if (r.dates || /oggi|domani|cosa ho|che ho|impegni|lavori ho|servizi|chi ho/.test(t)) r.ask = 'agenda';
      else r.ask = null;
      if (/questo mese|del mese/.test(t)) r.month = today.slice(0, 7);
      const mm = t.match(new RegExp(`\\b(?:a|di|in|per)\\s+${MON}`)); if (mm) { const mo = MONTHS.indexOf(mm[1]) + 1; let y = +today.slice(0, 4); if (`${y}-${pad(mo)}` > today.slice(0, 7)) y--; r.month = `${y}-${pad(mo)}`; }
      if (/mese scorso/.test(t)) { let [y, mo] = today.split('-').map(Number); mo--; if (!mo) { mo = 12; y--; } r.month = `${y}-${pad(mo)}`; }
      return r;
    }
    // GIORNI IN CUI NON CI SEI
    if (/\b(togli|cancella|elimina|leva|rimuovi)(mi)?\b.*\b(blocc|non ci sono|ferie|vacanz|giorn[oi] liber)|\bsono di nuovo disponibile|\briapri\b/.test(t)) { r.kind = 'unblock'; r.dates = parseDates(t, today); return r; }
    if (/\bnon ci sono\b|\bnon ci sarò\b|\bnon sono disponibile\b|\bnon posso lavorare\b|\bblocca(mi)?\b|\bsegna(mi)?\b.*\b(liber[oi]|ferie|vacanz|non ci sono)|\bsono in (ferie|vacanza)\b|\bvado in (ferie|vacanza)\b|\bniente lavori\b/.test(t)) {
      r.kind = 'block'; r.dates = parseDates(t, today);
      const why = raw.match(/\b(?:perché|perchè|per via|motivo)\s+(.+)$/i); r.reason = why ? why[1].replace(/^(che |di )/i, '').trim() : (/ferie|vacanz/.test(t) ? 'Ferie' : '');
      return r;
    }
    // CAMBIO NOME
    const rn = raw.match(/\b(?:cambia(?:mi)?|modifica(?:mi)?|correggi(?:mi)?|rinomina(?:mi)?)\s+(?:il\s+)?(nome e cognome|nome|cognome)?\s*(?:di|del cliente|a)?\s*.+?\s+(?:in|con)\s+([A-Za-zÀ-ÿ' ]+?)\s*[.!]?$/i);
    if (rn && client) {
      const part = (rn[1] || 'nome e cognome').toLowerCase(), nw = rn[2].trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      const old = client.name.trim().split(/\s+/);
      let name = nw.join(' ');
      if (nw.length === 1 && old.length > 1) name = part === 'nome' ? [nw[0], ...old.slice(1)].join(' ') : [...old.slice(0, -1), nw[0]].join(' ');
      r.kind = 'edit'; r.rename = name;
    }
    const isNewJob = /\bnuov[oa]\s+(lavoro|preventivo)\b|\blavoro nuovo\b|\bfa(mmi|i|re) (un )?preventivo\b/.test(t);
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
    if (r.kind === 'edit') {
      if (/\b(cambia|sposta|modifica|ha cambiato|spostato|cambiato)\w*\b.*\b(giorn|date|data|period)|\b(giorn|date)\w*\b.*\b(cambiat|spostat)|\bsposta(mi)?\b/.test(t)) r.newDates = parseDates(t, today);
      const pc = t.match(/\b(\d+)\s*passagg/) || (/passagg|mettine|fanne|solo/.test(t) && t.match(/\b(?:solo|mettine|fanne|metti)\s+(\d+)\b/));
      if (pc && /passagg|mettine|fanne/.test(t)) r.passCount = +pc[1];
      if (/ha (confermato|accettato)|\bconfermat[oa]\b|\bconferma(lo)?\b|ha detto (di )?s[iì]/.test(t)) r.status = 'confermato';
      else if (/rifiutat|ha detto (di )?no|non (lo )?vuole|non se ne fa niente|annullat|ha annullato|disdett/.test(t)) r.status = 'rifiutato';
      else if (/(ho )?mandato (il )?preventivo|preventivo mandato|inviato (il )?preventivo|aspetto (la )?rispost|in attesa/.test(t)) r.status = 'attesa';
      if (r.newDates && r.price === null) r.price = null;
    }
    return r;
  }
  const V = { parse, cleanSpeech, findClient, matchServices, parseMoney, norm, parseDates, parseAnimals, parseTimes, wordsToNumbers };
  if (typeof module !== 'undefined' && module.exports) module.exports = V; else root.V = V;
})(this);
