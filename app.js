/* App di Nicole: interfaccia. Tutti i dati restano sul telefono. */
const S = { clients: [], jobs: [], settings: null, day: null, open: {} };
let F = null; // bozza cliente
let W = null; // bozza lavoro (procedura a passi)

const $ = (sel) => document.querySelector(sel);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = (n) => (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: (Number(n) || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDay = (s, long) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('it-IT', long ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } : { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const SIZES = ['Toy', 'Piccola', 'Media', 'Grande'];
const UPDATES = { emergenze: '🚨 Solo emergenze', ognitanto: '💬 Ogni tanto', ognipassaggio: '📲 A ogni passaggio' };
const PAYMENTS = ['Da pagare', 'Acconto', 'Pagato'];
const client = (id) => S.clients.find((c) => c.id === id);
const svc = (id) => S.settings.services.find((s) => s.id === id);
const svcName = (id) => { const s = svc(id); return s ? (s.group ? `${s.group} ${s.name.toLowerCase()}` : s.name) : '(servizio eliminato)'; };
const ICON = { Cane: '🐶', Gatto: '🐱', Coniglio: '🐰', Altro: '🐾' };
const aIcon = (a) => ICON[L.speciesOf(a)] || '🐾';
const dogsText = (c) => (c?.dogs || []).map((d) => `${aIcon(d)} ${d.name || L.speciesOf(d).toLowerCase()}`).join(', ');
const animalsIcon = (c) => ((c?.dogs || []).length ? aIcon(c.dogs[0]) : '🐾');

async function load() {
  S.clients = await DB.all('clients');
  S.jobs = await DB.all('jobs');
  S.settings = (await DB.getKV('settings')) || L.defaultSettings();
  const mig = L.migrateSettings(S.settings);
  if (mig.merged) for (const j of S.jobs) { let ch = false; (j.items || []).forEach((it) => { if (it.serviceId === mig.merged.from) { it.serviceId = mig.merged.to; ch = true; } }); if (ch) await DB.put('jobs', j); }
  await DB.setKV('settings', S.settings);
  S.day = todayStr(); S.month = todayStr().slice(0, 7); S.lastBackup = await DB.getKV('lastBackup');
  route();
}
const saveSettings = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => DB.setKV('settings', S.settings), 300); }; })();
async function saveClient(c) { await DB.put('clients', c); const i = S.clients.findIndex((x) => x.id === c.id); if (i >= 0) S.clients[i] = c; else S.clients.push(c); }
async function saveJob(j) { await DB.put('jobs', j); const i = S.jobs.findIndex((x) => x.id === j.id); if (i >= 0) S.jobs[i] = j; else S.jobs.push(j); }

function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
window.addEventListener('hashchange', route);
function route() {
  const [name, a, b] = (location.hash.slice(1) || 'oggi').split('/');
  document.querySelectorAll('.tabs a').forEach((t) => t.classList.toggle('on', t.dataset.tab === ({ cliente: 'clienti', cform: 'clienti', lavoro: 'clienti' }[name] || name)));
  document.querySelectorAll('.overlay').forEach((o) => o.remove());
  const v = $('#view');
  if (name === 'clienti') v.innerHTML = viewClients();
  else if (name === 'cliente') v.innerHTML = viewClient(a);
  else if (name === 'cform') { startClientForm(a); v.innerHTML = viewClientForm(); }
  else if (name === 'lavoro') { startWizard(a, b); v.innerHTML = viewWizard(); }
  else if (name === 'servizi') v.innerHTML = viewServices();
  else if (name === 'calendario') v.innerHTML = viewCalendar();
  else if (name === 'conti') v.innerHTML = viewMoney();
  else if (name === 'assistente') v.innerHTML = viewAssistant();
  else v.innerHTML = viewToday();
  window.scrollTo(0, 0);
}
const rerender = () => { const y = window.scrollY; const [name] = (location.hash.slice(1) || 'oggi').split('/'); const v = $('#view');
  if (name === 'cform') v.innerHTML = viewClientForm(); else if (name === 'lavoro') v.innerHTML = viewWizard(); else if (name === 'servizi') v.innerHTML = viewServices(); else if (name === 'cliente') v.innerHTML = viewClient(location.hash.split('/')[1]); else if (name === 'clienti') v.innerHTML = viewClients(); else if (name === 'calendario') v.innerHTML = viewCalendar(); else if (name === 'conti') v.innerHTML = viewMoney(); else if (name === 'assistente') v.innerHTML = viewAssistant(); else v.innerHTML = viewToday();
  window.scrollTo(0, y); };

/* ---------------- OGGI ---------------- */
function visitsOn(day) {
  const out = [];
  for (const j of S.jobs) {
    const c = client(j.clientId); if (!c) continue;
    for (const it of L.activeItemsOn(j, day)) out.push({ j, c, it, key: `${day}|${it.idx}` });
  }
  return out.sort((x, y) => (x.it.time || '99').localeCompare(y.it.time || '99'));
}
function viewToday() {
  const day = S.day, vis = visitsOn(day), isToday = day === todayStr();
  return `<div class="spread"><button class="btn-ghost" onclick="A.day(-1)">‹</button>
    <div style="text-align:center"><b>${isToday ? 'Oggi' : ''}</b><div>${esc(fmtDay(day, true))}${L.isHoliday(day) ? ' <span class="badge coral">festivo</span>' : ''}</div></div>
    <button class="btn-ghost" onclick="A.day(1)">›</button></div>
    ${!isToday ? `<div style="text-align:center"><button class="btn-ghost small" onclick="A.day(0)">Torna a oggi</button></div>` : ''}
    <h2>${vis.length ? vis.length + (vis.length === 1 ? ' servizio' : ' servizi') : ''}</h2>
    ${vis.length ? vis.map(({ j, c, it, key }) => { const done = j.done?.[key];
      return `<div class="card visit ${done ? 'done' : ''}"><input type="checkbox" ${done ? 'checked' : ''} onchange="A.done('${j.id}','${key}',this.checked)" aria-label="Fatto">
      <div class="time">${esc(it.time || '—')}</div>
      <div style="flex:1" onclick="go('cliente/${c.id}')"><div class="what"><b>${esc(svcName(it.serviceId))}</b> · ${esc(c.name)}</div>
      <div class="muted">${esc(dogsText(c))}${c.address ? ' · 📍 ' + esc(c.address) : ''}</div>
      ${it.note ? `<div class="muted">📝 ${esc(it.note)}</div>` : ''}
      ${c.updates ? `<span class="badge yellow">${UPDATES[c.updates]}</span>` : ''}
      ${c.phone ? `<div style="margin-top:6px"><button class="btn2 small" onclick="event.stopPropagation();A.waUpdate('${c.id}')">💬 Manda aggiornamento</button></div>` : ''}</div></div>`; }).join('')
    : `<div class="empty">Nessun servizio in questo giorno 🐾<br><br><button onclick="go('clienti')">Vai ai clienti</button></div>`}`;
}

/* ---------------- CLIENTI ---------------- */
function clientStats(c) { const js = S.jobs.filter((j) => j.clientId === c.id); return { n: js.length, tot: js.reduce((s, j) => s + L.jobValue(j), 0) }; }
function viewClients() {
  const q = (S.q || '').toLowerCase();
  const list = S.clients.filter((c) => !q || (c.name || '').toLowerCase().includes(q) || (c.dogs || []).some((d) => (d.name || '').toLowerCase().includes(q)))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return `<button class="wide" onclick="go('cform/new')">+ Nuovo cliente</button>
    <input style="margin:12px 0" placeholder="🔍 Cerca per nome del cliente o dell'animale" value="${esc(S.q || '')}" oninput="S.q=this.value;A.refreshList()">
    <div id="clist">${listHtml(list)}</div>`;
}
function listHtml(list) {
  if (!list.length) return `<div class="empty">${S.clients.length ? 'Nessun cliente trovato' : 'Ancora nessun cliente. Inizia con “Nuovo cliente”.'}</div>`;
  return list.map((c) => { const st = clientStats(c);
    return `<div class="card" onclick="go('cliente/${c.id}')"><div class="spread"><b>${esc(c.name)}</b>
    <span>${c.shop ? '<span class="badge coral">Reb\'s Pet Shop</span>' : ''}${c.regular ? '<span class="badge">fisso</span>' : ''}</span></div>
    <div class="muted">${esc(dogsText(c)) || '—'}</div><div class="muted">Lavori: ${st.n} · Totale ${euro(st.tot)}</div></div>`; }).join('');
}

function phoneIntl(p) { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.length <= 10 && d.startsWith('3')) d = '39' + d; return d; }
function photosHtml(arr, del) { return (arr || []).length ? `<div class="photos">${arr.map((p, i) => `<div class="ph"><img src="${p}" onclick="A.view(this.src)">${del ? `<button onclick="${del}(${i})">×</button>` : ''}</div>`).join('')}</div>` : ''; }
function line(label, v) { return v ? `<p><b>${label}:</b> ${esc(v).replace(/\n/g, '<br>')}</p>` : ''; }

function viewClient(id) {
  const c = client(id); if (!c) return `<div class="empty">Cliente non trovato</div>`;
  const st = clientStats(c);
  const jobs = S.jobs.filter((j) => j.clientId === id).sort((a, b) => (b.from || '').localeCompare(a.from || ''));
  return `<button class="btn-ghost" onclick="go('clienti')">‹ Clienti</button>
  <div class="card"><div class="spread"><h1 style="margin:0">${esc(c.name)}</h1><button class="btn2 small" onclick="go('cform/${c.id}')">Modifica</button></div>
    <div>${c.agreement ? '<span class="badge">✍️ Accordo firmato</span>' : '<span class="badge coral">✍️ Accordo da firmare</span>'}${c.shop ? '<span class="badge coral">Cliente Reb\'s Pet Shop</span>' : ''}${c.regular ? '<span class="badge">Cliente fisso</span>' : ''}${c.updates ? `<span class="badge yellow">${UPDATES[c.updates]}</span>` : ''}</div>
    <div class="row" style="margin-top:10px">${c.phone ? `<a class="btn small" href="tel:${esc(c.phone)}">📞 Chiama</a><a class="btn btn2 small" href="https://wa.me/${phoneIntl(c.phone)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}</div>
    <p class="muted">Lavori: <b>${st.n}</b> · Totale speso: <b>${euro(st.tot)}</b></p></div>
  <div class="card info"><h3>Contatti</h3>${line('Telefono', c.phone)}${line('Secondo numero', c.phone2)}${line('Emergenza', c.emergency)}${line('Indirizzo', c.address)}${line('Clinica / veterinario', c.vet)}</div>
  ${(c.dogs || []).map((d) => `<div class="card info dog"><h3>${aIcon(d)} ${esc(d.name || L.speciesOf(d))} <span class="badge">${esc(L.speciesOf(d))}</span>${L.speciesOf(d) === 'Cane' && d.size ? `<span class="badge">${esc(d.size)}</span>` : ''}</h3>
    ${line('Età', d.age)}${line('Razza', d.breed)}${line('Carattere', d.character)}${line('Cibo', d.food)}${line('Terapie', d.therapy)}${photosHtml(d.photos)}</div>`).join('')}
  ${c.houseNotes || c.keys || (c.housePhotos || []).length ? `<div class="card info"><h3>🏠 Casa</h3>${line('Note', c.houseNotes)}${line('Chiavi', c.keys)}${photosHtml(c.housePhotos)}</div>` : ''}
  <h2>Lavori</h2>
  <button class="wide" onclick="go('lavoro/new/${c.id}')">+ Nuovo lavoro</button><div style="height:10px"></div>
  ${jobs.map(jobCard).join('') || '<div class="empty">Nessun lavoro ancora</div>'}`;
}
function jobDates(j) { return j.kind === 'fisso' ? `Fisso: ${(j.weekdays || []).slice().sort().map((w) => WD[w]).join(', ')} dal ${fmtDay(j.from)}${j.ended ? ' al ' + fmtDay(j.ended) : ''}` : `${fmtDay(j.from)} → ${fmtDay(j.to)}`; }
function jobShort(j) { const m = {}; (j.items || []).forEach((it) => { const n = svcName(it.serviceId); m[n] = (m[n] || 0) + 1; }); return Object.entries(m).map(([n, k]) => (k > 1 ? `${k}× ` : '') + n).join(', '); }
function jobCard(j) {
  const open = S.open[j.id];
  const payBadge = `<span class="badge ${j.payment === 'Pagato' ? '' : 'coral'}">${esc(j.payment || 'Da pagare')}${j.payment === 'Acconto' && j.deposit ? ' ' + euro(j.deposit) : ''}</span>`;
  return `<div class="card job" data-job="${j.id}" onclick="A.toggle('${j.id}')"><div class="spread"><b>${esc(jobDates(j))}</b><b>${euro(j.finalPrice)}${j.kind === 'fisso' ? '/visita' : ''}</b></div>
  <div class="muted">${esc(jobShort(j))}</div>${payBadge}${j.kind === 'fisso' && !j.ended ? '<span class="badge yellow">in corso</span>' : ''}
  ${open ? `<div class="det" onclick="event.stopPropagation()">
    ${(j.items || []).map((it) => `<p>• <b>${esc(it.time || '')}</b> ${esc(svcName(it.serviceId))}${j.kind !== 'fisso' && !it.allDays ? ` <span class="muted">(${(it.dates || []).map((d) => fmtDay(d)).join(', ')})</span>` : ''}${it.note ? `<br><span class="muted">📝 ${esc(it.note)}</span>` : ''}</p>`).join('')}
    ${(j.extras || []).map((e) => { const x = S.settings.extras.find((y) => y.id === e.extraId); return `<p>+ ${esc(x ? x.name : 'extra')} ×${e.perDay || 1} al giorno${e.note ? `<br><span class="muted">📝 ${esc(e.note)}</span>` : ''}</p>`; }).join('')}
    <p class="muted">${esc(L.TRAVEL_LABEL[j.travel] || '')}${j.kind === 'fisso' ? ` · Visite fatte: ${L.visitsDone(j)} · Totale ${euro(L.jobValue(j))}` : ''}</p>
    ${j.notes ? `<p>📝 ${esc(j.notes)}</p>` : ''}
    <p class="muted">Salvato il ${new Date(j.createdAt).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}</p>
    <div class="row"><button class="small" onclick="go('lavoro/${j.id}')">Modifica</button>${client(j.clientId)?.phone ? `<button class="small btn2" onclick="A.waQuote('${j.id}')">💬 Preventivo</button>` : ''}<button class="small btn2" onclick="go('lavoro/copy/${j.id}')">Ripeti lavoro</button>
    ${j.kind === 'fisso' && !j.ended ? `<button class="small btn2" onclick="A.endJob('${j.id}')">Termina</button>` : ''}
    <button class="small btn-danger" onclick="A.delJob('${j.id}')">Elimina</button></div></div>` : ''}</div>`;
}

/* ---------------- FORM CLIENTE ---------------- */
function startClientForm(id) {
  if (F && F._for === id) return;
  const c = id !== 'new' && client(id);
  F = c ? JSON.parse(JSON.stringify(c)) : { id: uid(), name: '', phone: '', phone2: '', emergency: '', address: '', vet: '', shop: false, regular: false, updates: '', houseNotes: '', keys: '', housePhotos: [], dogs: [newDog()], createdAt: Date.now() };
  F._for = id;
}
function newDog() { return { id: uid(), species: 'Cane', name: '', age: '', size: '', breed: '', character: '', food: '', therapy: '', photos: [] }; }
const inp = (label, key, ph = '', type = 'text') => `<label>${label}</label><input type="${type}" value="${esc(F[key])}" placeholder="${esc(ph)}" oninput="F.${key}=this.value">`;
const ta = (label, key, ph = '') => `<label>${label}</label><textarea placeholder="${esc(ph)}" oninput="F.${key}=this.value">${esc(F[key])}</textarea>`;
function viewClientForm() {
  const isNew = F._for === 'new';
  return `<button class="btn-ghost" onclick="A.cancelClient()">‹ Annulla</button><h1>${isNew ? 'Nuovo cliente' : 'Modifica cliente'}</h1>
  <div class="card"><h3>Proprietario</h3>${inp('Nome e cognome *', 'name', 'es. Maria Rossi')}${inp('Telefono', 'phone', '', 'tel')}${inp('Secondo numero (se non risponde)', 'phone2', '', 'tel')}
  ${inp('Contatto di emergenza', 'emergency', 'nome e numero')}${inp('Indirizzo', 'address')}${inp('Clinica H24 / veterinario di fiducia', 'vet', 'nome e numero')}
  <label class="toggle"><input type="checkbox" ${F.shop ? 'checked' : ''} onchange="F.shop=this.checked"> Cliente di Reb's Pet Shop</label>
  <label class="toggle"><input type="checkbox" ${F.agreement ? 'checked' : ''} onchange="F.agreement=this.checked"> Accordo / scarico di responsabilità firmato</label>
  <label class="toggle"><input type="checkbox" ${F.regular ? 'checked' : ''} onchange="F.regular=this.checked"> Cliente fisso (sconto ${euro(S.settings.regularDiscount)} a servizio)</label>
  <label>Come vuole essere aggiornato?</label><div class="choices">${Object.entries(UPDATES).map(([k, v]) => `<button class="choice ${F.updates === k ? 'on' : ''}" onclick="F.updates=F.updates==='${k}'?'':'${k}';A.re()">${v}</button>`).join('')}</div></div>
  ${F.dogs.map((d, i) => `<div class="card dog"><div class="spread"><h3>${aIcon(d)} Animale ${i + 1}</h3>${F.dogs.length > 1 ? `<button class="btn-ghost small" onclick="A.delDog(${i})">Rimuovi</button>` : ''}</div>
    <label>Che animale è?</label><div class="choices">${L.SPECIES.map((s) => `<button class="choice ${L.speciesOf(d) === s ? 'on' : ''}" onclick="F.dogs[${i}].species='${s}';A.re()">${ICON[s]} ${s}</button>`).join('')}</div>
    <label>Nome</label><input value="${esc(d.name)}" oninput="F.dogs[${i}].name=this.value">
    <label>Età</label><input value="${esc(d.age)}" placeholder="es. 3 anni" oninput="F.dogs[${i}].age=this.value">
    ${L.speciesOf(d) === 'Cane' ? `<label>Taglia</label><div class="choices">${SIZES.map((s) => `<button class="choice ${d.size === s ? 'on' : ''}" onclick="F.dogs[${i}].size='${s}';A.re()">${s}</button>`).join('')}</div>` : ''}
    <label>Razza</label><input value="${esc(d.breed)}" placeholder="${L.speciesOf(d) === 'Altro' ? 'es. porcellino d\'India, pappagallo…' : ''}" oninput="F.dogs[${i}].breed=this.value">
    <label>Carattere / comportamento</label><textarea placeholder="es. non va d'accordo con gli altri animali, scappa se trova il cancello aperto" oninput="F.dogs[${i}].character=this.value">${esc(d.character)}</textarea>
    <label>Cibo e quantità</label><textarea placeholder="es. 80 g a pasto, fieno sempre a disposizione" oninput="F.dogs[${i}].food=this.value">${esc(d.food)}</textarea>
    <label>Terapie</label><textarea placeholder="es. mezza pastiglia la mattina nel cibo" oninput="F.dogs[${i}].therapy=this.value">${esc(d.therapy)}</textarea>
    <label>Foto</label>${photosHtml(d.photos, `A.delDogPhoto.bind(null,${i})`)}<button class="btn2 small" onclick="A.addPhoto('dog',${i})">📷 Aggiungi foto</button></div>`).join('')}
  <button class="btn2 wide" onclick="F.dogs.push(newDog());A.re()">+ Aggiungi un altro animale</button>
  <div class="card" style="margin-top:10px"><h3>🏠 Casa</h3>${ta('Note sulla casa', 'houseNotes', 'es. il cancello si chiude male, i guinzagli sono nel cassetto dell\'ingresso')}
  ${ta('Chiavi', 'keys', 'es. ricevute il 20/12, da riconsegnare nella cassetta della posta')}
  <label>Foto della casa</label>${photosHtml(F.housePhotos, 'A.delHousePhoto')}<button class="btn2 small" onclick="A.addPhoto('house')">📷 Aggiungi foto</button></div>
  <div class="sticky-actions"><button onclick="A.saveClient()">Salva cliente</button></div>
  ${!isNew ? `<button class="btn-danger wide" style="margin-top:20px" onclick="A.delClient()">Elimina cliente</button>` : ''}`;
}

/* ---------------- NUOVO LAVORO A PASSI ---------------- */
const STEPS = ['Date', 'Servizi', 'Extra', 'Spostamento', 'Prezzo'];
function startWizard(a, b) {
  const key = a + '/' + (b || '');
  if (W && W._for === key) return;
  let job;
  if (a === 'new') { const c = client(b); job = blankJob(b, c); }
  else if (a === 'copy') { const src = S.jobs.find((j) => j.id === b); job = { ...JSON.parse(JSON.stringify(src)), id: uid(), from: '', to: '', done: {}, ended: null, finalPrice: null, priceTouched: false, payment: 'Da pagare', deposit: 0, createdAt: Date.now() };
    job.items.forEach((it) => { it.allDays = true; it.dates = []; }); }
  else job = JSON.parse(JSON.stringify(S.jobs.find((j) => j.id === a)));
  W = { _for: key, job, step: 0, panel: null, xpanel: null, isNew: a !== 'new' && a !== 'copy' ? false : true };
}
function blankJob(clientId, c) { return { id: uid(), clientId, kind: 'periodo', from: '', to: '', weekdays: [], items: [], extras: [], travel: 'piedi', applyHoliday: !(c && c.regular), applyRegular: true, manualDiscount: 0, finalPrice: null, priceTouched: false, payment: 'Da pagare', deposit: 0, notes: '', done: {}, ended: null, createdAt: Date.now() }; }
function jobDays(j) { return j.kind === 'periodo' ? L.datesBetween(j.from, j.to) : []; }

function viewWizard() {
  const j = W.job, c = client(j.clientId);
  return `<button class="btn-ghost" onclick="A.cancelJob()">‹ Annulla</button>
  <h1>${W.isNew ? 'Nuovo lavoro' : 'Modifica lavoro'} · ${esc(c?.name || '')}</h1>
  <div class="steps">${STEPS.map((s, i) => `<button class="${W.step === i ? 'on' : ''}" onclick="A.step(${i})">${i + 1}. ${s}</button>`).join('')}</div>
  <div class="card">${[stepDates, stepServices, stepExtras, stepTravel, stepPrice][W.step]()}</div>
  <div class="sticky-actions">${W.step > 0 ? `<button class="btn2" onclick="A.step(${W.step - 1})">Indietro</button>` : ''}
  ${W.step < 4 ? `<button onclick="A.step(${W.step + 1})">Avanti</button>` : `<button class="btn-coral" onclick="A.saveJob()">Salva lavoro</button>`}</div>`;
}
function stepDates() {
  const j = W.job, days = jobDays(j), hol = days.filter(L.isHoliday);
  return `<h3>Che tipo di lavoro?</h3><div class="choices">
    <button class="choice ${j.kind === 'periodo' ? 'on' : ''}" onclick="W.job.kind='periodo';A.re()">📆 Dal… al…</button>
    <button class="choice ${j.kind === 'fisso' ? 'on' : ''}" onclick="W.job.kind='fisso';A.re()">🔁 Fisso (senza data di fine)</button></div>
  ${j.kind === 'periodo' ? `<div class="row"><div style="flex:1"><label>Dal</label><input type="date" value="${j.from}" onchange="A.setFrom(this.value)"></div>
    <div style="flex:1"><label>Al</label><input type="date" value="${j.to}" onchange="W.job.to=this.value;A.re()"></div></div>
    ${days.length ? `<p class="muted">${days.length} ${days.length === 1 ? 'giorno' : 'giorni'}${hol.length ? ` · festivi: ${hol.map((d) => fmtDay(d)).join(', ')}` : ''}</p>` : j.from && j.to ? `<p style="color:#b5443a">La data “al” deve venire dopo la data “dal”.</p>` : ''}`
  : `<label>Dal giorno</label><input type="date" value="${j.from}" onchange="W.job.from=this.value;A.re()">
    <label>In quali giorni della settimana?</label><div class="choices">${[1, 2, 3, 4, 5, 6, 0].map((w) => `<button class="choice ${j.weekdays.includes(w) ? 'on' : ''}" onclick="A.wd(${w})">${WD[w]}</button>`).join('')}</div>
    <p class="muted">Il prezzo che decidi alla fine vale per ogni visita. Nella schermata Oggi comparirà nei giorni scelti.</p>`}`;
}
function stepServices() {
  const j = W.job, p = W.panel;
  const list = j.items.map((it, i) => `<div class="card" style="background:var(--cream)"><div class="spread"><div><b>${esc(it.time || '—')}</b> ${esc(svcName(it.serviceId))}
    ${j.kind === 'periodo' && !it.allDays ? `<div class="muted">Solo: ${(it.dates || []).map((d) => fmtDay(d)).join(', ')}</div>` : ''}${it.note ? `<div class="muted">📝 ${esc(it.note)}</div>` : ''}</div>
    <div><button class="btn-ghost small" onclick="A.editItem(${i})">Modifica</button><button class="btn-ghost small" onclick="A.delItem(${i})">✕</button></div></div></div>`).join('');
  if (!p) return `<h3>Servizi del giorno</h3>${list || '<p class="muted">Nessun servizio ancora.</p>'}
    <button class="wide" onclick="A.newItem()">+ ${j.items.length ? 'Aggiungi un altro servizio' : 'Aggiungi servizio'}</button>`;
  const groups = []; S.settings.services.forEach((s) => { const g = s.group || ''; if (g && !groups.includes(g)) groups.push(g); });
  const top = S.settings.services.filter((s) => !s.group);
  const days = jobDays(j);
  return `<h3>${p.editIdx != null ? 'Modifica servizio' : 'Che servizio?'}</h3>
    <div class="choices">${top.map((s) => `<button class="choice ${p.serviceId === s.id ? 'on' : ''}" onclick="W.panel.serviceId='${s.id}';W.panel.group='';A.re()">${esc(s.name)}</button>`).join('')}
    ${groups.map((g) => `<button class="choice ${p.group === g ? 'on' : ''}" onclick="W.panel.group='${esc(g)}';W.panel.serviceId='';A.re()">${esc(g)}</button>`).join('')}</div>
    ${p.group ? `<label>Quanto dura?</label><div class="choices">${S.settings.services.filter((s) => s.group === p.group).map((s) => `<button class="choice ${p.serviceId === s.id ? 'on' : ''}" onclick="W.panel.serviceId='${s.id}';A.re()">${esc(s.name)}</button>`).join('')}</div>` : ''}
    <label>A che ora?</label><input type="time" value="${esc(p.time)}" onchange="W.panel.time=this.value">
    <label>Note</label><textarea placeholder="es. solo compagnia e gioco, 1 ora" oninput="W.panel.note=this.value">${esc(p.note)}</textarea>
    ${j.kind === 'periodo' && days.length > 1 ? `<label class="toggle"><input type="checkbox" ${p.allDays ? 'checked' : ''} onchange="W.panel.allDays=this.checked;A.re()"> Tutti i giorni</label>
      ${!p.allDays ? `<div class="choices">${days.map((d) => `<button class="choice small ${p.dates.includes(d) ? 'on' : ''}" onclick="A.pDate('${d}')">${fmtDay(d)}</button>`).join('')}</div>` : ''}` : ''}
    <div class="row" style="margin-top:12px"><button class="btn2" onclick="W.panel=null;A.re()">Annulla</button><button onclick="A.addItem()">${p.editIdx != null ? 'Salva servizio' : 'Aggiungi'}</button></div>`;
}
function stepExtras() {
  const j = W.job, p = W.xpanel;
  const list = j.extras.map((e, i) => { const x = S.settings.extras.find((y) => y.id === e.extraId);
    return `<div class="card" style="background:var(--cream)"><div class="spread"><div><b>${esc(x ? x.name : 'extra')}</b> ×${e.perDay || 1} al giorno${e.note ? `<div class="muted">📝 ${esc(e.note)}</div>` : ''}</div><button class="btn-ghost small" onclick="W.job.extras.splice(${i},1);A.re()">✕</button></div></div>`; }).join('');
  if (!p) return `<h3>Servizi in più</h3><p class="muted">Per esempio terapie blande. Se non servono, vai avanti.</p>${list}<button class="btn2 wide" onclick="W.xpanel={extraId:'',perDay:1,note:''};A.re()">+ Aggiungi servizio in più</button>`;
  return `<h3>Quale?</h3><div class="choices">${S.settings.extras.map((x) => `<button class="choice ${p.extraId === x.id ? 'on' : ''}" onclick="W.xpanel.extraId='${x.id}';A.re()">${esc(x.name)}</button>`).join('')}</div>
    <label>Quante volte al giorno?</label><input type="number" min="1" value="${p.perDay}" oninput="W.xpanel.perDay=Number(this.value)||1">
    <label>Note</label><textarea placeholder="es. mezza pastiglia nel cibo della sera" oninput="W.xpanel.note=this.value">${esc(p.note)}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn2" onclick="W.xpanel=null;A.re()">Annulla</button><button onclick="A.addExtra()">Aggiungi</button></div>`;
}
function stepTravel() {
  return `<h3>Come ci arrivi?</h3><div class="choices">${Object.entries(L.TRAVEL_LABEL).map(([k, v]) => `<button class="choice ${W.job.travel === k ? 'on' : ''}" onclick="W.job.travel='${k}';A.re()">${k === 'piedi' ? '🚶' : '🚗'} ${v}</button>`).join('')}</div>
  <p class="muted">I prezzi dello spostamento si cambiano in “I miei servizi”.</p>`;
}
function quoteHtml() {
  const j = W.job, c = client(j.clientId), q = L.quote(j, c, S.settings);
  if (!j.priceTouched) j.finalPrice = q.suggested;
  return `${q.lines.map((l) => `<div class="price-line ${l.amount < 0 ? 'neg' : ''}"><span>${esc(l.label)}${l.count > 1 ? ` <span class="muted">×${l.count}</span>` : ''}</span><span>${euro(l.amount)}</span></div>`).join('') || '<p class="muted">Aggiungi almeno un servizio.</p>'}
    <div class="price-line" style="border-top:1px solid var(--line);margin-top:4px"><span>Subtotale</span><span>${euro(q.subtotal)}</span></div>
    ${q.holidayAmount ? `<div class="price-line"><span>Festivi (+${S.settings.holidayPct}% su ${q.days.filter((d) => d.holiday).map((d) => fmtDay(d.date)).join(', ')})</span><span>+${euro(q.holidayAmount)}</span></div>` : ''}
    ${j.manualDiscount ? `<div class="price-line neg"><span>Sconto</span><span>−${euro(j.manualDiscount)}</span></div>` : ''}
    <div class="price-line"><span>Totale calcolato</span><span>${euro(q.total)}</span></div>
    <p class="muted">Arrotondato ai ${S.settings.roundTo} €: <b>${euro(q.suggested)}</b>${j.kind === 'fisso' ? ' a visita' : ''}</p>`;
}
function stepPrice() {
  const j = W.job, c = client(j.clientId), q = L.quote(j, c, S.settings);
  return `<h3>Riepilogo prezzo</h3><div id="quote">${quoteHtml()}</div>
    ${q.holidayAmount || j.applyHoliday === false ? `<label class="toggle"><input type="checkbox" ${j.applyHoliday !== false ? 'checked' : ''} onchange="W.job.applyHoliday=this.checked;A.re()"> Applica la maggiorazione festivi${c?.regular ? ' <span class="muted">(di solito no per i clienti fissi)</span>' : ''}</label>` : ''}
    ${(c?.dogs || []).length > 1 ? `<label class="toggle"><input type="checkbox" ${j.applyExtraAnimals !== false ? 'checked' : ''} onchange="W.job.applyExtraAnimals=this.checked;A.re()"> Applica il supplemento per gli animali in più</label>` : ''}
    ${c?.regular ? `<label class="toggle"><input type="checkbox" ${j.applyRegular ? 'checked' : ''} onchange="W.job.applyRegular=this.checked;A.re()"> Applica lo sconto cliente fisso</label>` : ''}
    <label>Sconto a voce (€)</label><input type="number" min="0" step="1" value="${j.manualDiscount || ''}" placeholder="0" oninput="W.job.manualDiscount=Number(this.value)||0;A.refreshQuote()">
    <label>Prezzo concordato${j.kind === 'fisso' ? ' (a visita)' : ''} (€)</label>
    <div class="row"><input id="final" type="number" min="0" step="1" style="flex:1" value="${j.finalPrice ?? ''}" oninput="W.job.finalPrice=Number(this.value)||0;W.job.priceTouched=true">
    ${j.priceTouched ? `<button class="btn2 small" onclick="W.job.priceTouched=false;A.re()">Usa calcolato</button>` : ''}</div>
    <label>Pagamento</label><div class="choices">${PAYMENTS.map((p) => `<button class="choice ${j.payment === p ? 'on' : ''}" onclick="W.job.payment='${p}';A.re()">${p}</button>`).join('')}</div>
    ${j.payment === 'Acconto' ? `<label>Acconto ricevuto (€)</label><input type="number" min="0" value="${j.deposit || ''}" oninput="W.job.deposit=Number(this.value)||0">` : ''}
    <label>Note sul lavoro</label><textarea oninput="W.job.notes=this.value">${esc(j.notes)}</textarea>
    ${c?.phone ? `<button class="btn2 wide" style="margin-top:14px" onclick="A.waQuote()">💬 Prepara il preventivo per WhatsApp</button>` : `<p class="muted">Per mandare il preventivo su WhatsApp, aggiungi il telefono del cliente.</p>`}`;
}

/* ---------------- I MIEI SERVIZI ---------------- */
function viewServices() {
  const st = S.settings;
  const num = (path, v) => `<input type="number" min="0" step="0.5" value="${v ?? ''}" placeholder="—" oninput="A.set('${path}',this.value)">`;
  return `<h1>I miei servizi</h1><p class="muted">Qui decidi nomi e prezzi. Puoi aggiungere tutti i servizi che vuoi: li ritrovi poi in ogni nuovo lavoro.</p>
  ${st.services.map((s, i) => `<div class="card"><label>Nome</label><input value="${esc(s.name)}" oninput="A.set('services.${i}.name',this.value,true)">
    <label>Gruppo (facoltativo)</label><input value="${esc(s.group)}" placeholder="es. Passeggiata" oninput="A.set('services.${i}.group',this.value,true)">
    <div class="row"><div style="flex:1"><label>Prezzo (€)</label>${num(`services.${i}.price`, s.price)}</div><div style="flex:1"><label>Se c'è un cane grande (€)</label>${num(`services.${i}.priceLarge`, s.priceLarge)}</div></div>
    <label class="toggle"><input type="checkbox" ${s.isPass ? 'checked' : ''} onchange="A.set('services.${i}.isPass',this.checked,true)"> Conta come passaggio (per lo sconto)</label>
    <button class="btn-ghost small" onclick="A.delSvc(${i})">Elimina servizio</button></div>`).join('')}
  <button class="btn2 wide" onclick="A.addSvc()">+ Aggiungi servizio</button>
  <h2>Servizi in più</h2>
  ${st.extras.map((x, i) => `<div class="card"><div class="row"><input style="flex:2" value="${esc(x.name)}" oninput="A.set('extras.${i}.name',this.value,true)"><div style="flex:1">${num(`extras.${i}.price`, x.price)}</div><div style="flex:1"><span class="muted">gratis al giorno</span>${num(`extras.${i}.freePerDay`, x.freePerDay)}</div><button class="btn-ghost small" onclick="A.delExtra(${i})">✕</button></div></div>`).join('')}
  <button class="btn2 wide" onclick="A.addExtraSvc()">+ Aggiungi servizio in più</button>
  <h2>Spostamento (a passaggio)</h2><div class="card">${Object.keys(L.TRAVEL_LABEL).map((k) => `<div class="spread"><span>${L.TRAVEL_LABEL[k]}</span><div style="width:110px">${num(`travel.${k}`, st.travel[k])}</div></div>`).join('')}</div>
  <h2>Regole</h2><div class="card">
    <label>Sconto con 2 o più passaggi nello stesso giorno (€ al giorno)</label>${num('multiPassDiscount', st.multiPassDiscount)}
    <label>Cane in più (€ al giorno per ogni cane in più)</label>${num('extraDog', st.extraDog)}
    <label>Gatto, coniglio o altro animale in più (€ al giorno)</label>${num('extraSmall', st.extraSmall)}
    <label>Sconto cliente fisso (€ a servizio)</label>${num('regularDiscount', st.regularDiscount)}
    <label>Maggiorazione festivi (%)</label>${num('holidayPct', st.holidayPct)}
    <label>Arrotonda il prezzo a (€)</label>${num('roundTo', st.roundTo)}</div>
  <h2>Copia dei dati</h2><div class="card">
    <p class="muted">I dati restano solo su questo telefono. Se cancelli i dati di Chrome o disinstalli l'app, si perdono. Ogni tanto salva una copia: finisce nella cartella Download del telefono. Dentro ci sono i dati dei clienti, quindi non caricarla su internet e non mandarla a nessuno.</p>
    ${S.lastBackup ? `<p class="muted">Ultima copia: ${new Date(S.lastBackup).toLocaleDateString('it-IT')}</p>` : ''}
    <button class="wide" onclick="A.backup()">💾 Salva una copia</button><div style="height:8px"></div>
    <button class="btn2 wide" onclick="A.restore()">📂 Ripristina da una copia</button></div>`;
}


/* ---------------- CALENDARIO ---------------- */
const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const fmtMonth = (m) => { const [y, mm] = m.split('-').map(Number); return `${MONTHS[mm - 1]} ${y}`; };
const shiftMonth = (m, n) => { let [y, mm] = m.split('-').map(Number); mm += n; while (mm < 1) { mm += 12; y--; } while (mm > 12) { mm -= 12; y++; } return `${y}-${String(mm).padStart(2, '0')}`; };
const daysInMonth = (m) => { const [y, mm] = m.split('-').map(Number); return new Date(Date.UTC(y, mm, 0)).getUTCDate(); };
function viewCalendar() {
  const m = S.month, first = `${m}-01`, n = daysInMonth(m), lead = (L.weekday(first) + 6) % 7, today = todayStr();
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<div></div>';
  for (let d = 1; d <= n; d++) {
    const day = `${m}-${String(d).padStart(2, '0')}`, k = visitsOn(day).length;
    cells += `<button class="cal-day ${k ? 'busy' : ''} ${L.isHoliday(day) || L.weekday(day) === 0 ? 'hol' : ''} ${day === today ? 'today' : ''} ${day === S.calSel ? 'sel' : ''}" onclick="S.calSel='${day}';A.re();setTimeout(()=>document.getElementById('calday')?.scrollIntoView({behavior:'smooth'}),50)">
      <span>${d}</span>${k ? `<b>${k}</b>` : ''}</button>`;
  }
  return `<div class="spread"><button class="btn-ghost" onclick="A.month(-1)">‹</button><h1 style="margin:0">${fmtMonth(m)}</h1><button class="btn-ghost" onclick="A.month(1)">›</button></div>
  <div class="cal">${['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((w) => `<div class="cal-h">${w}</div>`).join('')}${cells}</div>
  <p class="muted">Il numero indica quanti servizi hai in quel giorno. In rosso i festivi e le domeniche. Tocca un giorno per vedere orari e clienti.</p>
  ${S.calSel && S.calSel.startsWith(m) ? calDayHtml(S.calSel) : ''}`;
}
function calDayHtml(day) {
  const vis = visitsOn(day);
  return `<div id="calday"><h2>${esc(fmtDay(day, true))}${L.isHoliday(day) ? ' <span class="badge coral">festivo</span>' : ''}</h2>
  ${vis.length ? vis.map(({ j, c, it }) => `<div class="card visit" onclick="A.openJob('${j.id}')"><div class="time">${esc(it.time || '—')}</div>
    <div style="flex:1"><div class="what"><b>${esc(svcName(it.serviceId))}</b> · ${esc(c.name)}</div>
    <div class="muted">${esc(dogsText(c))}${c.address ? ' · 📍 ' + esc(c.address) : ''}</div>
    <div class="muted">${esc(jobDates(j))}</div></div><span class="muted">›</span></div>`).join('')
    : '<div class="empty">Giorno libero 🐾</div>'}
  <p class="muted">Tocca un servizio per aprire il lavoro.</p></div>`;
}

/* ---------------- CONTI ---------------- */
function jobMonthValue(j, m) {
  if (j.kind === 'fisso') { const days = new Set(Object.keys(j.done || {}).filter((k) => j.done[k] && k.startsWith(m)).map((k) => k.split('|')[0])); return days.size * (Number(j.finalPrice) || 0); }
  return (j.from || '').startsWith(m) ? Number(j.finalPrice) || 0 : 0;
}
function stillDue(j) { if (j.payment === 'Pagato') return 0; const v = L.jobValue(j); return Math.max(0, v - (j.payment === 'Acconto' ? Number(j.deposit) || 0 : 0)); }
function viewMoney() {
  const m = S.month;
  const rows = S.jobs.map((j) => ({ j, c: client(j.clientId), v: jobMonthValue(j, m) })).filter((r) => r.c && r.v > 0).sort((a, b) => (a.j.from || '').localeCompare(b.j.from || ''));
  const tot = rows.reduce((s, r) => s + r.v, 0);
  const paid = rows.filter((r) => r.j.payment === 'Pagato').reduce((s, r) => s + r.v, 0);
  const due = S.jobs.map((j) => ({ j, c: client(j.clientId), d: stillDue(j) })).filter((r) => r.c && r.d > 0);
  const dueTot = due.reduce((s, r) => s + r.d, 0);
  return `<div class="spread"><button class="btn-ghost" onclick="A.month(-1)">‹</button><h1 style="margin:0">${fmtMonth(m)}</h1><button class="btn-ghost" onclick="A.month(1)">›</button></div>
  <div class="card"><div class="price-line"><span>Lavori del mese</span><b>${euro(tot)}</b></div>
    <div class="price-line"><span>Di cui già pagati</span><span>${euro(paid)}</span></div>
    <p class="muted">Un lavoro “dal… al…” conta nel mese in cui inizia. Per i lavori fissi contano le visite segnate come fatte.</p></div>
  ${rows.map((r) => `<div class="card" onclick="go('cliente/${r.c.id}')"><div class="spread"><b>${esc(r.c.name)}</b><b>${euro(r.v)}</b></div>
    <div class="muted">${esc(jobDates(r.j))}</div><span class="badge ${r.j.payment === 'Pagato' ? '' : 'coral'}">${esc(r.j.payment || 'Da pagare')}</span></div>`).join('') || '<div class="empty">Nessun lavoro in questo mese</div>'}
  <h2>Da incassare (tutti i mesi): ${euro(dueTot)}</h2>
  ${due.map((r) => `<div class="card" onclick="go('cliente/${r.c.id}')"><div class="spread"><b>${esc(r.c.name)}</b><b>${euro(r.d)}</b></div>
    <div class="muted">${esc(jobDates(r.j))}${r.j.payment === 'Acconto' && r.j.deposit ? ` · acconto ricevuto ${euro(r.j.deposit)}` : ''}</div></div>`).join('') || '<div class="empty">Nessuno deve pagare 🎉</div>'}`;
}

/* ---------------- MESSAGGI WHATSAPP (si aprono, li manda Nicole) ---------------- */
const firstName = (c) => String(c?.name || '').trim().split(/\s+/)[0] || '';
const petNames = (c) => { const a = (c?.dogs || []).map((d) => d.name).filter(Boolean); return a.length ? (a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a.at(-1) : a[0]) : 'i vostri animali'; };
function quoteText(j) {
  const c = client(j.clientId), q = L.quote(j, c, S.settings), price = Number(j.finalPrice) || 0;
  const per = {}; (j.items || []).filter((it) => j.kind === 'fisso' || it.allDays).forEach((it) => { const n = svcName(it.serviceId); per[n] = (per[n] || 0) + 1; });
  const svcTxt = Object.entries(per).map(([n, k]) => n === 'Passaggio' ? `${k} ${k > 1 ? 'passaggi' : 'passaggio'} al giorno` : `${n.toLowerCase()}${k > 1 ? ` (${k} volte al giorno)` : ''}`).join(', ');
  let t = `Ciao ${firstName(c)}! Grazie mille per avermi contattata 😊\n\n`;
  if (j.kind === 'fisso') {
    t += `Per ${petNames(c)} il prezzo è di ${euro(price)} a visita (${(j.weekdays || []).slice().sort().map((w) => WD[w]).join(', ')}, a partire dal ${fmtDay(j.from, true)})${svcTxt ? `: ${svcTxt}` : ''}.`;
  } else {
    const n = L.datesBetween(j.from, j.to).length;
    const dayTxt = (d) => fmtDay(d, true).replace(/^(\S+) /, (w, x) => x + ' ');
    t += `Ecco il preventivo per ${petNames(c)}, da ${dayTxt(j.from)} a ${dayTxt(j.to)}: ${n} ${n === 1 ? 'giorno' : 'giorni'}${svcTxt ? `, ${svcTxt}` : ''}${j.travel !== 'piedi' ? ', spostamenti compresi' : ''}. `;
    t += price < q.total ? `Il totale sarebbe di ${euro(L.round5(q.total, 1))}, ma vi arrotondo a ${euro(price)}.` : `Il totale è di ${euro(price)}.`;
    const hol = q.days.filter((d) => d.holiday).map((d) => fmtDay(d.date, true).replace(/^\S+ /, ''));
    if (hol.length && j.applyHoliday === false) t += `\n\nDi solito nei giorni festivi (${hol.join(', ')}) applico una piccola maggiorazione, ma visto il periodo non l'ho messa 😊`;
  }
  t += `\n\nSe vi va bene, ci sentiamo per conoscerci e organizzarci. Per qualsiasi domanda sono qui! 🐾`;
  return t;
}
function waBox(c, text, title) {
  const d = document.createElement('div'); d.className = 'overlay';
  d.innerHTML = `<div class="card"><h3>${esc(title)} · ${esc(c.name)}</h3><p class="muted">Controlla e modifica il testo. Il messaggio non parte da solo: si apre WhatsApp e lo mandi tu.</p>
    <textarea id="watext" style="min-height:220px">${esc(text)}</textarea>
    <div class="row" style="margin-top:10px"><button class="btn2" style="flex:1" onclick="this.closest('.overlay').remove()">Chiudi</button>
    <button style="flex:1" onclick="window.open('https://wa.me/${phoneIntl(c.phone)}?text='+encodeURIComponent(document.getElementById('watext').value),'_blank');this.closest('.overlay').remove()">Apri WhatsApp</button></div></div>`;
  document.body.appendChild(d);
}


/* ---------------- ASSISTENTE A DETTATURA ---------------- */
const VA = { text: '', res: null, jobId: null, rec: null, listening: false };
const EXAMPLES = [
  'Nuovo lavoro per Giulia Verdi dal 20 dicembre al 3 gennaio, due conigli, due passaggi alle 9 e alle 18, in macchina, telefono 333 123 4567',
  'Nuovo cliente Luca Neri, due cani di nome Rex e Luna, telefono 340 111 2222',
  'Mario Rossi sconto di 5 euro',
  'Mario Rossi togli i festivi',
  'Mario Rossi prezzo finale 370 euro',
  'Anna Bianchi acconto di 50 euro  /  Anna Bianchi ha pagato',
];
const hasSpeech = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function viewAssistant() {
  return `<h1>🎤 Assistente</h1>
  <p class="muted">Detta o scrivi cosa vuoi fare. L'assistente prepara tutto, ma non salva niente finché non controlli e confermi tu.</p>
  <textarea id="vtext" style="min-height:110px" placeholder="es. Nuovo lavoro per Giulia Verdi dal 20 dicembre al 3 gennaio, due conigli…" oninput="VA.text=this.value">${esc(VA.text)}</textarea>
  <div class="row" style="margin-top:8px">
    ${hasSpeech() ? `<button class="${VA.listening ? 'btn-coral' : 'btn2'}" style="flex:1" onclick="A.listen()">${VA.listening ? '⏹ Ferma' : '🎤 Parla'}</button>` : ''}
    <button style="flex:1" onclick="A.understand()">Capisci</button></div>
  ${hasSpeech() ? '' : '<p class="muted">Per dettare, tocca il microfono della tastiera.</p>'}
  <div id="vres">${VA.res ? resultHtml(VA.res) : ''}</div>
  ${VA.res ? '' : `<h2>Cosa puoi dire</h2>${EXAMPLES.map((e) => `<div class="card muted" onclick="VA.text=${esc(JSON.stringify(e.split('  /  ')[0]))};A.re()">“${esc(e)}”</div>`).join('')}
  <p class="muted">Il microfono usa la trascrizione di Google, come la tastiera: la voce passa da Google per diventare testo. I dati dei clienti restano solo su questo telefono.</p>`}`;
}
const SPEC_IT = { Cane: ['cane', 'cani'], Gatto: ['gatto', 'gatti'], Coniglio: ['coniglio', 'conigli'], Altro: ['animale', 'animali'] };
function animalsTxt(a) { const c = {}; a.forEach((x) => { c[x.species] = (c[x.species] || 0) + 1; }); return Object.entries(c).map(([k, n]) => `${n} ${SPEC_IT[k][n > 1 ? 1 : 0]}`).join(', ') + (a.some((x) => x.name) ? ` (${a.map((x) => x.name).filter(Boolean).join(', ')})` : ''); }
function resultHtml(r) {
  const li = [];
  const who = r.client ? `<b>${esc(r.client.name)}</b> (cliente già salvato)` : r.newClientName ? `<b>${esc(r.newClientName)}</b> (cliente nuovo)` : '<span style="color:#b5443a">non ho capito il nome del cliente</span>';
  if (r.kind === 'unknown') return `<div class="card"><h3>Non ho capito 😅</h3><p class="muted">Non ho trovato né un cliente salvato né le parole “nuovo lavoro” o “nuovo cliente”. Prova con una delle frasi di esempio.</p><button class="btn2" onclick="VA.res=null;A.re()">Riprova</button></div>`;
  li.push(`Cliente: ${who}`);
  if (r.phone) li.push(`Telefono: ${esc(r.phone)}`);
  if (r.animals.length) li.push(`Animali: ${esc(animalsTxt(r.animals))}${r.client ? ' <span class="muted">(per un cliente già salvato non li cambio: modificali dalla sua scheda)</span>' : ''}`);
  if (r.kind === 'job') {
    li.push(r.dates ? `Date: ${esc(fmtDay(r.dates.from, true))}${r.dates.to !== r.dates.from ? ' → ' + esc(fmtDay(r.dates.to, true)) : ''}` : '<span style="color:#b5443a">Date: non le ho capite, le metti tu</span>');
    const sv = r.services.length ? r.services : r.times.length ? r.times.map(() => 'passaggio') : [];
    li.push(sv.length ? `Servizi: ${sv.map((id, i) => `${esc(svcName(id))}${r.times[i] ? ' alle ' + r.times[i] : ''}`).join(', ')}` : '<span style="color:#b5443a">Servizi: non li ho capiti, li scegli tu</span>');
    if (r.travel) li.push(`Spostamento: ${esc(L.TRAVEL_LABEL[r.travel])}`);
    if (r.fisso) li.push('<span class="muted">Lavoro fisso: scegli tu i giorni della settimana</span>');
  }
  if (r.kind === 'edit') {
    const jobs = S.jobs.filter((j) => j.clientId === r.client.id).sort((a, b) => (b.from || '').localeCompare(a.from || ''));
    if (!jobs.length) return `<div class="card"><ul>${li.map((x) => `<li>${x}</li>`).join('')}</ul><p style="color:#b5443a">Questo cliente non ha ancora lavori da modificare.</p><button class="btn2" onclick="VA.res=null;A.re()">Riprova</button></div>`;
    if (!VA.jobId || !jobs.some((j) => j.id === VA.jobId)) VA.jobId = jobs[0].id;
    li.push(`Lavoro: ${jobs.length > 1 ? `<select onchange="VA.jobId=this.value">${jobs.map((j) => `<option value="${j.id}" ${j.id === VA.jobId ? 'selected' : ''}>${esc(jobDates(j))} · ${euro(j.finalPrice)}</option>`).join('')}</select>` : esc(jobDates(jobs[0])) + ' · ' + euro(jobs[0].finalPrice)}`);
  }
  if (r.discount != null) li.push(`Sconto: −${euro(r.discount)}`);
  if (r.add != null) li.push(`In più: +${euro(r.add)}`);
  if (r.holiday != null) li.push(r.holiday ? 'Maggiorazione festivi: sì' : 'Maggiorazione festivi: no');
  if (r.price != null) li.push(`Prezzo concordato: ${euro(r.price)}`);
  if (r.paid != null) li.push(`Pagamento: ${r.paid ? 'pagato' : 'da pagare'}`);
  if (r.deposit != null) li.push(`Acconto: ${euro(r.deposit)}`);
  const nothing = r.kind === 'edit' && [r.discount, r.add, r.holiday, r.price, r.paid, r.deposit].every((x) => x == null);
  const btn = r.kind === 'job' ? (r.client ? 'Apri il lavoro e controlla' : 'Crea il cliente e apri il lavoro')
    : r.kind === 'client' ? 'Apri la scheda e controlla' : 'Conferma le modifiche';
  return `<div class="card"><h3>Ho capito così:</h3><ul class="vlist">${li.map((x) => `<li>${x}</li>`).join('')}</ul>
    ${nothing ? '<p style="color:#b5443a">Non ho capito cosa cambiare. Prova con “sconto di…”, “togli i festivi”, “prezzo finale…”, “ha pagato”.</p>' : ''}
    <div class="row"><button class="btn2" style="flex:1" onclick="VA.res=null;A.re()">Riprova</button>
    ${nothing || (r.kind !== 'edit' && !r.client && !r.newClientName) ? '' : `<button style="flex:1" onclick="A.applyVoice()">${btn}</button>`}</div>
    ${r.kind === 'job' ? '<p class="muted">Si apre il lavoro sul passo del prezzo: puoi ancora cambiare tutto prima di salvare.</p>' : ''}</div>`;
}

/* ---------------- FOTO ---------------- */
function pickPhoto() {
  return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const img = new Image(); const url = URL.createObjectURL(f);
      img.onload = () => { const m = 1280, k = Math.min(1, m / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.75)); };
      img.onerror = () => res(null); img.src = url; };
    i.click(); });
}

/* ---------------- AZIONI ---------------- */
const A = {
  re: rerender,
  day(n) { S.day = n === 0 ? todayStr() : L.addDays(S.day, n); rerender(); },
  async done(jobId, key, v) { const j = S.jobs.find((x) => x.id === jobId); j.done = j.done || {}; if (v) j.done[key] = true; else delete j.done[key]; await saveJob(j); rerender(); },
  refreshList() { const q = (S.q || '').toLowerCase(); $('#clist').innerHTML = listHtml(S.clients.filter((c) => !q || (c.name || '').toLowerCase().includes(q) || (c.dogs || []).some((d) => (d.name || '').toLowerCase().includes(q))).sort((a, b) => (a.name || '').localeCompare(b.name || ''))); },
  toggle(id) { S.open[id] = !S.open[id]; rerender(); },
  view(src) { const d = document.createElement('div'); d.className = 'fullimg'; d.innerHTML = `<img src="${src}">`; d.onclick = () => d.remove(); document.body.appendChild(d); },
  // cliente
  cancelClient() { const back = F._for === 'new' ? 'clienti' : 'cliente/' + F._for; F = null; go(back); },
  async saveClient() { if (!F.name.trim()) { alert('Scrivi almeno il nome del proprietario.'); return; } const c = { ...F }; delete c._for; c.updatedAt = Date.now(); await saveClient(c); F = null; go('cliente/' + c.id); },
  async delClient() { if (!confirm('Eliminare questo cliente e tutti i suoi lavori? Non si può annullare.')) return; const id = F.id; await DB.del('clients', id); S.clients = S.clients.filter((c) => c.id !== id);
    for (const j of S.jobs.filter((j) => j.clientId === id)) await DB.del('jobs', j.id); S.jobs = S.jobs.filter((j) => j.clientId !== id); F = null; go('clienti'); },
  delDog(i) { if (confirm('Rimuovere questo animale?')) { F.dogs.splice(i, 1); rerender(); } },
  async addPhoto(kind, i) { const p = await pickPhoto(); if (!p) return; if (kind === 'dog') F.dogs[i].photos.push(p); else F.housePhotos.push(p); rerender(); },
  delDogPhoto(i, k) { F.dogs[i].photos.splice(k, 1); rerender(); },
  delHousePhoto(k) { F.housePhotos.splice(k, 1); rerender(); },
  // lavoro
  cancelJob() { const cid = W.job.clientId; W = null; go('cliente/' + cid); },
  step(i) { if (W.panel && !confirm('Il servizio che stai inserendo non è stato aggiunto. Continuare?')) return; W.panel = null; W.xpanel = null; W.step = i; rerender(); },
  setFrom(v) { W.job.from = v; if (!W.job.to || W.job.to < v) W.job.to = v; rerender(); },
  wd(w) { const a = W.job.weekdays; const k = a.indexOf(w); if (k >= 0) a.splice(k, 1); else a.push(w); rerender(); },
  newItem() { W.panel = { editIdx: null, serviceId: '', group: '', time: '', note: '', allDays: true, dates: [] }; rerender(); },
  editItem(i) { const it = W.job.items[i]; const s = svc(it.serviceId); W.panel = { editIdx: i, serviceId: it.serviceId, group: s?.group || '', time: it.time, note: it.note, allDays: it.allDays !== false, dates: [...(it.dates || [])] }; rerender(); },
  delItem(i) { W.job.items.splice(i, 1); rerender(); },
  pDate(d) { const a = W.panel.dates; const k = a.indexOf(d); if (k >= 0) a.splice(k, 1); else a.push(d); a.sort(); rerender(); },
  addItem() { const p = W.panel; if (!p.serviceId) { alert('Scegli il servizio.'); return; } if (!p.allDays && !p.dates.length) { alert('Scegli almeno un giorno, oppure “Tutti i giorni”.'); return; }
    const it = { serviceId: p.serviceId, time: p.time, note: p.note, allDays: p.allDays, dates: p.allDays ? [] : p.dates };
    if (p.editIdx != null) W.job.items[p.editIdx] = it; else W.job.items.push(it);
    W.job.items.sort((a, b) => (a.time || '99').localeCompare(b.time || '99')); W.panel = null; rerender(); },
  addExtra() { const p = W.xpanel; if (!p.extraId) { alert('Scegli quale servizio in più.'); return; } W.job.extras.push({ ...p }); W.xpanel = null; rerender(); },
  refreshQuote() { $('#quote').innerHTML = quoteHtml(); if (!W.job.priceTouched) $('#final').value = W.job.finalPrice; },
  async saveJob() {
    const j = W.job;
    if (j.kind === 'periodo' && (!j.from || !j.to || j.from > j.to)) { alert('Controlla le date del lavoro.'); W.step = 0; rerender(); return; }
    if (j.kind === 'fisso' && (!j.from || !j.weekdays.length)) { alert('Scegli da che giorno e in quali giorni della settimana.'); W.step = 0; rerender(); return; }
    if (!j.items.length) { alert('Aggiungi almeno un servizio.'); W.step = 1; rerender(); return; }
    if (!j.priceTouched) j.finalPrice = L.quote(j, client(j.clientId), S.settings).suggested;
    j.updatedAt = Date.now(); await saveJob(j); const cid = j.clientId; W = null; S.open[j.id] = false; go('cliente/' + cid);
  },
  async endJob(id) { const j = S.jobs.find((x) => x.id === id); if (!confirm('Terminare questo lavoro fisso da oggi?')) return; j.ended = todayStr(); await saveJob(j); rerender(); },
  async delJob(id) { if (!confirm('Eliminare questo lavoro? Non si può annullare.')) return; await DB.del('jobs', id); S.jobs = S.jobs.filter((j) => j.id !== id); rerender(); },
  listen() {
    if (VA.listening && VA.rec) { VA.rec.stop(); return; }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; const rec = new R();
    rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = true;
    const base = VA.text ? VA.text.trim() + ' ' : '';
    rec.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; VA.text = base + t; const el = document.getElementById('vtext'); if (el) el.value = VA.text; };
    rec.onend = () => { VA.listening = false; VA.rec = null; if (location.hash === '#assistente') A.re(); };
    rec.onerror = (e) => { if (e.error === 'not-allowed') alert('Per usare il microfono, consenti l\'accesso al microfono a Chrome.'); };
    VA.rec = rec; VA.listening = true; rec.start(); rerender();
  },
  understand() {
    const el = document.getElementById('vtext'); if (el) VA.text = el.value;
    if (!VA.text.trim()) { alert('Detta o scrivi prima cosa vuoi fare.'); return; }
    if (VA.rec) VA.rec.stop();
    VA.res = V.parse(VA.text, { today: todayStr(), clients: S.clients, settings: S.settings }); VA.jobId = null; rerender();
  },
  async applyVoice() {
    const r = VA.res; if (!r) return;
    if (r.kind === 'client') {
      F = { id: uid(), name: r.newClientName || '', phone: r.phone || '', phone2: '', emergency: '', address: '', vet: '', shop: false, regular: false, agreement: false, updates: '', houseNotes: '', keys: '', housePhotos: [],
        dogs: r.animals.length ? r.animals.map((a) => ({ ...newDog(), species: a.species, name: a.name || '' })) : [newDog()], createdAt: Date.now(), _for: 'new' };
      VA.text = ''; VA.res = null; go('cform/new'); return;
    }
    if (r.kind === 'job') {
      let c = r.client;
      if (!c) {
        c = { id: uid(), name: r.newClientName, phone: r.phone || '', phone2: '', emergency: '', address: '', vet: '', shop: false, regular: false, agreement: false, updates: '', houseNotes: '', keys: '', housePhotos: [],
          dogs: r.animals.map((a) => ({ ...newDog(), species: a.species, name: a.name || '' })), createdAt: Date.now() };
        await saveClient(c);
      }
      const j = blankJob(c.id, c);
      if (r.dates) { j.from = r.dates.from; j.to = r.dates.to; }
      if (r.fisso) { j.kind = 'fisso'; j.to = ''; }
      const sv = r.services.length ? r.services : r.times.map(() => 'passaggio');
      j.items = sv.map((id, i) => ({ serviceId: id, time: r.times[i] || '', note: '', allDays: true, dates: [] })).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
      if (r.travel) j.travel = r.travel;
      if (r.holiday != null) j.applyHoliday = r.holiday;
      j.manualDiscount = (r.discount || 0) - (r.add || 0);
      if (r.price != null) { j.finalPrice = r.price; j.priceTouched = true; }
      if (r.deposit != null) { j.payment = 'Acconto'; j.deposit = r.deposit; } else if (r.paid) j.payment = 'Pagato';
      W = { _for: 'voice/' + c.id, job: j, step: j.from && j.items.length ? 4 : j.from ? 1 : 0, panel: null, xpanel: null, isNew: true };
      VA.text = ''; VA.res = null; go('lavoro/voice/' + c.id); return;
    }
    // modifica di un lavoro esistente
    const j = S.jobs.find((x) => x.id === VA.jobId); if (!j) return;
    const c = client(j.clientId);
    if (r.holiday != null) j.applyHoliday = r.holiday;
    if (r.discount != null || r.add != null) {
      const delta = (r.discount || 0) - (r.add || 0);
      if (j.priceTouched) j.finalPrice = Math.max(0, (Number(j.finalPrice) || 0) - delta); else j.manualDiscount = (Number(j.manualDiscount) || 0) + delta;
    }
    if (r.price != null) { j.finalPrice = r.price; j.priceTouched = true; }
    else if (!j.priceTouched) j.finalPrice = L.quote(j, c, S.settings).suggested;
    if (r.deposit != null) { j.payment = 'Acconto'; j.deposit = r.deposit; }
    if (r.paid != null) j.payment = r.paid ? 'Pagato' : 'Da pagare';
    j.updatedAt = Date.now(); await saveJob(j);
    VA.text = ''; VA.res = null; alert(`Fatto! Nuovo prezzo: ${euro(j.finalPrice)}${j.payment ? ' · ' + j.payment : ''}`); A.openJob(j.id);
  },
  month(n) { S.month = shiftMonth(S.month, n); S.calSel = null; rerender(); },
  openJob(id) { const j = S.jobs.find((x) => x.id === id); if (!j) return; S.open[id] = true; go('cliente/' + j.clientId); setTimeout(() => document.querySelector(`[data-job="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); },
  waQuote(jobId) {
    let j;
    if (jobId) j = S.jobs.find((x) => x.id === jobId);
    else { j = W.job; if (!j.items.length) { alert('Aggiungi almeno un servizio.'); return; } if (!j.priceTouched) j.finalPrice = L.quote(j, client(j.clientId), S.settings).suggested; }
    waBox(client(j.clientId), quoteText(j), 'Preventivo');
  },
  waUpdate(cid) { const c = client(cid); waBox(c, `Ciao ${firstName(c)}! Sono appena passata da ${petNames(c)}: tutto bene, hanno mangiato e sono tranquilli 🐾`, 'Aggiornamento'); },
  async backup() {
    const data = { app: 'nicole-pet-sitter', version: 1, savedAt: new Date().toISOString(), clients: S.clients, jobs: S.jobs, settings: S.settings };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `nicole-pet-sitter-copia-${todayStr()}.json`; document.body.appendChild(a); a.click(); a.remove();
    S.lastBackup = Date.now(); await DB.setKV('lastBackup', S.lastBackup); rerender();
  },
  restore() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
    i.onchange = async () => {
      const f = i.files[0]; if (!f) return;
      let data; try { data = JSON.parse(await f.text()); } catch { alert('Questo file non è una copia dell\'app.'); return; }
      if (data.app !== 'nicole-pet-sitter' || !Array.isArray(data.clients) || !Array.isArray(data.jobs)) { alert('Questo file non è una copia dell\'app.'); return; }
      if (!confirm(`Sostituire TUTTI i dati di adesso con la copia del ${new Date(data.savedAt).toLocaleDateString('it-IT')}? (${data.clients.length} clienti, ${data.jobs.length} lavori)`)) return;
      await DB.clear('clients'); await DB.clear('jobs');
      for (const c of data.clients) await DB.put('clients', c);
      for (const j of data.jobs) await DB.put('jobs', j);
      if (data.settings) await DB.setKV('settings', data.settings);
      alert('Copia ripristinata.'); location.hash = 'oggi'; location.reload();
    };
    i.click();
  },
  // impostazioni
  set(path, v, raw) { const ks = path.split('.'); let o = S.settings; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks.at(-1)] = raw ? v : (v === '' ? null : Number(v)); saveSettings(); },
  addSvc() { S.settings.services.push({ id: uid(), name: 'Nuovo servizio', group: '', price: null, priceLarge: null, isPass: false }); saveSettings(); rerender(); },
  delSvc(i) { if (confirm(`Eliminare “${S.settings.services[i].name}”? I lavori già salvati restano.`)) { S.settings.services.splice(i, 1); saveSettings(); rerender(); } },
  addExtraSvc() { S.settings.extras.push({ id: uid(), name: 'Nuovo servizio in più', price: null }); saveSettings(); rerender(); },
  delExtra(i) { if (confirm('Eliminare questo servizio in più?')) { S.settings.extras.splice(i, 1); saveSettings(); rerender(); } },
};
load();
