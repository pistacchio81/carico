// Coach Claude e salvataggio sul tuo account. Si attiva solo quando Carico gira dentro Claude.
window.COACH_INIT = function(A){
const H = A.H;
let status = '', stT0 = 0, stTimer = null, wakeL = null, eDet = '';
let DB = null, BASE = null, SAMPLE = null, DICT = null, DL = null, ready = false, busy = false, ctrl = null, curAm = null;
const $ = s => document.querySelector(s);
const esc = A.esc;

// ============ SALVATAGGIO ============
const chains = {};
function setSync(t){ const el = $('#syncSt'); if (el) el.textContent = t; H.syncText = t; }
function write(path, fn){
  if (!DB || !ready) return;
  chains[path] = (chains[path] || Promise.resolve()).then(fn).then(() => setSync('Salvato sul tuo account Claude')).catch(() => setSync('Salvataggio online non riuscito: i dati restano su questo dispositivo'));
}
const stateDoc = () => DB.collection(BASE).doc('state');
const chatDoc = () => DB.collection(BASE).doc('chat');
const wCol = () => DB.collection(BASE + '/lists/workouts');
const mCol = () => DB.collection(BASE + '/lists/measures');
function stateData(){ const S = A.S; return JSON.parse(JSON.stringify({v:1, profile:S.profile, settings:S.settings, plans:S.plans, activePlan:S.activePlan, nextDay:S.nextDay, active:S.active, custom:S.custom, coachNotes:S.coachNotes || []})); }
let stT = null, lastState = '', lastChat = '';
H.state = () => { clearTimeout(stT); stT = setTimeout(() => {
  const d = stateData(), j = JSON.stringify(d); if (j !== lastState) { lastState = j; write('state', () => stateDoc().set(d)); }
  const c = {msgs:(A.S.chat || []).slice(-60)}, cj = JSON.stringify(c); if (cj !== lastChat) { lastChat = cj; write('chat', () => chatDoc().set(JSON.parse(cj))); }
}, 700); };
H.putWorkout = w => write('w/' + w.id, () => wCol().doc(w.id).set(JSON.parse(JSON.stringify(w))));
H.delWorkout = id => write('w/' + id, () => wCol().doc(id).delete());
H.putMeasure = m => write('m/' + m.id, () => mCol().doc(m.id).set({...m}));
H.delMeasure = id => write('m/' + id, () => mCol().doc(id).delete());
H.replaceAll = async () => {
  if (!DB || !ready) return;
  try {
    const [ws, ms] = await Promise.all([wCol().get(), mCol().get()]);
    const keepW = new Set(A.S.workouts.map(w => w.id)), keepM = new Set(A.S.measures.map(m => m.id));
    ws.docs.forEach(d => { if (!keepW.has(d.id)) H.delWorkout(d.id); });
    ms.docs.forEach(d => { if (!keepM.has(d.id)) H.delMeasure(d.id); });
  } catch(e) {}
  A.S.workouts.forEach(H.putWorkout); A.S.measures.forEach(H.putMeasure); lastState = ''; lastChat = ''; H.state();
};

async function initCloud(){
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  if (!db || !user) { setSync('Dati salvati solo su questo dispositivo'); return; }
  let id; try { id = await user.id(); } catch(e) { return; }
  if (!id) return;
  DB = db; BASE = 'data/users/' + id; setSync('Sincronizzazione…');
  const to = setTimeout(() => setSync('Account non raggiungibile: riprovo alla prossima apertura'), 10000);
  try {
    const [st, ch, ws, ms] = await Promise.all([stateDoc().get(), chatDoc().get(), wCol().get(), mCol().get()]);
    clearTimeout(to);
    const cached = st.metadata?.fromCache || ws.metadata?.fromCache;
    const remoteHas = st.exists || ws.docs.length || ms.docs.length;
    if (remoteHas) {
      const S = A.S, r = st.exists ? st.data() : {};
      const merged = {...structuredClone(A.DEF), ...S, ...JSON.parse(JSON.stringify(r))};
      merged.settings = {...A.DEF.settings, ...(r.settings || S.settings)};
      merged.workouts = ws.docs.map(d => JSON.parse(JSON.stringify(d.data()))).sort((a, b) => a.start - b.start);
      merged.measures = ms.docs.map(d => ({...d.data()}));
      merged.chat = ch.exists ? JSON.parse(JSON.stringify(ch.data().msgs || [])) : (S.chat || []);
      A.S = merged; A.buildEx(); A.applyTheme();
      try { localStorage.setItem('carico.v1', JSON.stringify(merged)); } catch(e) {}
      lastState = JSON.stringify(stateData()); lastChat = JSON.stringify({msgs:merged.chat.slice(-60)});
      ready = true; setSync('Salvato sul tuo account Claude');
      A.render();
    } else if (!cached) {
      ready = true;
      const S = A.S;
      if (S.workouts.length || S.plans.length || S.measures.length || S.profile) H.replaceAll(); // primo caricamento da questo dispositivo
      setSync('Salvato sul tuo account Claude');
    } else { setSync('Account non raggiungibile: dati su questo dispositivo'); }
  } catch(e) { clearTimeout(to); setSync('Salvataggio online non disponibile'); }
}

// ============ CHAT ============
function md(t){
  let h = esc(t);
  h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<i>$2</i>');
  const lines = h.split('\n'); let out = '', ul = false, ol = false;
  for (const l of lines) {
    const mu = l.match(/^\s*[-•*]\s+(.*)/), mo = l.match(/^\s*\d+[.)]\s+(.*)/), mh = l.match(/^#{1,4}\s+(.*)/);
    if (mu) { if (!ul) { if (ol) { out += '</ol>'; ol = false; } out += '<ul>'; ul = true; } out += '<li>' + mu[1] + '</li>'; continue; }
    if (mo) { if (!ol) { if (ul) { out += '</ul>'; ul = false; } out += '<ol>'; ol = true; } out += '<li>' + mo[1] + '</li>'; continue; }
    if (ul) { out += '</ul>'; ul = false; } if (ol) { out += '</ol>'; ol = false; }
    if (mh) out += '<p><b>' + mh[1] + '</b></p>'; else if (l.trim()) out += '<p>' + l + '</p>';
  }
  if (ul) out += '</ul>'; if (ol) out += '</ol>';
  return out;
}
const SUGG = [
  ['Rivedi il mio piano', 'Rivedi il mio piano attuale: cosa miglioreresti per i miei obiettivi? Se serve proponimi una versione aggiornata.'],
  ['Analizza i progressi', 'Analizza i miei progressi recenti: dove sto migliorando, dove sono fermo e cosa cambieresti.'],
  ['Cambia un esercizio', 'Vorrei cambiare un esercizio del piano: '],
  ['Ho poco tempo oggi', 'Oggi ho solo 40 minuti: come adatto l’allenamento di oggi?']
];
function propHTML(m, i){
  const d = m.data, st = m.status;
  let body = '';
  if (m.kind === 'plan') {
    body = `<div class="ph"><b>${esc(d.nome)}</b><span class="sub">${d.sostituisci_attivo ? 'aggiorna il piano attivo' : 'nuovo piano'}</span></div>${d.motivazione ? `<p class="sub">${esc(d.motivazione)}</p>` : ''}`
      + d.giorni.map(g => `<div class="pd"><b>${esc(g.nome)}</b><ul>${g.esercizi.map((x, gi2) => `<li${x.ss || g.esercizi[gi2 - 1]?.ss ? ' class="pss"' : ''}><span>${x.ss || g.esercizi[gi2 - 1]?.ss ? '<b style="color:var(--blue)">↔ </b>' : ''}${esc(x.nomeVis)}</span><span class="num">${x.serie}×${x.rep_min}–${x.rep_max} · RIR ${x.rir}</span>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</li>`).join('')}</ul></div>`).join('');
  } else if (m.kind === 'session') {
    body = `<div class="ph"><b>Modifica alla seduta di oggi</b></div>${d.motivazione ? `<p class="sub">${esc(d.motivazione)}</p>` : ''}<ul>${d.operazioni.map(o => `<li>${esc(o.desc)}</li>`).join('')}</ul>`;
  }
  const act = st === 'pending' ? `<div class="row" style="margin-top:10px"><button class="btn sm" data-prop="${i}" data-a="no">Scarta</button><span class="sp"></span><button class="btn sm pri" data-prop="${i}" data-a="ok">Applica</button></div>`
    : `<div class="pst ${st}">${st === 'applied' ? 'Applicata' : st === 'stale' ? 'Non più applicabile' : 'Scartata'}</div>`;
  return `<div class="prop">${body}${act}</div>`;
}
function msgsHTML(){
  const C = A.S.chat || [];
  if (!C.length) return `<div class="hello"><h2>Ciao${A.S.profile?.name ? ' ' + esc(A.S.profile.name) : ''}, sono il tuo coach.</h2><p class="sub">Chiedimi di creare o rivedere il piano, cambiare un esercizio, analizzare i progressi o chiarire un dubbio sulla tecnica. Le modifiche te le propongo sempre prima di applicarle.</p></div>`;
  return C.map((m, i) => {
    if (m.kind) return propHTML(m, i);
    if (m.role === 'user') return `<div class="bub me">${esc(m.text).replace(/\n/g, '<br>')}</div>`;
    const typing = !m.text && busy && m === curAm;
    if (!m.text && !typing && !m.err) return '';
    return `<div class="bub ai${m === curAm ? ' cur' : ''}">${typing ? `<span class="dots"><i></i><i></i><i></i></span>${status ? `<span class="sub" style="margin-left:8px">${esc(status)}</span>` : ''}` : md(m.text)}${m.err ? `<div class="note" style="color:var(--acc)">${esc(m.err)}</div>${m.det ? `<details style="font-size:12px;color:var(--mute)"><summary>Dettagli tecnici</summary>${esc(m.det)}</details>` : ''}` : ''}</div>`;
  }).join('');
}
function chatHTML(sheet){
  return `<div class="chat${sheet ? ' insheet' : ''}"><div class="msgs" id="msgs">${msgsHTML()}</div>
  <div class="chips sugg" id="sugg">${SUGG.map((s, i) => `<button class="chip" data-sg="${i}">${s[0]}</button>`).join('')}</div>
  <form class="cin" id="cin"><button type="button" class="ib" id="mic" aria-label="Detta"${DICT ? '' : ' hidden'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
  <textarea id="ctext" rows="1" placeholder="Scrivi al coach…" aria-label="Messaggio"></textarea>
  <button class="send" id="csend" aria-label="Invia"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form></div>`;
}
let chatRoot = null;
function drawMsgs(){ if (!chatRoot) return; const m = chatRoot.querySelector('#msgs'); if (!m) return; const atBottom = m.scrollHeight - m.scrollTop - m.clientHeight < 80; m.innerHTML = msgsHTML(); bindProps(); if (atBottom || busy) m.scrollTop = m.scrollHeight; const sb = chatRoot.querySelector('#csend'); if (sb) sb.classList.toggle('stop', busy); }
function bindChat(root){
  chatRoot = root;
  const ta = root.querySelector('#ctext'), m = root.querySelector('#msgs');
  m.scrollTop = m.scrollHeight; bindProps();
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); root.querySelector('#cin').requestSubmit(); } });
  root.querySelector('#cin').onsubmit = e => { e.preventDefault(); if (busy) { ctrl && ctrl.abort(); return; } const t = ta.value.trim(); if (!t) return; ta.value = ''; ta.style.height = 'auto'; send(t); };
  root.querySelector('#sugg').onclick = e => { const b = e.target.closest('[data-sg]'); if (!b) return; const s = SUGG[+b.dataset.sg]; if (s[1].endsWith(': ')) { ta.value = s[1]; ta.focus(); } else send(s[1]); };
  const mic = root.querySelector('#mic');
  if (mic && DICT) {
    let base = '';
    DICT.onPartial(({text}) => { if (chatRoot === root) ta.value = (base + ' ' + text).trim(); });
    DICT.onFinal(({text}) => { if (chatRoot === root) { base = (base + ' ' + text).trim(); ta.value = base; } });
    DICT.onState(({state}) => { mic.classList.toggle('on', state === 'listening'); });
    mic.onclick = () => { if (mic.classList.contains('on')) { DICT.stop().catch(() => {}); return; } base = ta.value.trim(); DICT.start().catch(err => { if (err?.code === 'not_granted') mic.hidden = true; }); };
  }
}
function bindProps(){
  chatRoot?.querySelectorAll('[data-prop]').forEach(b => b.onclick = () => {
    const m = A.S.chat[+b.dataset.prop]; if (!m || m.status !== 'pending') return;
    if (b.dataset.a === 'no') { m.status = 'rejected'; A.save(); drawMsgs(); return; }
    const ok = m.kind === 'plan' ? applyPlan(m.data) : applySession(m.data);
    m.status = ok ? 'applied' : 'stale'; A.save(); drawMsgs();
  });
}
H.viewCoach = () => {
  const v = $('#view');
  v.innerHTML = `<div class="row" style="margin-bottom:6px"><h1 class="ttl" style="flex:1;margin:4px 0">Coach</h1><button class="btn sm ghost" id="cnew">Nuova chat</button><button class="btn sm ghost" id="cmem">Cosa sa di te</button></div>` + (SAMPLE ? chatHTML(false) : noEngineHTML()) + (H.engine === 'gemini' && SAMPLE ? `<p class="sub" style="text-align:center;margin:6px 0 0">Motore: Gemini gratuito (${esc(gGet(GM))}) · <button class="btn sm ghost" id="ceng" style="min-height:32px">cambia</button></p>` : '');
  if (SAMPLE) bindChat(v);
  if (H.engine === 'gemini') v.querySelector('.chat')?.classList.add('gem');
  v.querySelector('#ceng')?.addEventListener('click', geminiSetup); v.querySelector('#csetup')?.addEventListener('click', geminiSetup);
  v.querySelector('#cnew').onclick = () => { if (busy) return; if (!(A.S.chat || []).length) return; A.confirmBox('Iniziare una nuova conversazione? Quella attuale verrà cancellata (piano e note restano).', 'Nuova chat', () => { A.S.chat = []; A.save(); A.render(); }); };
  v.querySelector('#cmem').onclick = memSheet;
};
function noEngineHTML(){
  if (H.engine === 'gemini') return `<div class="card hero"><h2 class="h2" style="font-size:30px">Attiva il coach</h2><p class="sub" style="margin:0 0 14px">Il coach usa Gemini di Google, gratis. Ti serve una chiave personale: si crea in un minuto con il tuo account Google.</p><button class="btn pri blk" id="csetup">Attiva il coach gratis</button></div>`;
  return `<div class="empty">${H.aiChecked ? 'Il coach non è disponibile in questa visualizzazione. Apri Carico da Claude, con l’accesso effettuato.' : 'Collegamento a Claude…'}</div>`;
}
function memSheet(){
  const N = A.S.coachNotes || [];
  A.openModal(A.shh('Cosa sa di te il coach') + `<p class="sub" style="margin-top:-6px">Note che Claude salva quando gli dici cose utili da ricordare, come infortuni o preferenze. Puoi aggiungerne o toglierne.</p>
  <ul class="list">${N.map((n, i) => `<li class="li"><div class="tx">${esc(n.t)}<small style="display:block">${A.fdate(n.d)}</small></div><button class="ib" data-nd="${i}" aria-label="Elimina nota">✕</button></li>`).join('') || '<li class="empty">Nessuna nota.</li>'}</ul>
  <form id="nadd" class="row" style="flex-wrap:nowrap;margin-top:10px"><input class="inp" name="t" placeholder="Es. fastidio alla spalla destra"><button class="btn pri">Aggiungi</button></form>`, sh => {
    sh.querySelectorAll('[data-nd]').forEach(b => b.onclick = () => { A.S.coachNotes.splice(+b.dataset.nd, 1); A.save(); memSheet(); });
    sh.querySelector('#nadd').onsubmit = e => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; (A.S.coachNotes = A.S.coachNotes || []).push({t, d:A.dstr()}); A.save(); memSheet(); };
  });
}
H.openCoachSheet = (prefill) => {
  if (!SAMPLE && H.engine === 'gemini') { geminiSetup(); return; }
  A.openModal(A.shh('Coach') + (SAMPLE ? chatHTML(true) : noEngineHTML()), sh => { if (SAMPLE) { bindChat(sh); if (prefill) { const ta = sh.querySelector('#ctext'); ta.value = prefill; ta.focus(); } } }, () => { chatRoot = null; if (A.cur === 'coach') A.render(); });
};
H.askAbout = text => {
  if (A.wkOpen()) { H.openCoachSheet(text); return; }
  location.hash = 'coach'; setTimeout(() => { const ta = $('#ctext'); if (ta) { ta.value = text; ta.focus(); } }, 80);
};
H.planFromWizard = p => {
  const L = {ipertrofia:'aumentare la massa muscolare', forza:'aumentare la forza', generale:'migliorare la forma generale'};
  const E = {completa:'una palestra completamente attrezzata', casa:'casa, con manubri, panca e sbarra per trazioni'};
  const t = `Creami un piano di allenamento.\n- Obiettivo: ${L[p.goal]}\n- Esperienza: ${p.level}\n- Giorni a settimana: ${p.days}\n- Durata seduta: ${p.minutes} minuti\n- Dove: ${E[p.equip]}${p.prio?.length ? `\n- Muscoli su cui insistere: ${p.prio.join(', ')}` : ''}${p.style === 'antagonisti' ? '\n- Stile: superserie a muscoli antagonisti (sono un grande fan)' : ''}${p.bw ? `\n- Peso corporeo: ${p.bw} kg` : ''}${p.extra ? `\n- Altro: ${p.extra}` : ''}\nSe ti manca qualcosa di importante chiedimelo, altrimenti proponimi direttamente il piano.`;
  const go = () => send(t);
  if (SAMPLE) go(); else if (H.engine === 'gemini') { H.pending = go; geminiSetup(); } else { A.toast('Collegamento a Claude…'); const iv = setInterval(() => { if (SAMPLE) { clearInterval(iv); A.render(); go(); } }, 400); setTimeout(() => clearInterval(iv), 20000); }
};

// ============ CONTESTO E STRUMENTI ============
const EQN = {bil:'bilanciere', man:'manubri', mac:'macchina', cav:'cavi', cor:'corpo libero'};
function planText(pl){
  if (!pl) return 'Nessun piano attivo.';
  return `Piano "${pl.name}" (durate stimate: ${pl.days.map(d => d.name + ' ≈' + A.estMin(d.items) + ' min').join(', ')}) (prossimo giorno: ${pl.days[A.S.nextDay % (pl.days.length || 1)]?.name || '-'}):\n` + pl.days.map((d, i) => `Giorno ${i + 1} "${d.name}": ` + d.items.map(it => `${A.exName(it.ex)} [${it.ex}] ${it.sets}x${it.lo}-${it.hi} RIR${it.rir} rec${it.rest}s${it.ss ? ' [SUPERSERIE col successivo]' : ''}${it.note ? ' (' + it.note + ')' : ''}`).join('; ')).join('\n');
}
function activeText(){
  const a = A.S.active; if (!a) return 'Nessun allenamento in corso.';
  return `Allenamento IN CORSO ora: "${a.name}", iniziato ${Math.round((Date.now() - a.start) / 60000)} min fa.\n` + a.items.map(it => `${A.exName(it.ex)} [${it.ex}] ${it.plan.lo}-${it.plan.hi} RIR${it.plan.rir}: ` + it.sets.map(s => s.done ? `${s.w}kg×${s.r}${s.rir != null ? '@' + s.rir : ''}` : 'da fare').join(', ')).join('\n');
}
function systemText(){
  const S = A.S, p = S.profile || {};
  const recent = S.workouts.slice(-5).map(w => `${w.date} ${w.name} (${A.wSets(w)} serie)`).join('; ') || 'nessuno';
  return `Sei il coach di forza e ipertrofia dentro "Carico", l'app di allenamento di questa persona. Rispondi sempre in italiano, in modo diretto, pratico e conciso (di solito 3–8 frasi o un elenco breve), come un buon personal trainer. Basati sulle evidenze scientifiche attuali (volume settimanale per muscolo, vicinanza al cedimento con RIR, progressione del carico, recupero).

COME LAVORI
- Per conoscere i dati usa gli strumenti: leggi_libreria_esercizi, leggi_storico, leggi_progressi. Non inventare mai numeri o allenamenti.
- Per creare o cambiare il piano usa SEMPRE lo strumento proponi_piano, con il piano completo. Per cambiare la seduta in corso usa proponi_modifica_seduta. La persona vede una scheda e decide se applicarla: non dire che hai già cambiato qualcosa, di' che l'hai proposto.
- Usa solo id esistenti presi da leggi_libreria_esercizi. Se serve un esercizio che manca, aggiungilo in nuovi_esercizi.
- RISPETTA LA DURATA della seduta indicata nel profilo: l'app la stima con 6 min di riscaldamento + 45 s per serie + recupero dopo ogni serie (15 s dopo il primo esercizio di una superserie) + 1 min per cambio esercizio. Riempi il tempo disponibile: più minuti = più esercizi e/o più serie. proponi_piano ti restituisce la durata stimata di ogni giorno: se è lontana dall'obiettivo di oltre 10 minuti, correggi e riproponi.
- Rep range tipici: multiarticolari 5–10, monoarticolari 8–15; RIR 0–3; 10–20 serie settimanali per muscolo come riferimento; adatta a obiettivo, esperienza e tempo disponibile.
- Quando la persona ti dice qualcosa di duraturo (infortuni, preferenze, attrezzi disponibili, orari) salvalo con salva_nota_coach.
- In caso di dolore acuto, sintomi strani o infortuni seri consiglia di fermarsi e sentire un medico o un fisioterapista; non fare diagnosi.
- Il motore dell'app calcola da solo peso e ripetizioni consigliati per ogni serie in base allo storico: non serve che tu indichi i pesi nel piano.

OGGI: ${A.dstr()}
PROFILO: obiettivo ${p.goal || '?'}, esperienza ${p.level || '?'}, ${p.days || '?'} giorni/settimana, sedute da ${p.minutes || '?'} min, attrezzatura ${p.equip || '?'}, peso ${p.bw || '?'} kg${p.prio?.length ? ', priorità ' + p.prio.join(', ') : ''}${p.extra ? '. Note: ' + p.extra : ''}.${p.style === 'antagonisti' ? '\nSTILE PREFERITO: è un grande appassionato di allenamento a muscoli antagonisti. Organizza i piani in superserie agonista/antagonista (petto–dorsali, bicipiti–tricipiti, quadricipiti–femorali, spalle anteriori–posteriori…): marca il primo esercizio di ogni coppia con superserie_con_successivo=true e dagli recupero_s 0–20; il secondo ha il recupero completo (90–150 s). Le due serie di una coppia hanno lo stesso numero di serie.' : ''}
ATTREZZATURA: ${A.gearSummary()}. Proponi SOLO esercizi presenti nella libreria qui sotto: contiene solo quelli che la persona può fare con la sua attrezzatura.
NOTE SALVATE: ${(S.coachNotes || []).map(n => n.t).join(' | ') || 'nessuna'}
${planText(A.activePlan())}
${activeText()}
ULTIMI ALLENAMENTI: ${recent}
LIBRERIA ESERCIZI (id: nome · muscoli · attrezzo): ${A.allEx().filter(e => A.available(e.id)).map(e => `${e.id}: ${e.n} · ${e.m.join('/')} · ${EQN[e.eq]}`).join('; ')}
Hai già la libreria qui sopra: usa direttamente questi id senza chiamare leggi_libreria_esercizi, salvo che ti serva filtrare.`;
}
function e1max(sets){ return Math.max(0, ...sets.filter(s => s.w > 0).map(s => A.e1(s.w, s.r))); }
const TOOLS = [
  {name:'leggi_libreria_esercizi', description:'Elenco degli esercizi disponibili con id, nome, muscoli principali e secondari, attrezzo, tipo (c=multiarticolare, i=monoarticolare). Filtra facoltativamente per muscolo.',
   inputSchema:{type:'object', properties:{muscolo:{type:'string', description:'uno tra: ' + MUSCLES.join(', ')}}},
   execute({muscolo} = {}){ return A.allEx().filter(e => A.available(e.id)).filter(e => !muscolo || e.m.includes(muscolo) || e.s.includes(muscolo)).map(e => ({id:e.id, nome:e.n, m:e.m, s:e.s, attrezzo:EQN[e.eq], tipo:e.t})); }},
  {name:'leggi_storico', description:'Storico allenamenti. Con esercizio_id restituisce le ultime sessioni di quell’esercizio (peso, reps, RIR per serie). Senza, le ultime sedute in sintesi.',
   inputSchema:{type:'object', properties:{esercizio_id:{type:'string'}, max_sessioni:{type:'number'}}},
   execute({esercizio_id, max_sessioni = 10} = {}){
     const n = Math.min(20, max_sessioni || 10);
     if (esercizio_id) return A.S.workouts.filter(w => w.items.some(i => i.ex === esercizio_id)).slice(-n).map(w => { const ss = w.items.filter(i => i.ex === esercizio_id).flatMap(i => i.sets); return {data:w.date, serie:ss.map(s => `${s.w}kg×${s.r}${s.rir != null ? ' RIR' + s.rir : ''}`), e1rm:Math.round(e1max(ss) * 10) / 10}; });
     return A.S.workouts.slice(-n).map(w => ({data:w.date, nome:w.name, minuti:Math.round((w.end - w.start) / 60000), esercizi:w.items.map(i => `${A.exName(i.ex)} [${i.ex}]: ${i.sets.map(s => s.w + '×' + s.r).join(', ')}`)}));
   }},
  {name:'leggi_progressi', description:'Sintesi dei progressi: sedute per settimana (ultime 8), serie per muscolo negli ultimi 7 giorni, andamento del massimale stimato per esercizio, misure corporee.',
   inputSchema:{type:'object', properties:{}},
   execute(){
     const S = A.S, now = Date.now(), mus = {};
     S.workouts.filter(w => now - w.start < 7 * 864e5).forEach(w => w.items.forEach(it => { const e = A.EXM[it.ex]; if (!e) return; const n = it.sets.length; e.m.forEach(m => mus[m] = (mus[m] || 0) + n); e.s.forEach(m => mus[m] = (mus[m] || 0) + n / 2); }));
     const weeks = {}; S.workouts.forEach(w => { const k = A.weekKey(A.pdate(w.date)); weeks[k] = (weeks[k] || 0) + 1; });
     const trend = [...new Set(S.workouts.flatMap(w => w.items.map(i => i.ex)))].map(id => { const ses = S.workouts.map(w => ({d:w.date, v:e1max(w.items.filter(i => i.ex === id).flatMap(i => i.sets))})).filter(x => x.v > 0); if (!ses.length) return null; return {id, nome:A.exName(id), sessioni:ses.length, primo:{data:ses[0].d, e1rm:+ses[0].v.toFixed(1)}, ultimo:{data:ses[ses.length - 1].d, e1rm:+ses[ses.length - 1].v.toFixed(1)}, migliore:+Math.max(...ses.map(x => x.v)).toFixed(1)}; }).filter(Boolean);
     return {sedute_per_settimana:Object.entries(weeks).slice(-8).map(([k, v]) => ({settimana_dal:k, sedute:v})), serie_per_muscolo_7gg:mus, andamento_esercizi:trend, misure:S.measures.slice(-10)};
   }},
  {name:'proponi_piano', description:'Mostra alla persona una proposta di piano completo, che potrà applicare o scartare. Usalo sia per piani nuovi sia per modifiche al piano attivo (in quel caso passa il piano intero aggiornato con sostituisci_attivo=true).',
   inputSchema:{type:'object', required:['nome', 'giorni'], properties:{
     nome:{type:'string'}, sostituisci_attivo:{type:'boolean'}, motivazione:{type:'string', description:'1–3 frasi sul perché'},
     giorni:{type:'array', items:{type:'object', required:['nome', 'esercizi'], properties:{nome:{type:'string'}, esercizi:{type:'array', items:{type:'object', required:['id', 'serie', 'rep_min', 'rep_max', 'rir'], properties:{id:{type:'string'}, serie:{type:'number'}, rep_min:{type:'number'}, rep_max:{type:'number'}, rir:{type:'number'}, recupero_s:{type:'number'}, nota:{type:'string'}, superserie_con_successivo:{type:'boolean', description:'true se va eseguito in superserie con l’esercizio successivo (es. antagonisti)'}}}}}}},
     nuovi_esercizi:{type:'array', items:{type:'object', required:['id', 'nome', 'muscolo', 'attrezzo', 'tipo'], properties:{id:{type:'string', description:'id nuovo, es. nuovo_1'}, nome:{type:'string'}, muscolo:{type:'string'}, attrezzo:{type:'string', enum:['bil', 'man', 'mac', 'cav', 'cor']}, tipo:{type:'string', enum:['c', 'i']}, esecuzione:{type:'array', items:{type:'string'}}}}}}},
   execute(d){
     const nuovi = {}; (d.nuovi_esercizi || []).forEach(n => nuovi[n.id] = n);
     const err = [];
     if (!d.giorni?.length) err.push('nessun giorno');
     d.giorni?.forEach((g, gi) => { if (!g.esercizi?.length) err.push(`giorno ${gi + 1} vuoto`); g.esercizi?.forEach(x => { if (!A.EXM[x.id] && !nuovi[x.id]) err.push(`id sconosciuto: ${x.id}`); else if (A.EXM[x.id] && !A.available(x.id)) err.push(`${x.id} non è disponibile per questa persona (${A.whyNot(x.id)}): scegline un altro dalla libreria`); if (!(x.serie >= 1 && x.serie <= 10)) err.push(`serie non valide per ${x.id}`); if (!(x.rep_min >= 1 && x.rep_max >= x.rep_min && x.rep_max <= 50)) err.push(`ripetizioni non valide per ${x.id}`); }); });
     if (err.length) throw new Error('Proposta non valida: ' + err.join('; ') + '. Correggi e riprova (usa leggi_libreria_esercizi per gli id).');
     const data = {nome:String(d.nome).slice(0, 60), sostituisci_attivo:!!d.sostituisci_attivo && !!A.activePlan(), motivazione:d.motivazione || '', nuovi_esercizi:d.nuovi_esercizi || [],
       giorni:d.giorni.map(g => ({nome:String(g.nome).slice(0, 40), esercizi:g.esercizi.map(x => ({id:x.id, nomeVis:A.EXM[x.id]?.n || nuovi[x.id].nome, serie:Math.round(x.serie), rep_min:Math.round(x.rep_min), rep_max:Math.round(x.rep_max), rir:Math.max(0, Math.min(5, Math.round(x.rir))), recupero_s:Math.max(x.superserie_con_successivo ? 0 : 30, Math.min(420, Math.round(x.recupero_s ?? (x.superserie_con_successivo ? 20 : A.EXM[x.id]?.t === 'i' ? 90 : 150)))), nota:x.nota || '', ss:!!x.superserie_con_successivo}))}))};
     A.S.chat.push({role:'assistant', kind:'plan', data, status:'pending', t:Date.now()}); A.save(); drawMsgs();
     const durate = data.giorni.map(g => ({giorno:g.nome, minuti_stimati:A.estMin(g.esercizi.map(x => ({sets:x.serie, rest:x.recupero_s, ss:x.ss})))}));
     return {esito:'Proposta mostrata. La persona deciderà se applicarla con il pulsante Applica. Riassumi in poche parole la logica del piano.', durata_obiettivo_min:A.S.profile?.minutes || null, durate};
   }},
  {name:'proponi_modifica_seduta', description:'Propone modifiche all’allenamento IN CORSO (sostituire, aggiungere, rimuovere un esercizio o cambiarne serie/ripetizioni). Solo se c’è un allenamento in corso.',
   inputSchema:{type:'object', required:['operazioni'], properties:{motivazione:{type:'string'}, operazioni:{type:'array', items:{type:'object', required:['tipo', 'esercizio_id'], properties:{tipo:{type:'string', enum:['sostituisci', 'aggiungi', 'rimuovi', 'parametri']}, esercizio_id:{type:'string', description:'esercizio della seduta (o da aggiungere)'}, nuovo_id:{type:'string', description:'per sostituisci'}, serie:{type:'number'}, rep_min:{type:'number'}, rep_max:{type:'number'}, rir:{type:'number'}, recupero_s:{type:'number'}}}}}},
   execute(d){
     const a = A.S.active; if (!a) throw new Error('Nessun allenamento in corso: proponi invece una modifica al piano con proponi_piano.');
     const err = [], ops = (d.operazioni || []).map(o => {
       const nm = id => A.EXM[id]?.n || id;
       if (o.tipo === 'sostituisci') { if (!a.items.some(i => i.ex === o.esercizio_id)) err.push(`${o.esercizio_id} non è nella seduta`); if (!A.EXM[o.nuovo_id]) err.push(`id sconosciuto: ${o.nuovo_id}`); else if (!A.available(o.nuovo_id)) err.push(`${o.nuovo_id} non è disponibile (${A.whyNot(o.nuovo_id)})`); return {...o, desc:`Sostituisci ${nm(o.esercizio_id)} con ${nm(o.nuovo_id)}`}; }
       if (o.tipo === 'aggiungi') { if (!A.EXM[o.esercizio_id]) err.push(`id sconosciuto: ${o.esercizio_id}`); return {...o, desc:`Aggiungi ${nm(o.esercizio_id)}${o.serie ? ` (${o.serie}×${o.rep_min || 8}–${o.rep_max || 12})` : ''}`}; }
       if (o.tipo === 'rimuovi') { if (!a.items.some(i => i.ex === o.esercizio_id)) err.push(`${o.esercizio_id} non è nella seduta`); return {...o, desc:`Togli ${nm(o.esercizio_id)}`}; }
       if (!a.items.some(i => i.ex === o.esercizio_id)) err.push(`${o.esercizio_id} non è nella seduta`);
       return {...o, desc:`${nm(o.esercizio_id)}: ${[o.serie && o.serie + ' serie', o.rep_min && `${o.rep_min}–${o.rep_max} reps`, o.rir != null && 'RIR ' + o.rir, o.recupero_s && 'recupero ' + o.recupero_s + 's'].filter(Boolean).join(', ')}`};
     });
     if (err.length) throw new Error('Proposta non valida: ' + err.join('; '));
     A.S.chat.push({role:'assistant', kind:'session', data:{motivazione:d.motivazione || '', operazioni:ops, wk:a.id}, status:'pending', t:Date.now()}); A.save(); drawMsgs();
     return 'Proposta mostrata: la persona può applicarla con un tocco.';
   }},
  {name:'salva_nota_coach', description:'Salva una nota duratura sulla persona (infortuni, preferenze, attrezzi, disponibilità), che vedrai nelle prossime conversazioni. Breve, una frase.',
   inputSchema:{type:'object', required:['nota'], properties:{nota:{type:'string'}}},
   execute({nota}){ const t = String(nota).trim().slice(0, 200); if (!t) return 'vuota'; A.S.coachNotes = A.S.coachNotes || []; if (!A.S.coachNotes.some(n => n.t === t)) { A.S.coachNotes.push({t, d:A.dstr()}); if (A.S.coachNotes.length > 25) A.S.coachNotes.shift(); A.save(); } return 'Nota salvata.'; }}
];

const STLAB = {leggi_libreria_esercizi:'Scelgo gli esercizi…', leggi_storico:'Leggo il tuo storico…', leggi_progressi:'Analizzo i progressi…', proponi_piano:'Preparo la scheda del piano…', proponi_modifica_seduta:'Preparo la modifica…', salva_nota_coach:'Prendo nota…'};
function setStatus(t){ status = t; const el = chatRoot?.querySelector('.bub.ai.cur .sub'); if (el) el.textContent = t; else drawMsgs(); }
const TOOLS_RUN = TOOLS.map(t => ({...t, execute:async a => { setStatus(STLAB[t.name] || 'Ci penso…'); return t.execute(a); }}));
function applyPlan(d){
  const S = A.S, map = {};
  (d.nuovi_esercizi || []).forEach(n => { const id = 'c_' + A.uid(); map[n.id] = id; S.custom.push({id, n:n.nome, v:n.nome, eq:['bil','man','mac','cav','cor'].includes(n.attrezzo) ? n.attrezzo : 'man', t:n.tipo === 'c' ? 'c' : 'i', m:[MUSCLES.includes(n.muscolo) ? n.muscolo : 'addome'], s:[], x:n.esecuzione || [], e:[], custom:true}); });
  A.buildEx();
  const days = d.giorni.map(g => ({id:A.uid(), name:g.nome, items:g.esercizi.map(x => ({ex:map[x.id] || x.id, sets:x.serie, lo:x.rep_min, hi:x.rep_max, rir:x.rir, rest:x.recupero_s, note:x.nota || '', ss:!!x.ss})).filter(it => A.EXM[it.ex])}));
  const cur = A.activePlan();
  if (d.sostituisci_attivo && cur) { cur.name = d.nome; cur.days = days; cur.created = A.dstr(); }
  else { const p = {id:A.uid(), name:d.nome, created:A.dstr(), days}; S.plans.push(p); S.activePlan = p.id; }
  S.nextDay = 0; A.save(); A.toast('Piano applicato'); if (A.cur !== 'coach') A.render();
  return true;
}
function applySession(d){
  const a = A.S.active; if (!a || a.id !== d.wk) return false;
  const R = A.S.settings.rest;
  for (const o of d.operazioni) {
    const i = a.items.findIndex(x => x.ex === o.esercizio_id);
    if (o.tipo === 'sostituisci' && i >= 0) { a.items[i].ex = o.nuovo_id; a.items[i].sets.forEach(s => { if (!s.done) { s.w = ''; s.r = ''; } }); }
    else if (o.tipo === 'rimuovi' && i >= 0) a.items.splice(i, 1);
    else if (o.tipo === 'aggiungi') { const c = A.EXM[o.esercizio_id]?.t === 'c'; a.items.push({ex:o.esercizio_id, plan:{lo:o.rep_min || (c ? 6 : 10), hi:o.rep_max || (c ? 10 : 15), rir:o.rir ?? 2, rest:o.recupero_s || (c ? R.c : R.i)}, note:'', sets:Array.from({length:o.serie || 3}, () => ({w:'', r:'', rir:null, done:false}))}); }
    else if (o.tipo === 'parametri' && i >= 0) {
      const it = a.items[i]; if (o.rep_min) it.plan.lo = o.rep_min; if (o.rep_max) it.plan.hi = Math.max(o.rep_max, it.plan.lo); if (o.rir != null) it.plan.rir = o.rir; if (o.recupero_s) it.plan.rest = o.recupero_s;
      if (o.serie) { while (it.sets.length < o.serie) it.sets.push({w:'', r:'', rir:null, done:false}); while (it.sets.length > o.serie && !it.sets[it.sets.length - 1].done) it.sets.pop(); }
    }
  }
  A.save(); if (A.wkOpen()) A.drawWorkout(); A.toast('Seduta aggiornata');
  return true;
}

function buildInput(){
  const C = (A.S.chat || []).slice(-24), out = [{role:'user', content:systemText() + '\n\nConferma di aver capito.'}, {role:'assistant', content:'Ho capito. Sono pronto.'}];
  for (const m of C) {
    let role, content;
    if (m.kind) { role = 'assistant'; content = `[Ho mostrato una proposta ${m.kind === 'plan' ? 'di piano "' + m.data.nome + '"' : 'di modifica alla seduta'}: ${m.status === 'applied' ? 'la persona l’ha APPLICATA' : m.status === 'pending' ? 'in attesa di decisione' : 'la persona l’ha SCARTATA'}]`; }
    else { role = m.role; content = m.text || (m.role === 'assistant' ? '(nessuna risposta)' : ''); }
    if (!content) continue;
    const last = out[out.length - 1];
    if (last.role === role) last.content += '\n\n' + content; else out.push({role, content});
  }
  while (out.length && out[out.length - 1].role !== 'user') out.pop();
  return out;
}
async function send(text){
  if (busy || !SAMPLE) return;
  const C = A.S.chat = A.S.chat || [];
  C.push({role:'user', text, t:Date.now()});
  const am = {role:'assistant', text:'', t:Date.now()}; C.push(am); curAm = am;
  busy = true; ctrl = new AbortController(); drawMsgs();
  try {
    const big = /piano|programma|scheda/i.test(text);
    status = big ? 'Preparo il piano: di solito 20–60 secondi…' : 'Ci penso…';
    clearTimeout(stTimer); stTimer = setTimeout(() => { if (busy) setStatus('Ancora un attimo, sto completando…'); }, 45000);
    const killer = setTimeout(() => ctrl && ctrl.abort(), 360000);
    try { wakeL = await navigator.wakeLock?.request('screen'); } catch(e) {}
    const res = await SAMPLE(buildInput(), {cache:false, modelTier:'default', tools:TOOLS_RUN, signal:ctrl.signal,
      onText:({text:t}) => { am.text = t; const el = chatRoot?.querySelector('.bub.ai.cur'); if (el) { el.innerHTML = md(t); const m = chatRoot.querySelector('#msgs'); m.scrollTop = m.scrollHeight; } else drawMsgs(); }});
    clearTimeout(killer);
    am.text = res.text || am.text;
    if (res.truncated) am.err = 'Risposta troncata.';
  } catch(e) {
    eDet = (e?.code ? e.code + ': ' : '') + (e?.message || '');
    am.text = e?.text || am.text;
    if (e?.name === 'AbortError' || e?.code === 'aborted') am.err = am.text ? '' : 'Interrotto: se ci metteva troppo, riprova con una richiesta più semplice.';
    else am.err = e?.code === 'bad_key' ? 'La chiave Gemini non funziona: controllala in Coach → cambia.' : e?.code === 'network' ? 'La connessione con Google si è interrotta durante la risposta. Succede spesso se lo schermo si spegne o se cambi app mentre il coach lavora: riprova tenendo l’app aperta.' : e?.code === 'timeout' ? 'Google non ha risposto in tempo, anche con un modello più veloce. Riprova tra qualche minuto: sul piano gratuito a volte le richieste restano in coda.' : e?.code === 'busy' ? 'I server di Google sono sovraccarichi in questo momento: riprova tra qualche minuto.' : e?.code === 'rate_limited' ? (H.engine === 'gemini' ? 'Limite del piano gratuito raggiunto: riprova tra un po’ (i limiti giornalieri si azzerano ogni giorno).' : 'Troppe richieste ravvicinate: riprova tra un minuto.') : e?.code === 'not_granted' ? 'Serve il permesso per usare Claude in questa app.' : 'Non sono riuscito a rispondere. Riprova.';
  }
  // sposta la risposta testuale dopo le proposte create durante la risposta, se è vuota la toglie
  const idx = C.indexOf(am);
  if (!am.text && !am.err) C.splice(idx, 1);
  try { wakeL && wakeL.release(); } catch(e) {} wakeL = null;
  if (am.err && eDet) am.det = eDet; eDet = '';
  busy = false; ctrl = null; curAm = null; status = ''; clearTimeout(stTimer); A.save(); drawMsgs(); if (H.engine === 'gemini' && A.cur === 'coach' && !A.wkOpen()) { const f = document.querySelector('#view p.sub'); if (f) f.firstChild.textContent = 'Motore: Gemini gratuito (' + gGet(GM) + ') · '; }
}


// ============ MOTORE GEMINI (versione fuori da Claude) ============
const GK = 'carico.gemini', GM = 'carico.gemini.model', GL = 'carico.gemini.list';
const gGet = k => { try { return localStorage.getItem(k) || ''; } catch(e) { return ''; } };
const gSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch(e) {} };
const GURL = 'https://generativelanguage.googleapis.com/v1beta/';
const STATUS = {leggi_storico:'Leggo il tuo storico…', leggi_progressi:'Analizzo i progressi…', leggi_libreria_esercizi:'Scelgo gli esercizi…', proponi_piano:'Preparo la proposta di piano…', proponi_modifica_seduta:'Preparo la modifica…', salva_nota_coach:'Salvo una nota…'};
function cleanSchema(sc){
  if (!sc || typeof sc !== 'object') return sc;
  if (sc.type === 'object' && (!sc.properties || !Object.keys(sc.properties).length)) return undefined;
  const o = {}; for (const k of ['type', 'description', 'enum', 'required']) if (sc[k] != null) o[k] = sc[k];
  if (sc.properties) { o.properties = {}; for (const [k, v] of Object.entries(sc.properties)) o.properties[k] = cleanSchema(v); }
  if (sc.items) o.items = cleanSchema(sc.items);
  return o;
}
let gThink = {thinkingLevel:'low'};
function geminiSample(key, model){
  return async (input, opts = {}) => {
    const sys = input[0].content.replace(/\n\nConferma di aver capito\.$/, '');
    const contents = input.slice(2).map(m => ({role:m.role === 'assistant' ? 'model' : 'user', parts:[{text:m.content}]}));
    const tools = opts.tools?.length ? [{functionDeclarations:opts.tools.map(t => { const d = {name:t.name, description:t.description}; const ps = cleanSchema(t.inputSchema); if (ps) d.parameters = ps; return d; })}] : undefined;
    let full = '', switched = false;
    const T0 = Date.now();
    // una chiamata in streaming: la connessione resta viva e il timeout scatta solo se non arriva nulla per 70 s
    const once = async () => {
      const ac = new AbortController(); let idle = null, why = '';
      const bump = () => { clearTimeout(idle); idle = setTimeout(() => { why = 'timeout'; ac.abort(); }, 70000); };
      const stop = () => { why = 'user'; ac.abort(); };
      opts.signal?.addEventListener('abort', stop); bump();
      try {
        const r = await fetch(`${GURL}models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {method:'POST', headers:{'content-type':'application/json', 'x-goog-api-key':key}, signal:ac.signal,
          body:JSON.stringify({systemInstruction:{parts:[{text:sys}]}, contents, tools, generationConfig:{temperature:.6, maxOutputTokens:8192, ...(gThink ? {thinkingConfig:gThink} : {})}})});
        if (!r.ok) return {resp:r};
        const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', txt = '', finish = null; const parts = [];
        for (;;) {
          const {value, done} = await rd.read(); if (done) break; bump();
          buf += dec.decode(value, {stream:true}); let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue;
            let j; try { j = JSON.parse(line.slice(5)); } catch(e) { continue; }
            if (j.error) { const er = new Error(j.error.message || 'errore'); er.code = j.error.code === 429 ? 'rate_limited' : 'error'; throw er; }
            const c = j.candidates?.[0]; if (c?.finishReason) finish = c.finishReason;
            for (const p of c?.content?.parts || []) {
              parts.push(p);
              if (p.text && !p.thought) { txt += p.text; opts.onText?.({text:(full ? full + '\n\n' : '') + txt, delta:p.text}); }
              else if (p.functionCall) opts.onStatus?.(STATUS[p.functionCall.name] || 'Il coach sta lavorando…');
            }
          }
        }
        return {parts, txt, finish};
      } catch(e) {
        if (why === 'user' || opts.signal?.aborted) { const er = new Error('interrotto'); er.name = 'AbortError'; throw er; }
        if (typeof e.code === 'string') throw e;
        const er = new Error(why === 'timeout' ? 'nessun dato da Google per 70 secondi' : (e.message || 'rete')); er.code = why === 'timeout' ? 'timeout' : 'network'; er.text = full; throw er;
      } finally { clearTimeout(idle); opts.signal?.removeEventListener('abort', stop); }
    };
    const fallback = async () => {
      let ids = []; try { ids = JSON.parse(gGet(GL) || '[]'); } catch(e) {}
      if (!ids.length) { try { ids = (await geminiModels(key)).map(m => m.id); gSet(GL, JSON.stringify(ids)); } catch(e) {} }
      const ok = x => x !== model && !/preview|exp|pro/.test(x);
      return ids.find(x => ok(x) && /flash-lite/.test(x)) || ids.find(x => ok(x) && /flash/.test(x)) || null;
    };
    for (let step = 0; step < 8; step++) {
      if (Date.now() - T0 > 300000) { const er = new Error('oltre 5 minuti'); er.code = 'timeout'; er.text = full; throw er; }
      opts.onStatus?.(step === 0 ? 'Il coach sta pensando…' : 'Il coach sta scrivendo la risposta…');
      let res;
      try { res = await once(); }
      catch(e) {
        if (e.code === 'network' && !document.hidden) { await new Promise(r => setTimeout(r, 1500)); res = await once(); }
        else if (e.code === 'timeout' && !switched) {
          const alt = await fallback(); if (!alt) throw e;
          switched = true; model = alt; gSet(GM, alt); opts.onStatus?.('Il modello era lento, passo a ' + alt + '…'); A.toast('Passato al modello più veloce: ' + alt);
          res = await once();
        } else throw e;
      }
      if (res.resp) {
        const r = res.resp;
        if (r.status === 400 && gThink) { const jt = await r.clone().json().catch(() => ({})); if (/thinking/i.test(jt.error?.message || '')) { gThink = gThink.thinkingLevel ? {thinkingBudget:1024} : null; step--; continue; } }
        const j = await r.json().catch(() => ({}));
        const er = new Error(j.error?.message || 'HTTP ' + r.status);
        er.code = r.status === 500 || r.status === 503 ? 'busy' : r.status === 429 ? 'rate_limited' : (r.status === 400 && /api key/i.test(er.message)) || r.status === 401 || r.status === 403 ? 'bad_key' : 'error';
        er.text = full; throw er;
      }
      const {parts, txt, finish} = res;
      contents.push({role:'model', parts:parts.length ? parts : [{text:''}]});
      if (txt) full += (full ? '\n\n' : '') + txt;
      const calls = parts.filter(p => p.functionCall);
      if (!calls.length) return {text:full, truncated:finish === 'MAX_TOKENS'};
      const resp = [];
      for (const p of calls) {
        const t = opts.tools.find(x => x.name === p.functionCall.name); let out;
        try { out = t ? await t.execute(p.functionCall.args || {}) : {errore:'strumento sconosciuto'}; } catch(e) { out = {errore:e.message}; }
        resp.push({functionResponse:{name:p.functionCall.name, response:(out && typeof out === 'object' && !Array.isArray(out)) ? out : {risultato:out}}});
      }
      contents.push({role:'user', parts:resp});
    }
    return {text:full, truncated:true};
  };
}
async function geminiModels(key){
  const r = await fetch(`${GURL}models?pageSize=200`, {headers:{'x-goog-api-key':key}});
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error?.message || 'HTTP ' + r.status); }
  const j = await r.json();
  return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name) && !/image|tts|audio|live|embed|robotics|computer/i.test(m.name))
    .map(m => ({id:m.name.replace(/^models\//, ''), label:m.displayName || m.name}));
}
function pickDefault(list){
  const ids = list.map(m => m.id);
  return ['gemini-flash-latest'].find(x => ids.includes(x)) || ids.find(x => /flash/.test(x) && !/lite|preview|exp|pro/.test(x)) || ids.find(x => /flash/.test(x)) || ids[0];
}
function geminiSetup(){
  const key = gGet(GK), model = gGet(GM);
  A.openModal(A.shh('Motore del coach') + `
  <p>Il coach di questa versione usa <b>Gemini di Google</b> con il piano gratuito. Serve una chiave personale, gratis, che resta salvata solo su questo telefono.</p>
  <ol class="steps"><li>Apri <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> ed entra con il tuo account Google.</li><li>Tocca <b>Create API key</b> (o "Crea chiave API") e copiala.</li><li>Incollala qui sotto e tocca Verifica.</li></ol>
  <label class="f"><span>Chiave API Gemini</span><input class="inp" id="gk" autocomplete="off" spellcheck="false" placeholder="AIza…" value="${esc(key)}"></label>
  <div id="gmw">${model ? `<label class="f"><span>Modello</span><select class="inp" id="gm"><option>${esc(model)}</option></select></label>` : ''}</div>
  <p class="sub">Nota: con il piano gratuito Google può usare i messaggi e i dati inviati al coach (piano, allenamenti, note) per migliorare i suoi prodotti. Ci sono anche limiti giornalieri di utilizzo.</p>
  <div class="row"><button class="btn dng" id="gdel"${key ? '' : ' hidden'}>Rimuovi chiave</button><span class="sp"></span><button class="btn pri" id="gok">Verifica e salva</button></div>`, sh => {
    const ok = sh.querySelector('#gok');
    if (key) geminiModels(key).then(l => fillModels(sh, l, model)).catch(() => {});
    ok.onclick = async () => {
      const k = sh.querySelector('#gk').value.trim(); if (!k) { A.toast('Incolla la chiave'); return; }
      ok.disabled = true; ok.textContent = 'Verifico…';
      try {
        const list = await geminiModels(k); if (!list.length) throw new Error('nessun modello disponibile');
        const sel = sh.querySelector('#gm'); const chosen = sel && list.some(m => m.id === sel.value) ? sel.value : pickDefault(list);
        gSet(GK, k); gSet(GM, chosen); gSet(GL, JSON.stringify(list.map(m => m.id))); SAMPLE = geminiSample(k, chosen); H.ai = true;
        A.closeModal(); A.toast('Coach attivo'); A.render(); if (A.wkOpen()) A.drawWorkout();
        if (H.pending) { const f = H.pending; H.pending = null; setTimeout(f, 100); }
      } catch(e) { ok.disabled = false; ok.textContent = 'Verifica e salva'; A.toast('Chiave non valida o rete assente'); }
    };
    sh.querySelector('#gdel').onclick = () => { gSet(GK, ''); gSet(GM, ''); SAMPLE = null; A.closeModal(); A.render(); };
  });
}
function fillModels(sh, list, cur){
  const w = sh.querySelector('#gmw'); if (!w) return;
  const sel = cur && list.some(m => m.id === cur) ? cur : pickDefault(list);
  w.innerHTML = `<label class="f"><span>Modello</span><select class="inp" id="gm">${list.map(m => `<option value="${esc(m.id)}"${m.id === sel ? ' selected' : ''}>${esc(m.label)} (${esc(m.id)})</option>`).join('')}</select></label>`;
}
function webSpeech(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
  let rec = null; const cb = {p:() => {}, f:() => {}, s:() => {}};
  return {
    start(){ rec = new SR(); rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = true;
      rec.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) cb.f({text:t.trim()}); else interim += t; } if (interim) cb.p({text:interim.trim()}); };
      rec.onend = () => cb.s({state:'idle', reason:'stopped'}); rec.onerror = () => cb.s({state:'idle', reason:'error'});
      rec.start(); cb.s({state:'listening'}); return Promise.resolve(); },
    stop(){ try { rec && rec.stop(); } catch(e) {} return Promise.resolve(); },
    onPartial(f){ cb.p = f; }, onFinal(f){ cb.f = f; }, onState(f){ cb.s = f; }
  };
}

// ============ BACKUP ============
async function initDownloads(){ DL = await claude.use('downloads'); if (DL) H.download = (name, text) => DL.save({filename:name, data:text}).then(() => A.toast('File salvato')).catch(() => A.toast('Download annullato')); }

// ============ AVVIO ============
H.engine = 'claude'; H.aiName = 'Claude';
if (window.claude && claude.use) {
  claude.use('sample').then(s => { SAMPLE = s; H.ai = !!s; H.aiChecked = true; A.render(); if (A.wkOpen()) A.drawWorkout(); }).catch(() => { H.aiChecked = true; });
  claude.use('dictation').then(d => { DICT = d; }).catch(() => {});
  initDownloads().catch(() => {});
  initCloud().catch(() => {});
} else {
  H.engine = 'gemini'; H.aiName = 'il coach'; H.ai = true; H.aiChecked = true; DICT = webSpeech();
  const k = gGet(GK), m = gGet(GM); if (k && m) SAMPLE = geminiSample(k, m);
  H.setupEngine = geminiSetup;
}
};
