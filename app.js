{
// ============ STATO ============
const KEY = 'carico.v1';
const VERSION = '2.3 · 8 dicembre';
const DEF = {v:1, profile:null,
  settings:{inc:{bil:2.5,man:2,mac:5,cav:2.5,cor:2.5,kb:4}, rest:{c:150,i:90}, deload:false, sound:true, vibe:true, theme:'auto'},
  plans:[], activePlan:null, nextDay:0, workouts:[], active:null, measures:[], custom:[], coachNotes:[], chat:[], gear:null, excluded:[]};
const H = {state(){}, putWorkout(){}, delWorkout(){}, putMeasure(){}, delMeasure(){}, replaceAll(){}, download:null, ai:false};
let S = null;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch(e) {}
if (!S) S = structuredClone(DEF);
else {
  const d = structuredClone(DEF);
  S = {...d, ...S, settings:{...d.settings, ...(S.settings||{}), inc:{...d.settings.inc, ...((S.settings||{}).inc||{})}, rest:{...d.settings.rest, ...((S.settings||{}).rest||{})}}};
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} H.state(); }
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch(e) {}

// ============ UTILITÀ ============
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const pad = n => String(n).padStart(2,'0');
const dstr = (d=new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pdate = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const fdate = (s, o={day:'numeric', month:'short'}) => pdate(s).toLocaleDateString('it-IT', o);
const fnum = (n, dg=1) => (n==null||n==='') ? '' : Number(n).toLocaleString('it-IT', {maximumFractionDigits:dg});
const pnum = v => { if (v===''||v==null) return null; const n = parseFloat(String(v).replace(',','.')); return isFinite(n) ? n : null; };
const fdur = ms => { const m = Math.round(ms/60000); return m >= 60 ? `${Math.floor(m/60)} h ${m%60} min` : `${m} min`; };
const mmss = s => `${Math.floor(s/60)}:${pad(Math.max(0,s%60))}`;
const ICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';
const IX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const IDOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

let EXM = {};
function buildEx(){ EXM = {}; for (const e of window.EXERCISES) EXM[e.id] = e; for (const e of S.custom) EXM[e.id] = e; }
buildEx();
const exName = id => EXM[id]?.n || 'Esercizio rimosso';
const allEx = () => [...window.EXERCISES, ...S.custom].sort((a,b) => a.n.localeCompare(b.n, 'it'));
// attrezzatura: S.gear = null significa palestra completa
const GEARN = {}; (window.GEAR || []).forEach(g => g.items.forEach(([k, l]) => GEARN[k] = l));
const missing = id => { const e = EXM[id]; if (!e || !S.gear) return []; return (e.req || []).filter(r => !S.gear.includes(r)); };
const available = id => !!EXM[id] && !(S.excluded || []).includes(id) && (EXM[id].custom || !missing(id).length);
const whyNot = id => (S.excluded || []).includes(id) ? 'escluso da te' : missing(id).length ? 'manca: ' + missing(id).map(r => GEARN[r] || r).join(', ') : '';

function applyTheme(){ const t = S.settings.theme; if (t==='auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t; }
applyTheme();

let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

// ============ MODALI ============
let mdClose = null;
function openModal(html, mount, onClose){
  $('#sheet').innerHTML = '<div class="grab"></div>' + html;
  $('#md').classList.add('on'); document.body.style.overflow = 'hidden';
  mdClose = onClose || null;
  if (mount) mount($('#sheet'));
}
function closeModal(){ $('#md').classList.remove('on'); $('#sheet').innerHTML = ''; document.body.style.overflow = ''; const f = mdClose; mdClose = null; if (f) f(); }
$('#md').addEventListener('click', e => { if (e.target.id === 'md') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#md').classList.contains('on')) closeModal(); });
function shh(title){ return `<div class="shh"><h2>${esc(title)}</h2><button class="ib" data-close aria-label="Chiudi">${IX}</button></div>`; }
$('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
function confirmBox(msg, okLabel, fn){
  openModal(shh('Conferma') + `<p>${esc(msg)}</p><div class="row"><button class="btn" data-close>Annulla</button><span class="sp"></span><button class="btn pri" id="cOk">${esc(okLabel)}</button></div>`,
    sh => sh.querySelector('#cOk').onclick = () => { closeModal(); fn(); });
}

// ============ PROGRESSIONE ============
// e1RM con ripetizioni in riserva: peso × (1 + (reps + RIR) / 30)
const LV = {principiante:.025, intermedio:.0125, avanzato:.006};
const est = (w, r, rir) => w * (1 + (r + (rir||0)) / 30);
const e1 = (w, r) => w * (1 + r / 30);
const roundW = (w, inc) => Math.max(0, Math.round(w / inc) * inc);
const incOf = id => S.settings.inc[EXM[id]?.eq || 'bil'] || 2.5;

function lastSession(exId){
  for (let i = S.workouts.length - 1; i >= 0; i--) {
    const it = S.workouts[i].items.find(x => x.ex === exId && x.sets.some(s => s.done));
    if (it) return {wk:S.workouts[i], sets:it.sets.filter(s => s.done)};
  }
  return null;
}
function stepFrom(ls, p, inc, lo, hi, rir){
  const rL = ls.rir ?? rir;
  if (!(ls.w > 0)) { // corpo libero
    const r = ls.r + (rL >= rir ? 1 : 0);
    return {w:0, r, note: r > hi ? 'Hai superato il range: aggiungi zavorra' : ''};
  }
  const T = est(ls.w, ls.r, rL) * (1 + p);
  const at = w => Math.round(30 * (T / w - 1) - rir);
  let r0 = at(ls.w);
  if (rL >= rir) r0 = Math.max(r0, ls.r + 1);
  if (r0 <= hi) {
    if (r0 < lo && ls.w - inc > 0) { const w = roundW(ls.w - inc, inc); return {w, r:Math.min(hi, Math.max(lo, at(w))), note:'Peso ridotto per rientrare nel range'}; }
    return {w:ls.w, r:Math.max(1, r0)};
  }
  for (let k = 1; k <= 3; k++) {
    const w = roundW(ls.w + k * inc, inc), rr = at(w);
    if (rr <= hi && rr >= lo) return {w, r:rr, up:true};
    if (rr < lo) break;
  }
  return {w:ls.w, r:Math.min(r0, hi + 3), note:'Salto di peso troppo grande: aggiungi ripetizioni'};
}
function recommend(exId, idx, plan, todaySets){
  const inc = incOf(exId), p = LV[S.profile?.level || 'intermedio'];
  const {lo, hi, rir} = plan;
  let rec = null;
  const last = lastSession(exId);
  if (last) rec = stepFrom(last.sets[Math.min(idx, last.sets.length - 1)], p, inc, lo, hi, rir);
  const prev = (todaySets || []).slice(0, idx).filter(s => s.done && s.r > 0).pop();
  if (prev) { // adatta alle serie già fatte oggi
    if (prev.w > 0) {
      const T = est(prev.w, prev.r, prev.rir ?? rir);
      let w = prev.w, r = Math.round(30 * (T / w - 1) - rir);
      if (r < lo - 1 && w - inc > 0) { w = roundW(w - inc, inc); r = Math.round(30 * (T / w - 1) - rir); }
      rec = {w, r:Math.max(1, Math.min(r, hi + 2)), note: rec?.note && rec.w === w ? rec.note : ''};
    } else rec = {w:0, r: (prev.rir ?? rir) >= rir ? prev.r : Math.max(1, prev.r - 1)};
  }
  if (rec && S.settings.deload) rec = {w:roundW(rec.w * .85, inc), r:Math.min(hi, Math.max(lo, rec.r)), note:'Settimana di scarico: −15% e RIR più alto'};
  return rec;
}

// ============ GENERATORE PIANI ============
const PAT = {
  squat:['squat','hack_squat','leg_press','front_squat','squat_smith','goblet','squat_kb','squat_man','bulgaro','squat_box','squat_corpo'],
  legpress:['leg_press','hack_squat','leg_press_orizzontale','bulgaro','step_up','goblet','squat_kb','split_squat','affondi','step_up_corpo','squat_corpo'],
  lunge:['bulgaro','affondi','affondi_indietro','split_squat','step_up','affondi_bil','step_up_corpo','affondi_corpo'],
  hinge:['rdl','stacco','rdl_man','stacco_gambe_tese','good_morning','rdl_kb','rdl_unilaterale','kb_swing','pull_through','ponte_glutei'],
  hingeF:['stacco','stacco_trap','stacco_sumo','rdl','rdl_man','rdl_kb','kb_swing','rdl_unilaterale','ponte_glutei'],
  quadiso:['leg_ext','leg_ext_unilaterale','goblet','squat_kb','split_squat','affondi','step_up_corpo','squat_corpo'],
  curl_leg:['leg_curl_seduto','leg_curl_sdraiato','leg_curl_piedi','nordic','rdl_man','rdl_kb','rdl_unilaterale','ponte_glutei'],
  glute:['hip_thrust','hip_thrust_mac','hip_thrust_smith','hip_thrust_man','ponte_glutei_bil','kb_swing','pull_through','calcio_cavo','abductor','abduzioni_cavo','abduzioni_elastico','ponte_glutei'],
  calf:['calf_piedi','calf_seduto','calf_smith','calf_leg_press','calf_man','calf_corpo'],
  hpush:['panca_piana','panca_man','chest_press','panca_smith','panca_man_neutra','panca_decl','dip','piegamenti_decl','spinte_elastico','piegamenti'],
  ipush:['panca_incl_man','panca_incl','chest_press_incl','panca_incl_smith','chest_press','landmine_press','piegamenti_decl','piegamenti_incl','piegamenti'],
  fly:['croci_cavi','pec_deck','croci_cavi_basso','croci_cavi_alto','croci_man','croci_incl_man','pullover_man'],
  vpush:['military','lento_man','shoulder_press_mac','arnold','lento_man_piedi','lento_smith','push_press','landmine_press','lento_kb','piegamenti_decl'],
  lat:['alzate_lat','alzate_lat_cavo','alzate_lat_macchina','tirate_cavo','tirate_mento','alzate_lat_elastico'],
  rear:['face_pull','reverse_pec','alzate_post','alzate_post_cavo','alzate_post_panca','rematore_alto_cavo','y_raise','face_pull_elastico'],
  vpull:['lat_machine','trazioni','lat_presa_stretta','trazioni_supine','trazioni_neutre','lat_supina','trazioni_assistite','lat_braccio','trazioni_elastico','pullover_cavo'],
  hpull:['pulley','rematore_bil','rematore_man','rematore_mac','rematore_panca_incl','rematore_tbar','rematore_cavo_braccio','rematore_supino','rematore_pendlay','rematore_kb','rematore_inverso','rematore_elastico'],
  bi:['curl_man','curl_bil','hammer','curl_panca_incl','curl_cavo','curl_ez','curl_scott','curl_bayesian','curl_spider','curl_concentrato','curl_martello_cavo','curl_scott_man','curl_scott_mac','curl_cavo_alto','curl_elastico'],
  tri:['pushdown','estensioni_sopra','french','estensioni_man','dip','pushdown_corda','kickback_cavo','french_man','tricipiti_macchina','estensioni_ez_seduto','panca_stretta','kickback_man','dip_panca','piegamenti_diamante','pushdown_elastico'],
  abs:['crunch_cavo','leg_raise','ab_wheel','crunch','crunch_macchina','ginocchia_petto_sbarra','leg_raise_panca','crunch_inverso','sit_up']
};
const TPL = {
  FA:{n:'Total body A', p:['squat','hpush','hpull','vpush','curl_leg','lat','bi','abs','rear','tri','calf']},
  FB:{n:'Total body B', p:['hinge','ipush','vpull','legpress','lat','tri','calf','abs','hpull','rear','bi']},
  FC:{n:'Total body C', p:['lunge','vpush','hpull','hpush','curl_leg','rear','bi','tri','abs','calf','lat']},
  UA:{n:'Parte alta A', p:['hpush','hpull','vpush','vpull','lat','bi','tri','rear','ipush','fly','abs']},
  UB:{n:'Parte alta B', p:['ipush','vpull','hpull','fly','lat','tri','bi','rear','hpush','bi','abs']},
  LA:{n:'Gambe A', p:['squat','hinge','quadiso','curl_leg','calf','abs','glute','legpress','lunge','abs']},
  LB:{n:'Gambe B', p:['hingeF','legpress','lunge','curl_leg','glute','calf','abs','quadiso','squat','abs']},
  PU:{n:'Spinta', p:['hpush','vpush','ipush','lat','tri','fly','tri','vpush','abs']},
  PL:{n:'Trazione', p:['vpull','hpull','hpull','rear','bi','bi','abs','vpull','rear']},
  LG:{n:'Gambe', p:['squat','hinge','quadiso','curl_leg','calf','glute','abs','legpress','lunge']}
};
const SPLIT = {2:['FA','FB'], 3:['FA','FB','FC'], 4:['UA','LA','UB','LB'], 5:['UA','LA','PU','PL','LG'], 6:['PU','PL','LG','PU','PL','LG']};
const SPLITN = {2:'Total body 2 giorni', 3:'Total body 3 giorni', 4:'Parte alta / gambe', 5:'Ibrido 5 giorni', 6:'Spinta / trazione / gambe'};

const AGT = {
  TA:{n:'Total body antagonista A', p:[['hpush','hpull'],['squat','curl_leg'],['vpush','vpull'],['bi','tri'],['lat','rear'],['calf','abs'],['ipush','vpull']]},
  TB:{n:'Total body antagonista B', p:[['ipush','vpull'],['hinge','quadiso'],['fly','rear'],['tri','bi'],['legpress','curl_leg'],['calf','abs'],['hpush','hpull']]},
  PS:{n:'Petto e schiena', p:[['hpush','hpull'],['ipush','vpull'],['fly','rear'],['hpush','hpull'],['abs','calf'],['bi','tri'],['ipush','vpull']]},
  G:{n:'Gambe', p:[['squat','curl_leg'],['legpress','hinge'],['quadiso','curl_leg'],['lunge','glute'],['calf','abs'],['legpress','curl_leg'],['calf','abs']]},
  SB:{n:'Spalle e braccia', p:[['vpush','vpull'],['bi','tri'],['lat','rear'],['bi','tri'],['abs','calf'],['vpush','vpull'],['lat','rear']]}
};
const AGSPLIT = {2:['TA','TB'], 3:['PS','G','SB'], 4:['PS','G','SB','TA'], 5:['PS','G','SB','TA','TB'], 6:['PS','G','SB','PS','G','SB']};
// stima della durata di una seduta (secondi): riscaldamento, 45 s per serie, recuperi, 1 min per cambio esercizio
const WORK = 45, WARM = 6 * 60;
function estDay(items){ return WARM + items.reduce((t, it) => t + it.sets * (WORK + (it.ss ? 15 : it.rest)) + 60, 0); }
const estMin = items => Math.round(estDay(items) / 60);
// adatta le serie al tempo: aggiunge serie finché c'è tempo, ne toglie se si sfora
function fitSets(items, budget, groups){
  groups = groups || items.map(it => [it]);
  const gEst = g => g.reduce((t, it) => t + WORK + (it.ss ? 15 : it.rest), 0);
  for (let guard = 0; guard < 60; guard++) {
    const free = budget - estDay(items);
    const cand = groups.filter(g => g[0].sets < 5 && gEst(g) <= free).sort((a, b) => a[0].sets - b[0].sets || (EXM[b[0].ex].t === 'c') - (EXM[a[0].ex].t === 'c'));
    if (!cand.length) break; cand[0].forEach(it => it.sets++);
  }
  for (let guard = 0; guard < 60 && estDay(items) > budget * 1.04; guard++) {
    const cand = groups.filter(g => g[0].sets > 2).sort((a, b) => (EXM[a[0].ex].t === 'c') - (EXM[b[0].ex].t === 'c') || b[0].sets - a[0].sets);
    if (!cand.length) break; cand[0].forEach(it => it.sets--);
  }
}
function mkItem(ex, pr, firstC){
  const e = EXM[ex], c = e.t === 'c';
  let lo, hi;
  if (pr.goal === 'forza') { if (c && firstC) { lo = 3; hi = 6; } else if (c) { lo = 6; hi = 8; } else { lo = 8; hi = 12; } }
  else if (pr.goal === 'generale') { [lo, hi] = c ? [8, 12] : [12, 15]; }
  else { [lo, hi] = c ? [6, 10] : [10, 15]; }
  let sets = pr.level === 'avanzato' && c ? 4 : 3;
  if ((pr.prio || []).some(m => e.m.includes(m))) sets++;
  const rir = pr.level === 'principiante' ? 2 : (c ? 2 : 1) - (pr.level === 'avanzato' ? 1 : 0);
  return {ex, sets, lo, hi, rir:Math.max(0, rir), rest:c ? S.settings.rest.c : S.settings.rest.i};
}
function generateAntagonist(pr){
  const okEq = e => available(e);
  const seen = {};
  const days = AGSPLIT[pr.days].map(code => {
    const t = AGT[code]; seen[code] = (seen[code] || 0) + 1; const k = seen[code] - 1;
    const used = new Set(), cnt = {};
    const pick = pat => { const c = PAT[pat].filter(e => EXM[e] && okEq(e)); if (!c.length) return null; const d = cnt[pat] = (cnt[pat] ?? -1) + 1; for (let j = 0; j < c.length; j++) { const x = c[(k + d + j) % c.length]; if (!used.has(x)) { used.add(x); return x; } } return null; };
    let pairs = t.p.map(([a, b]) => [pick(a), pick(b)]).filter(([a, b]) => a && b);
    const budget = (pr.minutes || 60) * 60;
    const pri = pp => pp.some(e => (pr.prio || []).some(m => EXM[e].m.includes(m)));
    const order = [...pairs.slice(0, 2), ...pairs.slice(2).filter(pri), ...pairs.slice(2).filter(pp => !pri(pp))];
    const groups = [], flat = () => groups.flat();
    for (const [a, b] of order) {
      const ia = mkItem(a, pr, false), ib = mkItem(b, pr, false);
      ia.sets = ib.sets = 3; ia.ss = true; ia.rest = 20; ib.rest = pr.goal === 'forza' ? 150 : 105;
      if (groups.length >= 2 && estDay([...flat(), {...ia, sets:2}, {...ib, sets:2}]) > budget) continue;
      groups.push([ia, ib]);
    }
    groups.sort((x, y) => pairs.findIndex(pp => pp[0] === x[0].ex) - pairs.findIndex(pp => pp[0] === y[0].ex));
    let firstC = true;
    groups.forEach(g => { if (g.some(it => EXM[it.ex].t === 'c')) { g.forEach(it => { if (EXM[it.ex].t === 'c') { const r = mkItem(it.ex, pr, firstC); it.lo = r.lo; it.hi = r.hi; } }); firstC = false; } });
    const items = flat();
    fitSets(items, budget, groups);
    return {id:uid(), name:t.n, items};
  });
  return {id:uid(), name:'Superserie antagoniste · ' + pr.days + ' giorni', created:dstr(), days};
}
function generatePlan(pr){
  if (pr.style === 'antagonisti') return generateAntagonist(pr);
  const okEq = e => available(e);
  const seen = {};
  const days = SPLIT[pr.days].map((code, di) => {
    const t = TPL[code]; seen[code] = (seen[code] || 0) + 1; const k = seen[code] - 1;
    const used = new Set(); const items = [];
    t.p.forEach((pat, pi) => {
      const c = PAT[pat].filter(e => EXM[e] && okEq(e));
      if (!c.length) return;
      const dupIdx = t.p.slice(0, pi).filter(x => x === pat).length;
      let start = (k + dupIdx) % c.length, ex = null;
      for (let j = 0; j < c.length; j++) { const cand = c[(start + j) % c.length]; if (!used.has(cand)) { ex = cand; break; } }
      if (ex) { used.add(ex); items.push(ex); }
    });
    const budget = (pr.minutes || 60) * 60;
    const pri = e => (pr.prio || []).some(m => EXM[e].m.includes(m));
    const order = [...items.slice(0, 2), ...items.slice(2).filter(pri), ...items.slice(2).filter(e => !pri(e))];
    const chosen = [];
    for (const ex of order) { const it = mkItem(ex, pr, false); if (pr.goal === 'forza' && EXM[ex].t === 'c') it.rest = 180; it.sets = Math.min(it.sets, 3); if (chosen.length < 3 || estDay([...chosen, {...it, sets:2}]) <= budget) chosen.push(it); }
    chosen.sort((a, b) => items.indexOf(a.ex) - items.indexOf(b.ex));
    let firstC = true;
    chosen.forEach(it => { if (EXM[it.ex].t === 'c') { const r = mkItem(it.ex, pr, firstC); it.lo = r.lo; it.hi = r.hi; firstC = false; } });
    fitSets(chosen, budget);
    return {id:uid(), name:t.n, items:chosen};
  });
  return {id:uid(), name:SPLITN[pr.days], created:dstr(), days};
}

// ============ ROUTING ============
const VIEWS = {oggi:vOggi, coach:() => H.viewCoach ? H.viewCoach() : ($('#view').innerHTML = '<h1 class="ttl">Coach</h1><div class="empty">Il coach funziona quando apri Carico dentro Claude.</div>'), piano:vPiano, storico:vStorico, progressi:vProgressi, esercizi:vEsercizi};
let cur = 'oggi';
function route(){
  const h = location.hash.slice(1); cur = VIEWS[h] ? h : 'oggi';
  document.querySelectorAll('nav.tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.t === cur ? 'page' : 'false'));
  render();
}
function mountDemos(root){
  if (!window.DEMO) return;
  root.querySelectorAll('[data-demo]').forEach(el => { if (el.dataset.dm) return; el.dataset.dm = 1; DEMO.mount(el, el.dataset.demo); });
  root.querySelectorAll('[data-xi]').forEach(el => { const go = e => { e.stopPropagation(); exInfo(el.dataset.xi); }; el.onclick = go; el.onkeydown = e => { if (e.key === 'Enter') go(e); }; });
}
function render(){ VIEWS[cur](); mountDemos($('#view')); }
window.addEventListener('hashchange', () => { route(); window.scrollTo(0,0); });

// ============ OGGI ============
let pickDay = null;
function activePlan(){ return S.plans.find(p => p.id === S.activePlan) || null; }
function weekKey(d){ const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dstr(x); }
function streakWeeks(){
  const wks = new Set(S.workouts.map(w => weekKey(pdate(w.date))));
  let n = 0, d = new Date(); if (!wks.has(weekKey(d))) d.setDate(d.getDate() - 7);
  while (wks.has(weekKey(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
function vOggi(){
  const v = $('#view'); const pl = activePlan();
  let h = `<h1 class="ttl">${new Date().toLocaleDateString('it-IT',{weekday:'long', day:'numeric', month:'long'})}</h1>`;
  if (S.active) {
    h += `<div class="card hero"><div class="row"><div class="tx" style="flex:1"><h2 class="h2" style="margin:0">Allenamento in corso</h2><div class="sub">${esc(S.active.name)} · iniziato ${new Date(S.active.start).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</div></div><button class="btn pri" id="resume">Riprendi</button></div></div>`;
  }
  if (!S.profile && !S.plans.length) {
    h += `<div class="card hero"><h2 class="h2" style="font-size:32px">Costruiamo il tuo piano</h2><p class="sub" style="margin:0 0 16px">Rispondi a poche domande: obiettivo, giorni, durata e attrezzatura. ${H.ai ? (H.engine === 'gemini' ? 'Il coach' : 'Claude') + ' prepara il programma su misura, poi puoi rivederlo con lui in chat. ' : 'Ti preparo un programma con serie, ripetizioni e recuperi. '}A ogni allenamento ti dico che peso usare.</p><button class="btn pri blk" id="wiz">Crea il mio piano</button></div>
    <div class="card"><b>Preferisci fare da solo?</b><p class="sub" style="margin:4px 0 12px">Puoi registrare un allenamento libero o costruire un piano a mano dalla sezione Piano.</p><button class="btn blk" id="free">Inizia un allenamento libero</button></div>`;
  } else if (pl && pl.days.length) {
    const di = pickDay ?? (S.nextDay % pl.days.length);
    const day = pl.days[di];
    h += `<div class="chips" role="group" aria-label="Scegli il giorno">${pl.days.map((d,i) => `<button class="chip" data-day="${i}" aria-pressed="${i===di}">${esc(d.name)}</button>`).join('')}</div>
    <div class="card hero" style="margin-top:10px"><div class="sub">${di === S.nextDay % pl.days.length ? 'Prossimo allenamento' : 'Allenamento scelto'} · ${esc(pl.name)}</div><h2 style="font-size:40px;margin:4px 0 8px">${esc(day.name)}</h2>${day.items.length ? `<div class="sub" style="margin:-4px 0 6px">${day.items.length} esercizi · durata stimata ≈ ${estMin(day.items)} min</div>` : ''}
    <ul class="list">${(ssI => day.items.map((it, ii) => { const r = recommend(it.ex, 0, it, []); return `<li class="li">${window.DEMO?.has(it.ex) ? `<span class="thumb" data-demo="${it.ex}" data-xi="${it.ex}" role="button" tabindex="0" aria-label="Guarda come si fa"></span>` : ''}<div class="tx"><b>${ssTag(ssI[ii])}${esc(exName(it.ex))}</b><small>${it.sets} serie · ${it.lo}–${it.hi} reps · RIR ${it.rir}</small></div><span class="tgt">${r ? (r.w ? fnum(r.w,2)+' kg' : 'corpo') + ' × ' + r.r : 'nuovo'}</span></li>`; }).join(''))(ssInfo(day.items)) || '<li class="li sub">Nessun esercizio in questo giorno.</li>'}</ul>
    <button class="btn pri blk" id="start" style="margin-top:12px" ${S.active ? 'disabled' : ''}>Inizia ${esc(day.name)}</button></div>
    <button class="btn blk ghost" id="free">Allenamento libero</button>`;
  } else {
    h += `<div class="card"><b>Nessun piano attivo</b><p class="sub" style="margin:4px 0 12px">Crea o attiva un piano nella sezione Piano, oppure registra un allenamento libero.</p><div class="row"><button class="btn pri" id="wiz">Genera un piano</button><button class="btn" id="free">Allenamento libero</button></div></div>`;
  }
  const now = Date.now(), wk7 = S.workouts.filter(w => now - w.start < 7*864e5);
  const vol7 = wk7.reduce((a,w) => a + wVol(w), 0);
  h += `<div class="tiles" style="margin-top:14px"><div class="tile"><b>${wk7.length}</b><span>allenamenti in 7 giorni</span></div><div class="tile"><b>${fnum(vol7/1000,1)}</b><span>tonnellate in 7 giorni</span></div><div class="tile"><b>${streakWeeks()}</b><span>settimane di fila</span></div></div>`;
  const last = S.workouts[S.workouts.length - 1];
  if (last) h += `<div class="card"><div class="sub">Ultimo allenamento</div><div class="row"><b style="flex:1">${esc(last.name)}</b><span class="sub">${fdate(last.date,{weekday:'short',day:'numeric',month:'short'})}</span></div><div class="sub">${fdur(last.end - last.start)} · ${wSets(last)} serie · ${fnum(wVol(last),0)} kg</div></div>`;
  v.innerHTML = h;
  v.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { pickDay = +b.dataset.day; render(); });
  v.querySelector('#wiz')?.addEventListener('click', wizard);
  v.querySelector('#free')?.addEventListener('click', () => startWorkout(null));
  v.querySelector('#resume')?.addEventListener('click', openWorkout);
  v.querySelector('#start')?.addEventListener('click', () => { const pl2 = activePlan(); startWorkout(pl2, pickDay ?? (S.nextDay % pl2.days.length)); });
}
// superserie: un esercizio con ss=true è collegato al successivo
function ssInfo(items){
  const out = []; let letter = 0;
  for (let i = 0; i < items.length; i++) {
    const prev = items[i - 1], it = items[i];
    if (prev?.ss && i > 0 && out[i - 1]) { out[i] = {l:out[i - 1].l, n:out[i - 1].n + 1, last:!it.ss}; continue; }
    if (it.ss && items[i + 1]) { out[i] = {l:String.fromCharCode(65 + letter++), n:1, last:false}; continue; }
    out[i] = null;
  }
  return out;
}
// riordina una lista di esercizi in coppie agonista/antagonista
const ANT = {petto:['dorsali'], dorsali:['petto','spalle'], spalle:['dorsali','deltoidi post.'], 'deltoidi post.':['spalle','petto'], bicipiti:['tricipiti'], tricipiti:['bicipiti'],
  quadricipiti:['femorali','glutei'], femorali:['quadricipiti'], glutei:['quadricipiti','adduttori'], adduttori:['glutei'], addome:['lombari','polpacci'], lombari:['addome'], polpacci:['addome'], trapezi:['petto','spalle'], avambracci:['bicipiti','tricipiti']};
function autoPair(items, restOf){
  const used = new Set(), out = []; let pairs = 0;
  const mus = it => EXM[it.ex]?.m || [];
  const anta = (a, b) => mus(a).some(m => (ANT[m] || []).some(x => mus(b).includes(x)));
  for (let i = 0; i < items.length; i++) {
    if (used.has(i)) continue; used.add(i);
    let j = -1;
    for (let k = i + 1; k < items.length; k++) if (!used.has(k) && anta(items[i], items[k]) && mus(items[i])[0] && (ANT[mus(items[i])[0]] || []).includes(mus(items[k])[0])) { j = k; break; }
    if (j < 0) for (let k = i + 1; k < items.length; k++) if (!used.has(k) && anta(items[i], items[k])) { j = k; break; }
    const a = items[i];
    if (j >= 0) {
      const b = items[j]; used.add(j); pairs++;
      a.ss = true; b.ss = false;
      restOf(a, b);
      out.push(a, b);
    } else { a.ss = false; out.push(a); }
  }
  return {list:out, pairs};
}
const ssTag = x => x ? `<span class="sstag">${x.l}${x.n}</span>` : '';
const doneSets = w => w.items.flatMap(it => it.sets.filter(s => s.done));
const wSets = w => doneSets(w).length;
const wVol = w => doneSets(w).reduce((a,s) => a + (s.w||0) * (s.r||0), 0);

// ============ WIZARD ============
let wizDraft = null;
function wizard(){
  const p = wizDraft || {style:'classico', ...(S.profile || {sex:'m', bw:'', level:'intermedio', goal:'ipertrofia', days:4, minutes:60, equip:'completa', prio:[]})};
  wizDraft = p;
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v,l]) => `<button type="button" data-v="${v}" aria-pressed="${String(p[k])===String(v)}">${l}</button>`).join('')}</div>`;
  openModal(shh('Il tuo piano') + `<form id="wf">
  <label class="f"><span>Obiettivo</span>${seg('goal',[['ipertrofia','Massa muscolare'],['forza','Forza'],['generale','Forma generale']])}</label>
  <label class="f"><span>Esperienza con i pesi</span>${seg('level',[['principiante','Meno di 1 anno'],['intermedio','1–3 anni'],['avanzato','Oltre 3 anni']])}</label>
  <label class="f"><span>Giorni a settimana</span>${seg('days',[[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']])}</label>
  <label class="f"><span>Durata della seduta</span>${seg('minutes',[[45,'45 min'],[60,'60 min'],[75,'75 min'],[90,'90 min']])}</label>
  <label class="f"><span>Stile di allenamento</span>${seg('style',[['classico','Classico'],['antagonisti','Superserie antagoniste']])}<small class="sub" style="display:block;margin-top:4px">Superserie: alterni una serie di un muscolo e una del suo antagonista (petto/schiena, bicipiti/tricipiti…), poi recuperi.</small></label>
  <div class="f"><span style="display:block;font-size:14px;font-weight:600;margin-bottom:6px">Attrezzatura</span><div class="row" style="flex-wrap:nowrap"><span class="sub" style="flex:1" id="wgear">${esc(gearSummary())}</span><button type="button" class="btn sm" id="wgearb">Scegli</button></div></div>
  <label class="f"><span>Muscoli su cui insistere (facoltativo)</span><div class="seg" data-multi="prio">${['petto','dorsali','spalle','bicipiti','tricipiti','quadricipiti','femorali','glutei','polpacci','addome'].map(m => `<button type="button" data-v="${m}" aria-pressed="${(p.prio||[]).includes(m)}">${m}</button>`).join('')}</div></label>
  <div class="grid2"><label class="f"><span>Sesso</span><select class="inp" name="sex"><option value="m"${p.sex==='m'?' selected':''}>Uomo</option><option value="f"${p.sex==='f'?' selected':''}>Donna</option><option value="x"${p.sex==='x'?' selected':''}>Preferisco non dirlo</option></select></label>
  <label class="f"><span>Peso corporeo (kg)</span><input class="inp" name="bw" inputmode="decimal" value="${esc(fnum(p.bw,1))}"></label></div>
  <label class="f"><span>Altro da sapere (facoltativo)</span><textarea class="inp" name="extra" rows="3" placeholder="Infortuni, esercizi che ami o vuoi evitare, macchine che hai, orari…">${esc(p.extra || '')}</textarea></label>
  ${H.ai ? '<button class="btn pri blk" type="submit" data-ai="1">Crea il piano con ' + (H.engine === 'gemini' ? 'il coach' : 'Claude') + '</button><button class="btn blk ghost" type="submit" data-ai="0" style="margin-top:8px">Genera subito senza coach</button>' : '<button class="btn pri blk" type="submit" data-ai="0">Genera il piano</button>'}</form>`, sh => {
    sh.querySelectorAll('.seg[data-k]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); p[g.dataset.k] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; }));
    sh.querySelector('#wgearb').onclick = () => { const f = sh.querySelector('#wf'); p.sex = f.sex.value; p.bw = pnum(f.bw.value); p.extra = f.extra.value; gearSheet(() => { const el = document.querySelector('#wgear'); if (el) el.textContent = gearSummary(); }, true); };
    sh.querySelector('[data-multi]').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); p.prio = [...sh.querySelectorAll('[data-multi] [aria-pressed=true]')].map(x => x.dataset.v); });
    sh.querySelector('#wf').onsubmit = e => {
      e.preventDefault(); const f = e.target;
      wizDraft = null;
      p.sex = f.sex.value; p.bw = pnum(f.bw.value); p.extra = f.extra.value.trim();
      S.profile = {...p};
      if (e.submitter?.dataset.ai === '1' && H.ai) { save(); closeModal(); location.hash = 'coach'; setTimeout(() => H.planFromWizard(S.profile), 50); return; }
      const plan = generatePlan(S.profile);
      S.plans.push(plan); S.activePlan = plan.id; S.nextDay = 0; pickDay = null; save(); closeModal();
      toast('Piano creato'); location.hash = 'piano'; render();
    };
  });
}

// ============ ATTREZZATURA ============
function gearSummary(){
  const n = allEx().filter(e => available(e.id)).length, tot = allEx().length;
  if (!S.gear) return `Palestra completa · ${n} esercizi su ${tot}`;
  const pre = Object.values(window.GEAR_PRESETS || {}).find(p => p.ids && p.ids.length === S.gear.length && p.ids.every(x => S.gear.includes(x)));
  return `${pre ? pre.n : S.gear.length + ' attrezzi'} · ${n} esercizi su ${tot}`;
}
// stacked: se aperto sopra il questionario, alla chiusura lo riapre senza perdere le risposte
let gearBack = null;
function gearSheet(onDone, stacked){
  let sel = S.gear ? new Set(S.gear) : new Set(Object.keys(GEARN));
  const wizHTML = stacked ? document.querySelector('#sheet').innerHTML : null, wizState = stacked ? captureWizard() : null;
  const count = () => allEx().filter(e => !(S.excluded || []).includes(e.id) && (e.custom || (e.req || []).every(r => sel.has(r)))).length;
  const draw = () => {
    openModal(shh('La mia attrezzatura') + `<p class="sub" style="margin-top:-6px">Seleziona cosa hai a disposizione: piano, coach e libreria useranno solo gli esercizi che puoi fare.</p>
    <div class="chips" style="margin-bottom:12px">${Object.entries(window.GEAR_PRESETS).map(([k, p]) => `<button class="chip" data-pre="${k}">${esc(p.n)}</button>`).join('')}</div>
    ${window.GEAR.map(g => `<h3 style="font-size:20px;margin:10px 0 6px">${esc(g.g)}</h3><div class="gearg">${g.items.map(([k, l]) => `<label class="gear"><input type="checkbox" data-g="${k}" ${sel.has(k) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`).join('')}
    <div class="row" style="position:sticky;bottom:0;background:var(--bg);padding:12px 0 4px;margin-top:10px"><b id="gcount" style="flex:1">${count()} esercizi disponibili</b><button class="btn pri" id="gok">Salva</button></div>`, sh => {
      sh.querySelectorAll('[data-g]').forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.g) : sel.delete(c.dataset.g); sh.querySelector('#gcount').textContent = count() + ' esercizi disponibili'; });
      sh.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { const ids = window.GEAR_PRESETS[b.dataset.pre].ids; sel = new Set(ids || Object.keys(GEARN)); draw(); });
      sh.querySelector('#gok').onclick = () => {
        const all = Object.keys(GEARN).every(k => sel.has(k));
        S.gear = all ? null : [...sel]; if (S.profile) S.profile.equip = all ? 'completa' : 'personalizzata'; save();
        toast('Attrezzatura salvata: ' + count() + ' esercizi disponibili');
        if (stacked) { restoreWizard(wizState); } else closeModal();
        onDone && onDone(); if (!stacked) render();
      };
    }, stacked ? () => {} : null);
  };
  draw();
}
let wizSnap = null;
function captureWizard(){ return wizSnap; }
function restoreWizard(){ wizard(); }

// ============ PIANO ============
function vPiano(){
  const v = $('#view'); const pl = activePlan();
  let h = `<h1 class="ttl">Piano</h1>`;
  if (S.plans.length > 1 || (S.plans.length && !pl)) h += `<div class="chips" style="margin-bottom:12px">${S.plans.map(p => `<button class="chip" data-plan="${p.id}" aria-pressed="${p.id===S.activePlan}">${esc(p.name)}</button>`).join('')}</div>`;
  if (pl) {
    h += `<div class="row" style="margin-bottom:12px"><div style="flex:1"><h2 class="h2" style="margin:0">${esc(pl.name)}</h2><div class="sub">${pl.days.length} giorni · creato il ${fdate(pl.created,{day:'numeric',month:'long',year:'numeric'})}</div></div><button class="ib" id="plMenu" aria-label="Opzioni piano">${IDOTS}</button></div>`;
    pl.days.forEach((d, di) => {
      h += `<div class="card"><div class="row"><h3 style="flex:1;font-size:24px">${esc(d.name)}${d.items.length ? ` <span class="sub" style="font-family:Barlow,sans-serif;font-size:14px;font-weight:600">≈ ${estMin(d.items)} min</span>` : ''}</h3><button class="ib" data-dmenu="${di}" aria-label="Opzioni giorno">${IDOTS}</button></div>
      <ul class="list">${(ssI => d.items.map((it, ii) => `<li class="li${ssI[ii] ? ' ssli' + (ssI[ii].last ? ' sslast' : '') : ''}" data-item="${di}:${ii}" role="button" tabindex="0" style="cursor:pointer">${window.DEMO?.has(it.ex) ? `<span class="thumb" data-demo="${it.ex}" data-xi="${it.ex}" role="button" tabindex="0" aria-label="Guarda come si fa"></span>` : ''}<div class="tx"><b>${ssTag(ssI[ii])}${esc(exName(it.ex))}</b><small>${!available(it.ex) ? `<span style="color:var(--acc)">Non disponibile (${esc(whyNot(it.ex))}): tocca per sostituire</span>` : esc(it.note || EXM[it.ex]?.m.join(', ') || '')}</small></div><span class="num" style="font-size:20px">${it.sets} × ${it.lo}–${it.hi}</span><span class="tag">RIR ${it.rir}</span></li>`).join(''))(ssInfo(d.items)) || '<li class="li sub">Vuoto</li>'}</ul>
      <button class="btn sm ghost" data-add="${di}" style="margin-top:6px">+ Aggiungi esercizio</button></div>`;
    });
    h += `<button class="btn blk" id="addDay">+ Aggiungi giorno</button>`;
  } else h += `<div class="empty">Nessun piano attivo.</div>`;
  h += `<div class="card" style="margin-top:14px"><b>Nuovo piano</b><p class="sub" style="margin:4px 0 12px">Generane uno su misura o costruiscine uno da zero, per esempio per seguire la scheda di un coach.</p><div class="row"><button class="btn pri" id="gen">Genera</button><button class="btn" id="blank">Piano vuoto</button></div></div>`;
  v.innerHTML = h;
  v.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { S.activePlan = b.dataset.plan; S.nextDay = 0; pickDay = null; save(); render(); });
  v.querySelector('#gen').onclick = wizard;
  v.querySelector('#blank').onclick = () => { const p = {id:uid(), name:'Il mio piano', created:dstr(), days:[{id:uid(), name:'Giorno 1', items:[]}]}; S.plans.push(p); S.activePlan = p.id; S.nextDay = 0; save(); render(); };
  if (!pl) return;
  v.querySelector('#addDay').onclick = () => { pl.days.push({id:uid(), name:'Giorno ' + (pl.days.length + 1), items:[]}); save(); render(); };
  v.querySelector('#plMenu').onclick = () => openModal(shh('Piano') + `<label class="f"><span>Nome</span><input class="inp" id="pn" value="${esc(pl.name)}"></label><button class="btn blk" id="ppair" style="margin-bottom:12px">Tutto il piano in superserie antagoniste</button><div class="row"><button class="btn dng" id="pdel">Elimina piano</button><span class="sp"></span><button class="btn pri" id="pok">Salva</button></div>`, sh => {
    sh.querySelector('#ppair').onclick = () => { let n = 0; pl.days.forEach(d => { const r = autoPair(d.items, (a, b) => { a.sets = b.sets = Math.max(a.sets, b.sets); a.rest = 20; b.rest = Math.max(b.rest || 0, 90); }); d.items = r.list; n += r.pairs; }); save(); closeModal(); render(); toast(n ? `Create ${n} superserie in tutto il piano` : 'Nessuna coppia di antagonisti trovata'); };
    sh.querySelector('#pok').onclick = () => { pl.name = sh.querySelector('#pn').value.trim() || pl.name; save(); closeModal(); render(); };
    sh.querySelector('#pdel').onclick = () => confirmBox('Eliminare il piano "' + pl.name + '"? Lo storico degli allenamenti resta.', 'Elimina', () => { S.plans = S.plans.filter(x => x !== pl); S.activePlan = S.plans[0]?.id || null; save(); render(); });
  });
  v.querySelectorAll('[data-dmenu]').forEach(b => b.onclick = () => {
    const di = +b.dataset.dmenu, d = pl.days[di];
    openModal(shh('Giorno') + `<label class="f"><span>Nome</span><input class="inp" id="dn" value="${esc(d.name)}"></label><div class="row" style="margin-bottom:12px"><button class="btn sm" id="dup"${di?'':' disabled'}>Sposta su</button><button class="btn sm" id="ddown"${di<pl.days.length-1?'':' disabled'}>Sposta giù</button><button class="btn sm" id="dnext">Fallo per prossimo</button></div><button class="btn blk" id="dpair" style="margin-bottom:12px">Organizza in superserie antagoniste</button><div class="row"><button class="btn dng" id="ddel">Elimina giorno</button><span class="sp"></span><button class="btn pri" id="dok">Salva</button></div>`, sh => {
      sh.querySelector('#dok').onclick = () => { d.name = sh.querySelector('#dn').value.trim() || d.name; save(); closeModal(); render(); };
      const mv = k => { pl.days.splice(di, 1); pl.days.splice(di + k, 0, d); save(); closeModal(); render(); };
      sh.querySelector('#dup').onclick = () => mv(-1); sh.querySelector('#ddown').onclick = () => mv(1);
      sh.querySelector('#dpair').onclick = () => { const r = autoPair(d.items, (a, b) => { a.sets = b.sets = Math.max(a.sets, b.sets); a.rest = 20; b.rest = Math.max(b.rest || 0, 90); }); d.items = r.list; save(); closeModal(); render(); toast(r.pairs ? `Create ${r.pairs} superserie` : 'Nessuna coppia di antagonisti trovata'); };
      sh.querySelector('#dnext').onclick = () => { S.nextDay = di; pickDay = null; save(); closeModal(); toast('Sarà il prossimo allenamento'); };
      sh.querySelector('#ddel').onclick = () => confirmBox('Eliminare "' + d.name + '"?', 'Elimina', () => { pl.days.splice(di, 1); save(); render(); });
    });
  });
  v.querySelectorAll('[data-add]').forEach(b => b.onclick = () => pickExercise(ex => { const e = EXM[ex]; pl.days[+b.dataset.add].items.push({ex, sets:3, lo:e.t==='c'?6:10, hi:e.t==='c'?10:15, rir:2, rest:e.t==='c'?S.settings.rest.c:S.settings.rest.i}); save(); render(); }));
  v.querySelectorAll('[data-item]').forEach(li => { const open = () => { const [di, ii] = li.dataset.item.split(':').map(Number); editItem(pl.days[di], ii); }; li.onclick = open; li.onkeydown = e => { if (e.key === 'Enter') open(); }; });
}
function stepper(id, label, val, min, max, st=1, unit=''){
  return `<div class="f" style="margin-bottom:12px"><span style="display:block;font-size:14px;font-weight:600;margin-bottom:6px">${label}</span><div class="row" style="flex-wrap:nowrap"><button class="btn" type="button" data-st="${id}" data-d="-${st}" aria-label="Meno">−</button><output class="num" id="${id}" data-min="${min}" data-max="${max}" style="flex:1;text-align:center;font-size:30px">${val}</output><span class="sub">${unit}</span><button class="btn" type="button" data-st="${id}" data-d="${st}" aria-label="Più">+</button></div></div>`;
}
function bindSteppers(sh){ sh.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const o = sh.querySelector('#' + b.dataset.st); o.textContent = Math.min(+o.dataset.max, Math.max(+o.dataset.min, +o.textContent + +b.dataset.d)); }); }
function editItem(day, ii){
  const it = day.items[ii];
  openModal(shh(exName(it.ex)) + stepper('es','Serie',it.sets,1,10) + `<div class="grid2">${stepper('elo','Reps minime',it.lo,1,30)}${stepper('ehi','Reps massime',it.hi,1,40)}</div><div class="grid2">${stepper('erir','RIR obiettivo',it.rir,0,5)}${stepper('erest','Recupero',it.rest,30,420,15,'s')}</div>
  <p class="sub" style="margin-top:0">RIR = ripetizioni che avresti ancora potuto fare. 0 = cedimento.</p>
  ${ii < day.items.length - 1 ? `<label class="f row" style="flex-wrap:nowrap"><span style="flex:1;margin:0"><b>Superserie con il successivo</b><br><small class="sub">Alterni una serie con «${esc(exName(day.items[ii + 1].ex))}», poi recuperi</small></span><input type="checkbox" id="iss" ${it.ss ? 'checked' : ''} style="width:26px;height:26px"></label>` : ''}
  <div class="row" style="margin-bottom:12px"><button class="btn sm" id="iup"${ii?'':' disabled'}>Sposta su</button><button class="btn sm" id="idown"${ii<day.items.length-1?'':' disabled'}>Sposta giù</button><button class="btn sm" id="iswap">Sostituisci</button><button class="btn sm" id="iinfo">Come si fa</button></div>
  <div class="row"><button class="btn dng" id="idel">Rimuovi</button><span class="sp"></span><button class="btn pri" id="iok">Salva</button></div>`, sh => {
    bindSteppers(sh);
    const g = id => +sh.querySelector('#' + id).textContent;
    sh.querySelector('#iok').onclick = () => { it.sets = g('es'); it.lo = Math.min(g('elo'), g('ehi')); it.hi = Math.max(g('elo'), g('ehi')); it.rir = g('erir'); it.rest = g('erest'); const ss = sh.querySelector('#iss'); if (ss) { if (ss.checked && !it.ss) { const nx = day.items[ii + 1]; nx.sets = it.sets = Math.max(it.sets, nx.sets); } it.ss = ss.checked; } save(); closeModal(); render(); };
    const mv = k => { day.items.splice(ii, 1); day.items.splice(ii + k, 0, it); save(); closeModal(); render(); };
    sh.querySelector('#iup').onclick = () => mv(-1); sh.querySelector('#idown').onclick = () => mv(1);
    sh.querySelector('#idel').onclick = () => { if (!it.ss && day.items[ii - 1]?.ss) day.items[ii - 1].ss = false; day.items.splice(ii, 1); save(); closeModal(); render(); };
    sh.querySelector('#iswap').onclick = () => pickExercise(ex => { it.ex = ex; save(); render(); });
    sh.querySelector('#iinfo').onclick = () => exInfo(it.ex);
  });
}

// ============ SCELTA ESERCIZIO ============
let onlyAvail = true;
function exListHTML(q, mus){
  const ql = q.trim().toLowerCase();
  const l = allEx().filter(e => (!mus || e.m.includes(mus) || e.s.includes(mus)) && (!ql || e.n.toLowerCase().includes(ql)) && (!onlyAvail || available(e.id)));
  return l.map(e => { const no = whyNot(e.id); return `<li class="li${no ? ' unav' : ''}" data-ex="${e.id}" role="button" tabindex="0" style="cursor:pointer">${window.DEMO?.has(e.id) ? `<span class="thumb">${DEMO.still(e.id)}</span>` : ''}<div class="tx"><b>${esc(e.n)}</b><small>${esc(e.m.join(', '))} · ${esc(EQ[e.eq] || '')}${no ? ` · <span style="color:var(--acc)">${esc(no)}</span>` : ''}</small></div></li>`; }).join('') || `<li class="empty">Nessun esercizio trovato${onlyAvail ? ' tra quelli disponibili' : ''}.</li>`;
}
function filterBar(){ return `<input class="inp" id="q" placeholder="Cerca esercizio" autocomplete="off" style="margin-bottom:10px"><label class="row sub" style="flex-wrap:nowrap;margin:-2px 0 8px;font-size:14px"><input type="checkbox" id="oav" ${onlyAvail ? 'checked' : ''} style="width:20px;height:20px"> Solo esercizi che posso fare</label><div class="chips" id="mf" style="margin-bottom:6px"><button class="chip" data-m="" aria-pressed="true">Tutti</button>${MUSCLES.map(m => `<button class="chip" data-m="${m}" aria-pressed="false">${m}</button>`).join('')}</div>`; }
function bindFilter(root, listEl, onPick){
  let mus = '';
  const draw = () => { listEl.innerHTML = exListHTML(root.querySelector('#q').value, mus); listEl.querySelectorAll('[data-ex]').forEach(li => { li.onclick = () => onPick(li.dataset.ex); li.onkeydown = e => { if (e.key === 'Enter') onPick(li.dataset.ex); }; }); };
  root.querySelector('#q').oninput = draw;
  root.querySelector('#oav').onchange = e => { onlyAvail = e.target.checked; draw(); };
  root.querySelector('#mf').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mus = b.dataset.m; root.querySelectorAll('#mf .chip').forEach(c => c.setAttribute('aria-pressed', c === b)); draw(); };
  draw();
}
function pickExercise(cb){
  openModal(shh('Scegli esercizio') + filterBar() + `<ul class="list" id="pl"></ul>`, sh => bindFilter(sh, sh.querySelector('#pl'), id => { closeModal(); cb(id); }));
}

// ============ ALLENAMENTO ============
function startWorkout(pl, di){
  if (S.active) { openWorkout(); return; }
  const day = pl ? pl.days[di] : null;
  S.active = {id:uid(), start:Date.now(), date:dstr(), planId:pl?.id || null, dayIdx:pl ? di : null, name:day ? day.name : 'Allenamento libero',
    items:(day ? day.items : []).map(it => ({ex:it.ex, ss:!!it.ss, plan:{lo:it.lo, hi:it.hi, rir:it.rir, rest:it.rest}, note:it.note || '', sets:Array.from({length:it.sets}, () => ({w:'', r:'', rir:null, done:false}))})),
    restEnd:null, restDur:0};
  save(); openWorkout();
}
let wakeLock = null, tick = null, audioCtx = null;
async function lockScreen(){ try { if ('wakeLock' in navigator && S.active && !document.hidden) wakeLock = await navigator.wakeLock.request('screen'); } catch(e) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#wk').classList.contains('on')) { lockScreen(); restTick(); } });
function openWorkout(){ $('#wk').classList.add('on'); document.body.style.overflow = 'hidden'; drawWorkout(); lockScreen(); clearInterval(tick); tick = setInterval(restTick, 250); }
function closeWorkout(){ $('#wk').classList.remove('on'); document.body.style.overflow = ''; clearInterval(tick); try { wakeLock && wakeLock.release(); } catch(e) {} wakeLock = null; render(); }

function lastSetsHTML(exId){ const l = lastSession(exId); return l ? l.sets : []; }
function cardHTML(it, i, ssI){
  ssI = ssI || ssInfo(S.active.items);
  const sx = ssI[i];
  const e = EXM[it.ex]; const prev = lastSetsHTML(it.ex);
  const recs = it.sets.map((s, si) => recommend(it.ex, si, it.plan, it.sets));
  const nextIdx = it.sets.findIndex(s => !s.done); const nr = nextIdx >= 0 ? recs[nextIdx] : null;
  const head = nextIdx < 0 ? `<span class="tgt" style="color:var(--ok)">Completato</span>` :
    nr ? `<span class="tgt">${nr.w ? fnum(nr.w,2) + ' kg' : 'corpo libero'} × ${nr.r}</span><span class="sub">serie ${nextIdx+1} · RIR ${it.plan.rir}</span>` :
    `<span class="sub">Prima volta: scegli un peso con cui fai ${it.plan.lo}–${it.plan.hi} reps lasciandone ${it.plan.rir} in riserva.</span>`;
  const nextName = sx && !sx.last ? exName(S.active.items[i + 1]?.ex) : '';
  return `<div class="ex${sx ? ' ssex' + (sx.n === 1 ? ' ssfirst' : '') + (sx.last ? ' sslast' : '') : ''}" id="ex${i}">${sx && sx.n === 1 ? `<div class="ssband">Superserie ${sx.l} · alterna una serie di ciascun esercizio, poi recupera</div>` : ''}<div class="exh">${window.DEMO?.has(it.ex) ? `<button class="thumb" data-info="${it.ex}" data-demo="${it.ex}" aria-label="Guarda come si fa"></button>` : ''}<div class="tx"><button class="nm" data-info="${it.ex}"><h3>${ssTag(sx)}${esc(exName(it.ex))}</h3></button><div class="sub">${it.plan.lo}–${it.plan.hi} reps · RIR ${it.plan.rir} · ${sx && !sx.last ? 'poi subito ' + esc(nextName) : 'recupero ' + mmss(it.plan.rest)}</div></div><button class="ib" data-emenu="${i}" aria-label="Opzioni esercizio">${IDOTS}</button></div>
  <div class="goal">${head}</div>${nr?.note ? `<div class="note">${esc(nr.note)}</div>` : ''}${it.note ? `<div class="sub" style="font-style:italic">“${esc(it.note)}”</div>` : ''}
  <table class="sets"><colgroup><col class="c1"><col class="c2"><col><col><col class="c5"><col class="c6"></colgroup><thead><tr><th>#</th><th>Prec.</th><th>kg</th><th>Reps</th><th>RIR</th><th><span style="position:absolute;left:-9999px">Fatto</span></th></tr></thead><tbody>
  ${it.sets.map((s, si) => { const p = prev[si]; const r = recs[si];
    return `<tr class="${s.done ? 'done' : ''}"><td class="n">${si+1}</td><td class="pv">${p ? (p.w ? fnum(p.w,2) : 'cl') + '×' + p.r : '—'}</td>
    <td><input inputmode="decimal" data-f="w" data-i="${i}" data-s="${si}" value="${esc(s.w === '' ? '' : fnum(s.w,2))}" placeholder="${r ? (r.w ? fnum(r.w,2) : '0') : ''}" aria-label="Peso serie ${si+1}"></td>
    <td><input inputmode="numeric" data-f="r" data-i="${i}" data-s="${si}" value="${esc(s.r)}" placeholder="${r ? r.r : ''}" aria-label="Ripetizioni serie ${si+1}"></td>
    <td><select data-f="rir" data-i="${i}" data-s="${si}" aria-label="RIR serie ${si+1}"><option value="">–</option>${[0,1,2,3,4,5].map(n => `<option${s.rir===n?' selected':''}>${n}</option>`).join('')}</select></td>
    <td class="ck"><button class="ckb" data-ck="${i}:${si}" aria-label="Serie ${si+1} fatta" aria-pressed="${s.done}">${ICK}</button></td></tr>`; }).join('')}
  </tbody></table>
  <div class="exf"><button class="btn sm ghost" data-addset="${i}">+ Serie</button>${it.sets.length > 1 ? `<button class="btn sm ghost" data-rmset="${i}">− Serie</button>` : ''}</div></div>`;
}
function drawWorkout(){
  const A = S.active; if (!A) return closeWorkout();
  const w = $('#wk');
  w.innerHTML = `<div class="wkh"><button class="ib" id="wkMin" aria-label="Riduci">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>'}</button><div class="tx"><b>${esc(A.name)}</b><span class="sub" id="wkClock"></span></div>${H.ai ? '<button class="btn sm" id="wkAsk">Chiedi</button>' : ''}<button class="btn pri sm" id="wkEnd">Termina</button></div>
  <div class="wkb">${S.settings.deload ? '<div class="card" style="border-color:var(--blue)"><b>Settimana di scarico attiva</b><div class="sub">Pesi ridotti del 15%. Disattivala nelle impostazioni.</div></div>' : ''}
  <div id="cards">${(ssI => A.items.map((it, i) => cardHTML(it, i, ssI)).join(''))(ssInfo(A.items))}</div>${A.items.length ? '' : '<div class="empty">Aggiungi il primo esercizio.</div>'}
  <button class="btn blk" id="wkAdd">+ Aggiungi esercizio</button>
  ${A.items.length > 1 && !A.items.some(x => x.ss) ? '<button class="btn blk" id="wkPair" style="margin-top:10px">Organizza questa seduta in superserie antagoniste</button>' : ''}
  <button class="btn blk ghost dng" id="wkDiscard" style="margin-top:10px">Annulla allenamento</button></div>
  <div class="rest" id="rest"><div class="bar" id="restBar"></div><div class="t"><small>Recupero</small><span id="restT">0:00</span></div><button id="rM">−15</button><button id="rP">+15</button><button id="rS">Salta</button></div>`;
  w.querySelector('#wkMin').onclick = closeWorkout;
  w.querySelector('#wkEnd').onclick = finishWorkout;
  w.querySelector('#wkPair')?.addEventListener('click', () => { const r = autoPair(A.items, (a, b) => { const n = Math.max(a.sets.length, b.sets.length); [a, b].forEach(x => { while (x.sets.length < n) x.sets.push({w:'', r:'', rir:null, done:false}); }); a.plan.rest = 20; b.plan.rest = Math.max(b.plan.rest, 90); }); A.items = r.list; save(); drawWorkout(); toast(r.pairs ? `Create ${r.pairs} superserie` : 'Nessuna coppia di antagonisti trovata'); });
  w.querySelector('#wkAsk')?.addEventListener('click', () => H.openCoachSheet());
  w.querySelector('#wkAdd').onclick = () => pickExercise(ex => { const e = EXM[ex]; const c = e.t === 'c'; A.items.push({ex, plan:{lo:c?6:10, hi:c?10:15, rir:2, rest:c?S.settings.rest.c:S.settings.rest.i}, note:'', sets:[0,1,2].map(() => ({w:'', r:'', rir:null, done:false}))}); save(); drawWorkout(); });
  w.querySelector('#wkDiscard').onclick = () => confirmBox('Annullare l’allenamento? Le serie registrate verranno perse.', 'Annulla allenamento', () => { S.active = null; save(); closeWorkout(); });
  w.querySelector('#rM').onclick = () => { A.restEnd -= 15000; save(); restTick(); };
  w.querySelector('#rP').onclick = () => { A.restEnd += 15000; A.restDur += 15; save(); restTick(); };
  w.querySelector('#rS').onclick = () => { A.restEnd = null; save(); restTick(); };
  bindCards(); restTick();
}
function redrawCard(i){ const el = $('#ex' + i); if (!el) return; el.outerHTML = cardHTML(S.active.items[i], i, ssInfo(S.active.items)); bindCards(); }
function bindCards(){
  const A = S.active, w = $('#wk');
  w.querySelectorAll('#cards [data-f]').forEach(inp => {
    if (inp.dataset.b) return; inp.dataset.b = 1;
    inp.addEventListener('change', () => {
      const s = A.items[+inp.dataset.i].sets[+inp.dataset.s];
      if (inp.dataset.f === 'rir') s.rir = inp.value === '' ? null : +inp.value;
      else if (inp.dataset.f === 'w') s.w = pnum(inp.value) ?? '';
      else s.r = inp.value === '' ? '' : Math.max(0, parseInt(inp.value) || 0);
      save();
    });
  });
  w.querySelectorAll('[data-ck]').forEach(b => { if (b.dataset.b) return; b.dataset.b = 1; b.onclick = () => {
    const [i, si] = b.dataset.ck.split(':').map(Number); const it = A.items[i], s = it.sets[si];
    const row = b.closest('tr');
    if (!s.done) {
      const r = recommend(it.ex, si, it.plan, it.sets);
      const wi = row.querySelector('[data-f=w]'), ri = row.querySelector('[data-f=r]');
      if (wi.value === '' && r) s.w = r.w; else if (wi.value !== '') s.w = pnum(wi.value) ?? 0;
      if (ri.value === '' && r) s.r = r.r; else if (ri.value !== '') s.r = parseInt(ri.value) || 0;
      if (s.w === '') s.w = 0;
      if (!(s.r > 0)) { toast('Inserisci le ripetizioni'); return; }
      const rv = row.querySelector('[data-f=rir]').value; s.rir = rv === '' ? null : +rv;
      s.done = true; s.t = Date.now(); if (r) s.rec = {w:r.w, r:r.r};
      unlockAudio();
      const sx = ssInfo(A.items)[i];
      if (sx && !sx.last && A.items[i + 1]) {
        A.restEnd = null; save();
        toast('Ora: ' + exName(A.items[i + 1].ex) + ', serie ' + (si + 1));
        setTimeout(() => document.getElementById('ex' + (i + 1))?.scrollIntoView({behavior:'smooth', block:'start'}), 250);
      } else startRest(it.plan.rest);
      if (S.settings.vibe) try { navigator.vibrate && navigator.vibrate(30); } catch(e) {}
    } else s.done = false;
    save(); redrawCard(i);
  }; });
  w.querySelectorAll('[data-addset]').forEach(b => { if (b.dataset.b) return; b.dataset.b = 1; b.onclick = () => { const i = +b.dataset.addset; A.items[i].sets.push({w:'', r:'', rir:null, done:false}); save(); redrawCard(i); }; });
  w.querySelectorAll('[data-rmset]').forEach(b => { if (b.dataset.b) return; b.dataset.b = 1; b.onclick = () => { const i = +b.dataset.rmset; A.items[i].sets.pop(); save(); redrawCard(i); }; });
  w.querySelectorAll('[data-info]').forEach(b => { if (b.dataset.b) return; b.dataset.b = 1; b.onclick = () => exInfo(b.dataset.info); });
  w.querySelectorAll('[data-demo]').forEach(b => { if (b.dataset.dm) return; b.dataset.dm = 1; DEMO.mount(b, b.dataset.demo); });
  w.querySelectorAll('[data-emenu]').forEach(b => { if (b.dataset.b) return; b.dataset.b = 1; b.onclick = () => exMenu(+b.dataset.emenu); });
}
function exMenu(i){
  const A = S.active, it = A.items[i];
  openModal(shh(exName(it.ex)) + `<label class="f"><span>Nota</span><textarea class="inp" id="en" rows="2" placeholder="Es. sedile in posizione 4">${esc(it.note)}</textarea></label>
  <div class="grid2">${stepper('mlo','Reps minime',it.plan.lo,1,30)}${stepper('mhi','Reps massime',it.plan.hi,1,40)}</div><div class="grid2">${stepper('mrir','RIR obiettivo',it.plan.rir,0,5)}${stepper('mrest','Recupero',it.plan.rest,30,420,15,'s')}</div>
  ${i < A.items.length - 1 ? `<label class="f row" style="flex-wrap:nowrap"><span style="flex:1;margin:0"><b>Superserie con il successivo</b><br><small class="sub">${esc(exName(A.items[i + 1].ex))}</small></span><input type="checkbox" id="mss" ${it.ss ? 'checked' : ''} style="width:26px;height:26px"></label>` : ''}
  <div class="row" style="margin-bottom:12px"><button class="btn sm" id="mup"${i?'':' disabled'}>Sposta su</button><button class="btn sm" id="mdown"${i<A.items.length-1?'':' disabled'}>Sposta giù</button><button class="btn sm" id="mswap">Sostituisci</button></div>
  <div class="row"><button class="btn dng" id="mdel">Rimuovi</button><span class="sp"></span><button class="btn pri" id="mok">Salva</button></div>`, sh => {
    bindSteppers(sh); const g = id => +sh.querySelector('#' + id).textContent;
    sh.querySelector('#mok').onclick = () => { it.note = sh.querySelector('#en').value.trim(); it.plan = {lo:Math.min(g('mlo'),g('mhi')), hi:Math.max(g('mlo'),g('mhi')), rir:g('mrir'), rest:g('mrest')}; const ms = sh.querySelector('#mss'); if (ms) it.ss = ms.checked; save(); closeModal(); drawWorkout(); };
    const mv = k => { A.items.splice(i, 1); A.items.splice(i + k, 0, it); save(); closeModal(); drawWorkout(); };
    sh.querySelector('#mup').onclick = () => mv(-1); sh.querySelector('#mdown').onclick = () => mv(1);
    sh.querySelector('#mswap').onclick = () => pickExercise(ex => { it.ex = ex; it.sets.forEach(s => { if (!s.done) { s.w = ''; s.r = ''; } }); save(); drawWorkout(); });
    sh.querySelector('#mdel').onclick = () => { A.items.splice(i, 1); save(); closeModal(); drawWorkout(); };
  });
}
// timer di recupero
function unlockAudio(){ try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch(e) {} }
function beep(){ if (!S.settings.sound || !audioCtx) return; try { [0, .25, .5].forEach((t, k) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = k === 2 ? 1180 : 880; g.gain.setValueAtTime(.0001, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(.35, audioCtx.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + t + .18); o.connect(g).connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + .2); }); } catch(e) {} }
function startRest(sec){ const A = S.active; A.restEnd = Date.now() + sec * 1000; A.restDur = sec; A.restNotified = false; save(); restTick(); }
function restTick(){
  const A = S.active; if (!A) return;
  const ck = $('#wkClock'); if (ck) ck.textContent = 'Durata ' + fdur(Date.now() - A.start);
  const box = $('#rest'); if (!box) return;
  if (!A.restEnd) { box.classList.remove('on'); return; }
  const left = Math.ceil((A.restEnd - Date.now()) / 1000);
  if (left <= 0) {
    box.classList.remove('on');
    if (!A.restNotified) { A.restNotified = true; A.restEnd = null; save(); beep(); if (S.settings.vibe) try { navigator.vibrate && navigator.vibrate([250,120,250,120,400]); } catch(e) {} notify(); }
    return;
  }
  box.classList.add('on'); $('#restT').textContent = mmss(left);
  $('#restBar').style.width = Math.max(0, Math.min(100, 100 * left / (A.restDur || 1))) + '%';
}
function notify(){
  try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification('Recupero finito', {body:'Tocca a te: prossima serie.', icon:'icon-192.png', tag:'rest', vibrate:[250,120,250]})); } catch(e) {}
}
function finishWorkout(){
  const A = S.active; const n = A.items.reduce((a, it) => a + it.sets.filter(s => s.done).length, 0);
  if (!n) { confirmBox('Non hai completato nessuna serie. Vuoi annullare l’allenamento?', 'Annulla allenamento', () => { S.active = null; save(); closeWorkout(); }); return; }
  const open = A.items.reduce((a, it) => a + it.sets.filter(s => !s.done).length, 0);
  confirmBox(open ? `Hai ancora ${open} serie non completate: verranno scartate. Terminare?` : 'Terminare e salvare l’allenamento?', 'Termina', () => {
    const prs = [];
    A.items.forEach(it => {
      const best = Math.max(0, ...it.sets.filter(s => s.done && s.w > 0).map(s => e1(s.w, s.r)));
      if (!best) return;
      let prevBest = 0; S.workouts.forEach(w => w.items.filter(x => x.ex === it.ex).forEach(x => x.sets.forEach(s => { if (s.done && s.w > 0) prevBest = Math.max(prevBest, e1(s.w, s.r)); })));
      if (prevBest && best > prevBest) prs.push({ex:it.ex, v:best, d:best - prevBest});
    });
    const wk = {id:A.id, date:A.date, start:A.start, end:Date.now(), planId:A.planId, dayIdx:A.dayIdx, name:A.name, prs:prs.map(p => p.ex),
      items:A.items.map(it => ({ex:it.ex, note:it.note, plan:it.plan, sets:it.sets.filter(s => s.done).map(s => ({w:s.w, r:s.r, rir:s.rir, done:true, rec:s.rec||null}))})).filter(it => it.sets.length)};
    S.workouts.push(wk); H.putWorkout(wk);
    const pl = S.plans.find(p => p.id === A.planId);
    if (pl && A.dayIdx != null) S.nextDay = (A.dayIdx + 1) % pl.days.length;
    S.active = null; pickDay = null; save(); closeWorkout();
    openModal(shh('Ben fatto') + `<div class="tiles"><div class="tile"><b>${fdur(wk.end - wk.start)}</b><span>durata</span></div><div class="tile"><b>${wSets(wk)}</b><span>serie</span></div><div class="tile"><b>${fnum(wVol(wk),0)}</b><span>kg sollevati</span></div></div>
    ${prs.length ? `<h3 style="font-size:22px;margin-bottom:6px">Nuovi record</h3><ul class="list">${prs.map(p => `<li class="li"><div class="tx"><b>${esc(exName(p.ex))}</b><small>massimale stimato</small></div><span class="tgt">${fnum(p.v,1)} kg</span><span class="tag">+${fnum(p.d,1)}</span></li>`).join('')}</ul>` : '<p class="sub">Nessun nuovo record oggi: la costanza fa il resto.</p>'}
    <button class="btn pri blk" data-close style="margin-top:12px">Chiudi</button>`);
  });
}

// ============ STORICO ============
function vStorico(){
  const v = $('#view'); const ws = [...S.workouts].reverse();
  let h = `<h1 class="ttl">Storico</h1>`;
  if (!ws.length) h += `<div class="empty">Nessun allenamento registrato.<br>Quando ne termini uno lo trovi qui.</div>`;
  let month = '';
  ws.forEach(w => {
    const m = fdate(w.date, {month:'long', year:'numeric'});
    if (m !== month) { if (month) h += '</ul></div>'; month = m; h += `<h2 class="h2" style="margin-top:6px;text-transform:capitalize">${m}</h2><div class="card"><ul class="list">`; }
    h += `<li class="li" data-w="${w.id}" role="button" tabindex="0" style="cursor:pointer"><div style="width:44px;text-align:center"><div class="num" style="font-size:26px;line-height:1">${pdate(w.date).getDate()}</div><small class="sub">${fdate(w.date,{weekday:'short'})}</small></div><div class="tx"><b>${esc(w.name)}</b><small>${fdur(w.end - w.start)} · ${wSets(w)} serie · ${fnum(wVol(w),0)} kg</small></div>${w.prs?.length ? `<span class="tag" style="color:var(--acc)">${w.prs.length} PR</span>` : ''}</li>`;
  });
  if (month) h += '</ul></div>';
  v.innerHTML = h;
  v.querySelectorAll('[data-w]').forEach(li => { const o = () => wDetail(li.dataset.w); li.onclick = o; li.onkeydown = e => { if (e.key === 'Enter') o(); }; });
}
function wDetail(id){
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  openModal(shh(w.name) + `<p class="sub" style="margin-top:-6px">${fdate(w.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · ${fdur(w.end - w.start)} · ${fnum(wVol(w),0)} kg</p>
  ${w.items.map(it => `<div class="card"><b>${esc(exName(it.ex))}</b>${(w.prs||[]).includes(it.ex) ? ' <span class="tag" style="color:var(--acc)">PR</span>' : ''}${it.note ? `<div class="sub">“${esc(it.note)}”</div>` : ''}
  <ul class="list">${it.sets.map((s, i) => `<li class="li" style="padding:6px 0"><span class="num" style="width:24px">${i+1}</span><span class="num" style="flex:1;font-size:20px">${s.w ? fnum(s.w,2) + ' kg' : 'corpo libero'} × ${s.r}</span>${s.rir != null ? `<span class="tag">RIR ${s.rir}</span>` : ''}${s.w ? `<small class="sub">e1RM ${fnum(e1(s.w,s.r),1)}</small>` : ''}</li>`).join('')}</ul></div>`).join('')}
  <button class="btn dng blk" id="wdel">Elimina allenamento</button>`, sh => {
    sh.querySelector('#wdel').onclick = () => confirmBox('Eliminare questo allenamento dallo storico?', 'Elimina', () => { S.workouts = S.workouts.filter(x => x !== w); H.delWorkout(w.id); save(); render(); });
  });
}

// ============ GRAFICI ============
function lineChart(box, pts, unit){
  box.innerHTML = '<svg role="img"></svg><div class="tip"></div>';
  const s = box.querySelector('svg'), tip = box.querySelector('.tip');
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
    if (!pts.length) { s.innerHTML = ''; return; }
    const L = 40, R = 12, T = 12, B = 26, xs = pts.map(p => p.t), ys = pts.map(p => p.y);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * .15 || Math.max(1, y1 * .05); y0 = Math.max(0, y0 - pad); y1 += pad;
    const x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1;
    const X = t => L + (x1 === x0 ? (W - L - R) / 2 : (t - x0) / (x1 - x0) * (W - L - R)), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const ticks = [0, .5, 1].map(f => y0 + f * (y1 - y0));
    const path = pts.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1)).join('');
    const nd = pts.length, xl = nd > 1 ? [pts[0], pts[nd - 1]] : [pts[0]];
    s.setAttribute('aria-label', `Andamento da ${fnum(ys[0],1)} a ${fnum(ys[nd-1],1)} ${unit}`);
    s.innerHTML = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mute)">${fnum(v, v >= 100 ? 0 : 1)}</text>`).join('')
      + xl.map((p, i) => `<text x="${X(p.t)}" y="${H - 6}" text-anchor="${nd > 1 ? (i ? 'end' : 'start') : 'middle'}" font-size="11" fill="var(--mute)">${fdate(dstr(new Date(p.t)))}</text>`).join('')
      + `<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`
      + pts.map(p => `<circle cx="${X(p.t)}" cy="${Y(p.y)}" r="${nd > 40 ? 2.5 : 4}" fill="var(--acc)" stroke="var(--card)" stroke-width="2"/>`).join('')
      + `<line id="cx" y1="${T}" y2="${H - B}" stroke="var(--mute)" stroke-dasharray="3 3" style="display:none"/>`;
    s.onpointermove = s.onpointerdown = e => {
      const r = s.getBoundingClientRect(), mx = e.clientX - r.left;
      let best = pts[0]; for (const p of pts) if (Math.abs(X(p.t) - mx) < Math.abs(X(best.t) - mx)) best = p;
      const cx = s.querySelector('#cx'); cx.setAttribute('x1', X(best.t)); cx.setAttribute('x2', X(best.t)); cx.style.display = '';
      tip.style.display = 'block'; tip.style.left = Math.min(W - 60, Math.max(60, X(best.t))) + 'px'; tip.style.top = Y(best.y) + 'px';
      tip.textContent = `${fdate(dstr(new Date(best.t)))} · ${fnum(best.y,1)} ${unit}`;
    };
    s.onpointerleave = () => { tip.style.display = 'none'; const cx = s.querySelector('#cx'); if (cx) cx.style.display = 'none'; };
  };
  const ro = new ResizeObserver(draw); ro.observe(s); draw();
}

// ============ PROGRESSI ============
let progEx = null, progMetric = 'e1', measKey = 'bw';
const MEAS = {bw:'Peso corporeo', waist:'Vita', chest:'Petto', arm:'Braccio', thigh:'Coscia', bf:'Massa grassa'};
const MEASU = {bw:'kg', waist:'cm', chest:'cm', arm:'cm', thigh:'cm', bf:'%'};
function exSeries(exId, metric){
  return S.workouts.map(w => { const ss = w.items.filter(x => x.ex === exId).flatMap(x => x.sets).filter(s => s.done); if (!ss.length) return null;
    let y; if (metric === 'e1') y = Math.max(...ss.map(s => s.w > 0 ? e1(s.w, s.r) : 0)); else if (metric === 'max') y = Math.max(...ss.map(s => s.w || 0)); else if (metric === 'reps') y = Math.max(...ss.map(s => s.r || 0)); else y = ss.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);
    return {t:w.start, y}; }).filter(Boolean);
}
function vProgressi(){
  const v = $('#view');
  const now = Date.now(), d7 = S.workouts.filter(w => now - w.start < 7 * 864e5), d30 = S.workouts.filter(w => now - w.start < 30 * 864e5);
  const mus = {}; MUSCLES.forEach(m => mus[m] = 0);
  d7.forEach(w => w.items.forEach(it => { const e = EXM[it.ex]; if (!e) return; const n = it.sets.filter(s => s.done).length; e.m.forEach(m => mus[m] += n); e.s.forEach(m => mus[m] += n / 2); }));
  const mmax = Math.max(22, ...Object.values(mus));
  const weeks = []; for (let k = 11; k >= 0; k--) { const d = new Date(); d.setDate(d.getDate() - 7 * k); weeks.push(weekKey(d)); }
  const wv = weeks.map(k => S.workouts.filter(w => weekKey(pdate(w.date)) === k).reduce((a, w) => a + wVol(w), 0)); const wmax = Math.max(1, ...wv);
  const used = [...new Set(S.workouts.flatMap(w => w.items.map(i => i.ex)))].filter(id => EXM[id]);
  if (!progEx || !used.includes(progEx)) progEx = used[0] || null;
  const recs = used.map(id => { let b = null, hw = 0; S.workouts.forEach(w => w.items.filter(x => x.ex === id).forEach(x => x.sets.forEach(s => { if (s.w > 0) { const v1 = e1(s.w, s.r); if (!b || v1 > b.v) b = {v:v1, w:s.w, r:s.r, d:w.date}; hw = Math.max(hw, s.w); } }))); return b ? {id, ...b, hw} : null; }).filter(Boolean).sort((a, b) => b.v - a.v);
  let h = `<h1 class="ttl">Progressi</h1><div class="tiles"><div class="tile"><b>${d30.length}</b><span>allenamenti in 30 giorni</span></div><div class="tile"><b>${fnum(d30.reduce((a,w)=>a+wSets(w),0),0)}</b><span>serie in 30 giorni</span></div><div class="tile"><b>${recs.length}</b><span>esercizi con record</span></div></div>`;
  h += `<div class="card"><h2 class="h2">Andamento per esercizio</h2>${used.length ? `<select class="inp" id="pex" style="margin-bottom:10px">${used.map(id => `<option value="${id}"${id===progEx?' selected':''}>${esc(exName(id))}</option>`).join('')}</select>
  <div class="seg" id="pm" style="margin-bottom:10px">${[['e1','Massimale stimato'],['max','Peso massimo'],['vol','Volume'],['reps','Reps max']].map(([k,l]) => `<button data-v="${k}" aria-pressed="${progMetric===k}">${l}</button>`).join('')}</div><div class="fig" id="pfig"></div>` : '<div class="empty">Completa un allenamento per vedere i grafici.</div>'}</div>`;
  h += `<div class="card"><h2 class="h2">Serie per muscolo, ultimi 7 giorni</h2><p class="sub" style="margin-top:-4px">Le linee tratteggiate indicano la fascia tipica di 10–20 serie settimanali per la crescita. I muscoli secondari contano mezza serie.</p><div class="bars">${MUSCLES.map(m => `<div class="br"><span>${m}</span><div class="tr"><span class="zn" style="left:${100*10/mmax}%;width:${100*10/mmax}%"></span><i style="width:${100*mus[m]/mmax}%"></i></div><b>${fnum(mus[m],1)}</b></div>`).join('')}</div></div>`;
  h += `<div class="card"><h2 class="h2">Volume settimanale</h2><p class="sub" style="margin-top:-4px">Chili sollevati (peso × ripetizioni), ultime 12 settimane.</p><div class="cols">${wv.map((x, i) => `<div title="Settimana del ${fdate(weeks[i])}: ${fnum(x,0)} kg"><small>${x ? fnum(x/1000,1) : ''}</small><i style="height:${100*x/wmax}%"></i><span>${i % 3 === 2 ? pdate(weeks[i]).getDate() + '/' + (pdate(weeks[i]).getMonth()+1) : '&nbsp;'}</span></div>`).join('')}</div><p class="sub" style="margin:6px 0 0">Valori in tonnellate; sotto, il lunedì di alcune settimane.</p></div>`;
  h += `<div class="card"><h2 class="h2">Record</h2>${recs.length ? `<ul class="list">${recs.map(r => `<li class="li"><div class="tx"><b>${esc(exName(r.id))}</b><small>${fnum(r.w,2)} kg × ${r.r} il ${fdate(r.d)} · max sollevato ${fnum(r.hw,2)} kg</small></div><span class="tgt">${fnum(r.v,1)}</span></li>`).join('')}</ul><p class="sub" style="margin:6px 0 0">Il numero a destra è il massimale stimato (1RM).</p>` : '<div class="empty">Ancora nessun record.</div>'}</div>`;
  const ms = [...S.measures].sort((a, b) => a.date.localeCompare(b.date));
  h += `<div class="card"><div class="row"><h2 class="h2" style="flex:1;margin:0">Misure corporee</h2><button class="btn sm pri" id="madd">+ Misura</button></div>
  <div class="chips" id="mk" style="margin:12px 0 8px">${Object.keys(MEAS).map(k => `<button class="chip" data-k="${k}" aria-pressed="${measKey===k}">${MEAS[k]}</button>`).join('')}</div>
  ${ms.some(m => m[measKey] != null) ? '<div class="fig" id="mfig"></div>' : `<div class="empty">Nessun dato per ${MEAS[measKey].toLowerCase()}.</div>`}
  ${ms.length ? `<ul class="list" style="margin-top:8px">${[...ms].reverse().slice(0, 12).map(m => `<li class="li"><div class="tx"><b>${fdate(m.date,{day:'numeric',month:'long',year:'numeric'})}</b><small>${Object.keys(MEAS).filter(k => m[k] != null).map(k => `${MEAS[k]} ${fnum(m[k],1)} ${MEASU[k]}`).join(' · ')}</small></div><button class="ib" data-mdel="${m.id}" aria-label="Elimina misura">${IX}</button></li>`).join('')}</ul>` : ''}</div>`;
  v.innerHTML = h;
  if (progEx) {
    const unit = progMetric === 'reps' ? 'reps' : 'kg';
    lineChart($('#pfig'), exSeries(progEx, progMetric), unit);
    $('#pex').onchange = e => { progEx = e.target.value; render(); };
    $('#pm').onclick = e => { const b = e.target.closest('button'); if (b) { progMetric = b.dataset.v; render(); } };
  }
  if ($('#mfig')) lineChart($('#mfig'), ms.filter(m => m[measKey] != null).map(m => ({t:pdate(m.date).getTime(), y:m[measKey]})), MEASU[measKey]);
  $('#mk').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { measKey = b.dataset.k; render(); } };
  v.querySelectorAll('[data-mdel]').forEach(b => b.onclick = () => confirmBox('Eliminare questa misura?', 'Elimina', () => { S.measures = S.measures.filter(m => m.id !== b.dataset.mdel); H.delMeasure(b.dataset.mdel); save(); render(); }));
  $('#madd').onclick = () => openModal(shh('Nuova misura') + `<form id="mf2"><label class="f"><span>Data</span><input class="inp" type="date" name="date" value="${dstr()}" max="${dstr()}"></label><div class="grid2">${Object.keys(MEAS).map(k => `<label class="f"><span>${MEAS[k]} (${MEASU[k]})</span><input class="inp" name="${k}" inputmode="decimal"></label>`).join('')}</div><button class="btn pri blk" type="submit">Salva</button></form>`, sh => {
    sh.querySelector('#mf2').onsubmit = e => { e.preventDefault(); const f = e.target; const m = {id:uid(), date:f.date.value || dstr()}; let any = false; Object.keys(MEAS).forEach(k => { const n = pnum(f[k].value); if (n != null) { m[k] = n; any = true; } }); if (!any) { toast('Inserisci almeno un valore'); return; } S.measures.push(m); H.putMeasure(m); if (m.bw && S.profile) S.profile.bw = m.bw; save(); closeModal(); render(); };
  });
}

// ============ ESERCIZI ============
function vEsercizi(){
  const v = $('#view');
  v.innerHTML = `<div class="row"><h1 class="ttl" style="flex:1">Esercizi</h1><button class="btn sm" id="newEx">+ Personalizzato</button></div><div class="card row" style="flex-wrap:nowrap;padding:10px 14px"><div style="flex:1"><b>La mia attrezzatura</b><div class="sub">${esc(gearSummary())}</div></div><button class="btn sm" id="gearB">Modifica</button></div>` + filterBar() + `<div class="card" style="padding-top:4px;padding-bottom:4px"><ul class="list" id="el"></ul></div>`;
  bindFilter(v, $('#el'), exInfo);
  $('#gearB').onclick = () => gearSheet();
  $('#newEx').onclick = () => openModal(shh('Nuovo esercizio') + `<form id="nf"><label class="f"><span>Nome</span><input class="inp" name="n" required></label><div class="grid2"><label class="f"><span>Muscolo principale</span><select class="inp" name="m">${MUSCLES.map(m => `<option>${m}</option>`).join('')}</select></label><label class="f"><span>Attrezzo</span><select class="inp" name="eq">${Object.entries(EQ).map(([k,l]) => `<option value="${k}">${l}</option>`).join('')}</select></label></div><label class="f"><span>Tipo</span><select class="inp" name="t"><option value="c">Multiarticolare</option><option value="i">Monoarticolare</option></select></label><label class="f"><span>Note sull’esecuzione (facoltative)</span><textarea class="inp" name="x" rows="3"></textarea></label><button class="btn pri blk">Crea</button></form>`, sh => {
    sh.querySelector('#nf').onsubmit = e => { e.preventDefault(); const f = e.target; const n = f.n.value.trim(); if (!n) return; S.custom.push({id:'c_' + uid(), n, v:n, eq:f.eq.value, t:f.t.value, m:[f.m.value], s:[], x:f.x.value.trim() ? f.x.value.trim().split('\n').filter(Boolean) : [], e:[], custom:true}); buildEx(); save(); closeModal(); render(); toast('Esercizio creato'); };
  });
}
function exInfo(id){
  const e = EXM[id]; if (!e) return;
  const pts = exSeries(id, 'e1').filter(p => p.y > 0); const last = lastSession(id);
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(e.v || e.n);
  openModal(shh(e.n) + (window.DEMO?.has(id) ? `<div class="demo" id="xdemo"></div><p class="democap">Animazione dimostrativa del movimento</p>` : '') + `<div style="margin:-4px 0 12px">${e.m.map(m => `<span class="tag" style="background:var(--acc);color:#fff">${esc(m)}</span>`).join('')}${e.s.map(m => `<span class="tag">${esc(m)}</span>`).join('')}<span class="tag">${esc(EQ[e.eq])}</span><span class="tag">${e.t === 'c' ? 'multiarticolare' : 'monoarticolare'}</span></div>
  ${e.x.length ? `<h3 style="font-size:22px;margin-bottom:6px">Esecuzione</h3><ol class="steps">${e.x.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
  ${e.e.length ? `<h3 style="font-size:22px;margin:12px 0 6px">Errori comuni</h3><ul class="steps">${e.e.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
  ${e.c ? `<div class="card" style="margin:14px 0 0;padding:12px 14px;border-left:4px solid var(--blue)"><b style="color:var(--blue)">Consiglio</b><p style="margin:4px 0 0">${esc(e.c)}</p></div>` : ''}
  <div class="card" style="margin:14px 0 0;padding:12px 14px"><div class="sub" style="margin-bottom:6px">Serve: ${(e.req || []).length ? e.req.map(r => `<span class="tag"${S.gear && !S.gear.includes(r) ? ' style="color:var(--acc)"' : ''}>${esc(GEARN[r] || r)}</span>`).join('') : '<span class="tag">niente, corpo libero</span>'}</div>
  <label class="row" style="flex-wrap:nowrap"><span style="flex:1"><b>Posso fare questo esercizio</b>${missing(id).length ? `<br><small class="sub" style="color:var(--acc)">Manca: ${esc(missing(id).map(r => GEARN[r] || r).join(', '))}</small>` : ''}</span><input type="checkbox" id="xcan" ${(S.excluded || []).includes(id) ? '' : 'checked'} style="width:26px;height:26px"></label></div>
  <a class="btn blk" href="${yt}" target="_blank" rel="noopener" style="margin:14px 0;text-decoration:none;color:var(--ink)">Guarda i video su YouTube</a>
  ${pts.length ? `<h3 style="font-size:22px;margin-bottom:6px">Il tuo massimale stimato</h3><div class="fig" id="xfig" style="height:180px"></div>` : ''}
  ${last ? `<p class="sub">Ultima volta, ${fdate(last.wk.date,{day:'numeric',month:'long'})}: ${last.sets.map(s => (s.w ? fnum(s.w,2) : 'cl') + '×' + s.r).join(', ')}</p>` : ''}
  ${H.ai ? '<button class="btn blk" id="xask" style="margin-bottom:10px">Chiedi al coach su questo esercizio</button>' : ''}${e.custom ? '<button class="btn dng blk" id="xdel">Elimina esercizio personalizzato</button>' : ''}`, sh => {
    if (sh.querySelector('#xdemo')) DEMO.mount(sh.querySelector('#xdemo'), id);
    sh.querySelector('#xcan').onchange = ev => { S.excluded = (S.excluded || []).filter(x => x !== id); if (!ev.target.checked) S.excluded.push(id); save(); toast(ev.target.checked ? 'Esercizio di nuovo disponibile' : 'Non verrà più proposto'); if (cur === 'esercizi' || cur === 'piano') render(); };
    if (pts.length) lineChart(sh.querySelector('#xfig'), pts, 'kg');
    sh.querySelector('#xask')?.addEventListener('click', () => { closeModal(); H.askAbout(`Ho un dubbio su «${e.n}»: `); });
    sh.querySelector('#xdel')?.addEventListener('click', () => confirmBox('Eliminare "' + e.n + '"? Resterà nello storico come esercizio rimosso.', 'Elimina', () => { S.custom = S.custom.filter(x => x.id !== id); buildEx(); save(); render(); }));
  });
}

// ============ IMPOSTAZIONI ============
function download(name, text, type){
  if (H.download) { H.download(name, text); return; }
  try { const b = new Blob([text], {type}); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch(e) { toast('Download non disponibile qui'); }
}
function toCSV(){
  const rows = [['data','allenamento','esercizio','serie','peso_kg','ripetizioni','rir','e1rm']];
  S.workouts.forEach(w => w.items.forEach(it => it.sets.forEach((s, i) => rows.push([w.date, w.name, exName(it.ex), i + 1, s.w, s.r, s.rir ?? '', s.w ? e1(s.w, s.r).toFixed(1) : '']))));
  return rows.map(r => r.map(c => /[",;\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c).join(';')).join('\n');
}
$('#btnSettings').onclick = () => {
  const st = S.settings, p = S.profile;
  openModal(shh('Impostazioni') + `
  <h3 style="font-size:22px;margin-bottom:8px">Allenamento</h3>
  <label class="f"><span>Livello (regola la velocità di progressione)</span><div class="seg" id="slv">${[['principiante','Principiante'],['intermedio','Intermedio'],['avanzato','Avanzato']].map(([k,l]) => `<button data-v="${k}" aria-pressed="${(p?.level||'intermedio')===k}">${l}</button>`).join('')}</div></label>
  <label class="f row" style="flex-wrap:nowrap"><span style="flex:1;margin:0"><b>Settimana di scarico</b><br><small class="sub">Riduce i pesi consigliati del 15%</small></span><input type="checkbox" id="sdl" ${st.deload?'checked':''} style="width:26px;height:26px"></label>
  <label class="f row" style="flex-wrap:nowrap"><span style="flex:1;margin:0"><b>Suono a fine recupero</b></span><input type="checkbox" id="ssn" ${st.sound?'checked':''} style="width:26px;height:26px"></label>
  <label class="f row" style="flex-wrap:nowrap"><span style="flex:1;margin:0"><b>Vibrazione</b></span><input type="checkbox" id="svb" ${st.vibe?'checked':''} style="width:26px;height:26px"></label>
  <button class="btn sm" id="snot" style="margin-bottom:14px">Attiva notifiche di fine recupero</button>
  <button class="btn sm" id="sgear" style="margin-bottom:14px">La mia attrezzatura · ${esc(gearSummary())}</button>
  <h3 style="font-size:22px;margin-bottom:4px">Incrementi di peso</h3><p class="sub" style="margin:0 0 8px">Il salto minimo disponibile nella tua palestra, in kg.</p>
  <div class="grid2">${Object.keys(EQ).map(k => `<label class="f"><span>${EQ[k]}</span><input class="inp" data-inc="${k}" inputmode="decimal" value="${fnum(st.inc[k],2)}"></label>`).join('')}</div>
  <div class="grid2"><label class="f"><span>Recupero multiarticolari (s)</span><input class="inp" id="rc" inputmode="numeric" value="${st.rest.c}"></label><label class="f"><span>Recupero monoarticolari (s)</span><input class="inp" id="ri" inputmode="numeric" value="${st.rest.i}"></label></div>
  <label class="f"><span>Tema</span><div class="seg" id="sth">${[['auto','Automatico'],['light','Chiaro'],['dark','Scuro']].map(([k,l]) => `<button data-v="${k}" aria-pressed="${st.theme===k}">${l}</button>`).join('')}</div></label>
  <h3 style="font-size:22px;margin:6px 0 4px">Dati</h3><p class="sub" style="margin:0 0 8px" id="syncSt">${esc(H.syncText || 'I dati restano solo su questo dispositivo. Esporta un backup ogni tanto.')}</p>
  <div class="row" style="margin-bottom:10px"><button class="btn sm" id="bexp">Esporta backup</button><button class="btn sm" id="bimp">Importa backup</button><button class="btn sm" id="bcsv">Esporta CSV</button><input type="file" id="bfile" accept=".json,application/json" hidden></div>
  <button class="btn sm dng" id="breset">Cancella tutti i dati</button>
  <button class="btn pri blk" id="sok" style="margin-top:16px">Salva</button>
  <div class="row" style="margin-top:14px"><span class="sub" style="flex:1">Versione dell’app: <b>${VERSION}</b></span>${!window.claude ? '<button class="btn sm" id="supd">Aggiorna ora</button>' : ''}</div>`, sh => {
    sh.querySelector('#supd')?.addEventListener('click', async () => { try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); const rs = await navigator.serviceWorker?.getRegistrations(); await Promise.all((rs || []).map(r => r.update())); } catch(e) {} location.reload(); });
    let lv = p?.level || 'intermedio', th = st.theme;
    sh.querySelector('#slv').onclick = e => { const b = e.target.closest('button'); if (!b) return; lv = b.dataset.v; sh.querySelectorAll('#slv button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    sh.querySelector('#sth').onclick = e => { const b = e.target.closest('button'); if (!b) return; th = b.dataset.v; sh.querySelectorAll('#sth button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    sh.querySelector('#sgear').onclick = () => gearSheet();
    sh.querySelector('#snot').onclick = async () => { try { if (!('Notification' in window)) return toast('Notifiche non supportate'); const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notifiche attive' : 'Permesso negato'); } catch(e) { toast('Notifiche non disponibili'); } };
    sh.querySelector('#sok').onclick = () => {
      st.deload = sh.querySelector('#sdl').checked; st.sound = sh.querySelector('#ssn').checked; st.vibe = sh.querySelector('#svb').checked; st.theme = th;
      sh.querySelectorAll('[data-inc]').forEach(i => { const n = pnum(i.value); if (n > 0) st.inc[i.dataset.inc] = n; });
      const rc = parseInt(sh.querySelector('#rc').value), ri = parseInt(sh.querySelector('#ri').value); if (rc > 0) st.rest.c = rc; if (ri > 0) st.rest.i = ri;
      S.profile = {...(S.profile || {sex:'x', bw:null, goal:'ipertrofia', days:4, minutes:60, equip:'completa', prio:[]}), level:lv};
      save(); applyTheme(); closeModal(); render(); if (S.active && $('#wk').classList.contains('on')) drawWorkout(); toast('Impostazioni salvate');
    };
    sh.querySelector('#bexp').onclick = () => download(`carico-backup-${dstr()}.json`, JSON.stringify(S), 'application/json');
    sh.querySelector('#bcsv').onclick = () => download(`carico-serie-${dstr()}.csv`, '﻿' + toCSV(), 'text/csv');
    sh.querySelector('#bimp').onclick = () => sh.querySelector('#bfile').click();
    sh.querySelector('#bfile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.workouts)) throw 0; confirmBox(`Sostituire i dati attuali con il backup (${d.workouts.length} allenamenti)?`, 'Importa', () => { S = {...structuredClone(DEF), ...d}; buildEx(); save(); H.replaceAll(); applyTheme(); render(); toast('Backup importato'); }); } catch(err) { toast('File non valido'); } };
    sh.querySelector('#breset').onclick = () => confirmBox('Cancellare tutti i dati? Allenamenti, piani e misure andranno persi.', 'Cancella tutto', () => { S = structuredClone(DEF); buildEx(); save(); H.replaceAll(); applyTheme(); location.hash = 'oggi'; render(); });
  });
};

// ============ AVVIO ============
window.APP = {H, DEF, estMin, available, whyNot, gearSummary, get S(){ return S; }, set S(v){ S = v; }, save, render, route, toast, openModal, closeModal, shh, confirmBox, buildEx, exName, get EXM(){ return EXM; }, allEx,
  recommend, lastSession, e1, wVol, wSets, weekKey, dstr, pdate, fdate, fnum, pnum, esc, uid, drawWorkout, activePlan, generatePlan, applyTheme,
  wkOpen: () => $('#wk').classList.contains('on'), get cur(){ return cur; }};
if (window.COACH_INIT) window.COACH_INIT(window.APP);
route();
if (S.active) openWorkout();
if (!window.claude && 'serviceWorker' in navigator && location.protocol.startsWith('http')) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
window.__carico = {recommend, stepFrom, generatePlan, get S(){ return S; }};
}
