// Animazioni originali degli esercizi: figura stilizzata in SVG, generata dal codice.
(() => {
const G = 186; // linea del pavimento
const L = {T:52, U:28, F:26, K:38, S:38, FT:12};
const R = Math.PI / 180;
const dir = a => [Math.sin(a * R), Math.cos(a * R)];       // 0 = giù, 90 = avanti, 180 = su
const tdir = a => [Math.sin(a * R), -Math.cos(a * R)];     // busto: 0 = verticale, 90 = in avanti
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- vista laterale ----------
function side(p){
  const rel = {hip:[0, 0]};
  rel.sh = add([0, 0], tdir(p.t), L.T);
  if (p.sy) rel.sh = [rel.sh[0], rel.sh[1] - p.sy];
  const al = p.al ?? 1; rel.el = add(rel.sh, dir(p.ua), L.U * al); rel.ha = add(rel.el, dir(p.fa), L.F * al);
  rel.kn = add([0, 0], dir(p.th), L.K); rel.an = add(rel.kn, dir(p.sh), L.S);
  const f = p.ft ?? 0; rel.toe = add(rel.an, [Math.cos(f * R), Math.sin(f * R)], L.FT);
  if (p.th2 != null) { rel.kn2 = add([0, 0], dir(p.th2), L.K); rel.an2 = add(rel.kn2, dir(p.sh2), L.S); const f2 = p.ft2 ?? 0; rel.toe2 = add(rel.an2, [Math.cos(f2 * R), Math.sin(f2 * R)], L.FT); }
  if (p.ua2 != null) { rel.el2 = add(rel.sh, dir(p.ua2), L.U); rel.ha2 = add(rel.el2, dir(p.fa2), L.F); }
  const [rj, rx, ry] = p.root, o = [rx - rel[rj][0], ry - rel[rj][1]];
  const P = {}; for (const k in rel) P[k] = [rel[k][0] + o[0], rel[k][1] + o[1]];
  const td = tdir(p.t); P.head = add(P.sh, td, 17); P.neck = add(P.sh, td, 5);
  P.grip = p.hd != null ? add(P.ha, dir(p.hd), 9) : P.ha;
  P.td = td;
  return P;
}
// ---------- vista frontale ----------
function front(p){
  const P = {}, cx = 100;
  let shY = p.shY ?? 62;
  const mirror = (v, s) => [v[0] * s, v[1]];
  if (p.root === 'hands') {
    const hx = p.hx ?? 34, hy = p.hy ?? 24;
    const rU = dir(p.a), rF = dir(p.f);
    const shR = [cx + hx - rF[0] * L.F - rU[0] * L.U, hy - rF[1] * L.F - rU[1] * L.U];
    shY = shR[1];
  }
  shY -= p.sy || 0;
  const hipY = p.hipY ?? (p.shY0 ?? shY + (p.sy || 0)) + 50;
  for (const s of [1, -1]) {
    const k = s > 0 ? 'R' : 'L';
    const sh = [cx + 20 * s, shY];
    const el = add(sh, mirror(dir(p.a), s), L.U), ha = add(el, mirror(dir(p.f), s), L.F);
    const hip = [cx + 10 * s, p.root === 'hands' ? shY + 50 : (p.seat ? 128 : hipY)];
    let kn, an;
    const lg = s > 0 && p.lR != null ? p.lR : (p.l || 0);
    if (p.st != null) { // gambe con caviglie fisse a terra: ginocchia calcolate e piegate verso l'esterno
      an = [cx + p.st * s, G - 2];
      const dx = an[0] - hip[0], dy = an[1] - hip[1], d = Math.min(Math.hypot(dx, dy), L.K + L.S - .01), a = d / 2, h = Math.sqrt(Math.max(0, L.K * L.K - a * a));
      const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
      kn = [hip[0] + ux * a + uy * h * s, hip[1] + uy * a - ux * h * s];
    }
    else if (p.seat) { kn = [hip[0] + Math.sin((p.l || 0) * R) * 30 * s, hip[1] + 8]; an = [kn[0] + Math.sin((p.l || 0) * R) * 6 * s, kn[1] + 44]; }
    else { kn = add(hip, mirror(dir(lg), s), L.K); an = add(kn, mirror(dir(lg + (p.lk || 0)), s), L.S); }
    Object.assign(P, {['sh' + k]:sh, ['el' + k]:el, ['ha' + k]:ha, ['hip' + k]:hip, ['kn' + k]:kn, ['an' + k]:an});
  }
  P.head = [cx, p.headY ?? shY - 19];
  return P;
}
const fix = n => Math.round(n * 10) / 10;
const seg = (a, b, w, c = 'var(--dm-ink)', op = 1) => `<line x1="${fix(a[0])}" y1="${fix(a[1])}" x2="${fix(b[0])}" y2="${fix(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;
const circ = (p, r, fill, extra = '') => `<circle cx="${fix(p[0])}" cy="${fix(p[1])}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill = 'var(--dm-eq)', rx = 3) => `<rect x="${fix(x)}" y="${fix(y)}" width="${fix(w)}" height="${fix(h)}" rx="${rx}" fill="${fill}"/>`;
const W = 'var(--dm-w)', EQC = 'var(--dm-eq)';

// attrezzi
const plate = p => circ(p, 12, W) + circ(p, 3.5, 'var(--dm-bg)');
const dumb = p => rect(p[0] - 8, p[1] - 3, 16, 6, W, 2) + rect(p[0] - 9, p[1] - 6, 5, 12, W, 2) + rect(p[0] + 4, p[1] - 6, 5, 12, W, 2);
const handle = p => rect(p[0] - 5, p[1] - 5, 10, 10, EQC, 3);
const cable = (p, a) => seg(a, p, 1.6, EQC) + circ(a, 4, EQC);
const kbell = p => circ(add(p, [0, 10]), 8, W) + `<path d="M${fix(p[0] - 6)} ${fix(p[1] + 5)} Q${fix(p[0])} ${fix(p[1] - 7)} ${fix(p[0] + 6)} ${fix(p[1] + 5)}" fill="none" stroke="${W}" stroke-width="3"/>`;
const band = (p, a) => seg(a, p, 2.4, W) + circ(a, 3, W);
const hold = (eq, p) => eq === 'bil' ? plate(p) : eq === 'man' ? dumb(p) : eq === 'kb' ? kbell(p) : eq === 'smith' ? seg([p[0], 6], [p[0], G], 2, EQC) + plate(p) : eq === 'cav' || eq === 'mac' || eq === 'band' ? handle(p) : '';
const pull = (eq, p, a) => eq === 'cav' ? cable(p, a) : eq === 'band' ? band(p, a) : '';
const bench = (x1, x2, y) => rect(x1, y, x2 - x1, 8, EQC) + seg([x1 + 8, y + 8], [x1 + 8, G], 3, EQC) + seg([x2 - 8, y + 8], [x2 - 8, G], 3, EQC);
const pad = (a, b, off) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l * off, dx / l * off]; return seg(add(a, n), add(b, n), 7, EQC); };

function drawSide(P, o){
  let s = '';
  const far = 0.35;
  if (P.kn2) s += seg(P.hip, P.kn2, 8, undefined, far) + seg(P.kn2, P.an2, 8, undefined, far) + seg(P.an2, P.toe2, 6, undefined, far);
  if (P.el2) s += seg(P.sh, P.el2, 7, undefined, far) + seg(P.el2, P.ha2, 7, undefined, far);
  s += seg(P.hip, P.kn, 9) + seg(P.kn, P.an, 9) + seg(P.an, P.toe, 6);
  s += seg(P.hip, P.sh, 12) + circ(P.head, 10, 'var(--dm-ink)');
  s += seg(P.sh, P.el, 8) + seg(P.el, P.ha, 8);
  if (P.grip !== P.ha) s += seg(P.ha, P.grip, 5);
  return s;
}
function drawFront(P){
  let s = '';
  for (const k of ['L', 'R']) s += seg(P['hip' + k], P['kn' + k], 9) + seg(P['kn' + k], P['an' + k], 9);
  s += `<path d="M${fix(P.shL[0])} ${fix(P.shL[1])} L${fix(P.shR[0])} ${fix(P.shR[1])} L${fix(P.hipR[0] + 3)} ${fix(P.hipR[1])} L${fix(P.hipL[0] - 3)} ${fix(P.hipL[1])}Z" fill="var(--dm-ink)" stroke="var(--dm-ink)" stroke-width="6" stroke-linejoin="round"/>`;
  s += circ(P.head, 11, 'var(--dm-ink)');
  for (const k of ['L', 'R']) s += seg(P['sh' + k], P['el' + k], 8) + seg(P['el' + k], P['ha' + k], 8);
  return s;
}

// ---------- schemi di movimento ----------
// ogni schema: {v:'s'|'f', A, B, back(P), fore(P,eq)} ; back = attrezzi dietro la figura, fore = davanti
const stand = {root:['an', 100, G - 2], t:0, th:0, sh:0, ua:0, fa:0};
const S = (base, a, b) => [{...base, ...a}, {...base, ...b}];
const T = {};
T.squat = {A:{...stand, root:['an', 96, G - 2], t:5, ua:-40, fa:175}, B:{...stand, root:['an', 96, G - 2], t:40, th:80, sh:-32, ua:-25, fa:165}, fore:(P, eq) => eq ? hold(eq, P.ha) : ''};
T.frontsquat = {A:{...stand, root:['an', 96, G - 2], t:4, ua:70, fa:215}, B:{...stand, root:['an', 96, G - 2], t:24, th:86, sh:-40, ua:85, fa:230}, fore:P => plate(P.ha)};
T.goblet = {A:{...stand, root:['an', 96, G - 2], t:4, ua:20, fa:160}, B:{...stand, root:['an', 96, G - 2], t:22, th:88, sh:-38, ua:40, fa:175}, fore:(P, eq) => eq === 'kb' ? kbell(add(P.ha, [0, -8])) : dumb(P.ha)};
T.hack = {A:{...stand, root:['an', 110, G - 2], t:-8, ua:30, fa:150}, B:{...stand, root:['an', 110, G - 2], t:5, th:88, sh:-35, ua:40, fa:160}, back:P => pad(P.hip, P.sh, -9)};
T.legpress = {A:{root:['hip', 84, 148], t:-55, th:160, sh:70, ua:30, fa:30}, B:{root:['hip', 84, 148], t:-55, th:122, sh:122, ua:30, fa:30},
  back:P => pad(P.hip, add(P.hip, tdir(-55), 60), -9) + seg([60, 160], [120, 160], 5, EQC), fore:P => { const d = dir(122), n = [-d[1], d[0]]; return seg(add(P.an, n, -18), add(P.an, n, 18), 6, EQC); }};
T.lunge = {A:{root:['an', 128, G - 2], t:0, th:8, sh:0, th2:-22, sh2:-22, ft2:40, ua:0, fa:0}, B:{root:['an', 128, G - 2], t:4, th:85, sh:-10, th2:-4, sh2:-85, ft2:80, ua:0, fa:0}, fore:(P, eq) => hold(eq, P.ha)};
T.bulgarian = {A:{root:['an', 132, G - 2], t:4, th:12, sh:-2, th2:-28, sh2:-105, ft2:60, ua:0, fa:0}, B:{root:['an', 132, G - 2], t:10, th:85, sh:-12, th2:-2, sh2:-115, ft2:70, ua:0, fa:0}, back:() => bench(30, 78, 140), fore:P => dumb(P.ha)};
T.legext = {A:{root:['hip', 92, 132], t:-8, th:90, sh:5, ua:15, fa:20}, B:{root:['hip', 92, 132], t:-8, th:90, sh:88, ua:15, fa:20}, back:P => pad(P.hip, P.sh, -9) + rect(70, 138, 62, 8) + seg([100, 146], [100, G], 4, EQC), fore:P => circ(add(P.an, [0, -2]), 6, EQC)};
T.seatcurl = {A:{root:['hip', 92, 132], t:-8, th:90, sh:85, ua:15, fa:20}, B:{root:['hip', 92, 132], t:-8, th:90, sh:-15, ua:15, fa:20}, back:P => pad(P.hip, P.sh, -9) + rect(70, 138, 62, 8) + seg([100, 146], [100, G], 4, EQC), fore:P => circ(add(P.an, [4, 4]), 6, EQC) + rect(P.kn[0] - 22, P.kn[1] - 16, 26, 7)};
T.lyingcurl = {A:{root:['hip', 112, 132], t:90, th:-90, sh:-90, ua:150, fa:110}, B:{root:['hip', 112, 132], t:90, th:-90, sh:-168, ua:150, fa:110}, back:() => bench(40, 175, 140), fore:P => circ(add(P.an, [0, -6]), 6, EQC)};
T.rdl = {A:{...stand, root:['an', 92, G - 2], th:4, sh:-3}, B:{...stand, root:['an', 92, G - 2], t:75, th:20, sh:-8}, fore:(P, eq) => hold(eq, P.ha)};
T.deadlift = {A:{...stand, root:['an', 88, G - 2], t:72, th:70, sh:-25}, B:{...stand, root:['an', 88, G - 2], t:0, th:2, sh:0}, fore:P => plate(P.ha)};
T.hipthrust = {A:{root:['an', 146, G - 2], t:-70, th:120, sh:-6, ua:70, fa:70}, B:{root:['an', 146, G - 2], t:-95, th:95, sh:-6, ua:95, fa:95}, back:(P, eq) => bench(22, 66, 152), fore:(P, eq) => eq === 'mac' ? rect(P.hip[0] - 10, P.hip[1] - 12, 20, 7) : eq === 'man' ? dumb(add(P.hip, [0, -6])) : hold(eq, add(P.hip, [0, -12]))};
T.calf = {A:{...stand, root:['toe', 104, G - 14], ft:0}, B:{...stand, root:['toe', 104, G - 14], ft:55}, back:() => rect(88, G - 12, 34, 12)};
T.calfm = {A:{...stand, root:['toe', 104, G - 14], ft:0, ua:-30, fa:170}, B:{...stand, root:['toe', 104, G - 14], ft:55, ua:-30, fa:170}, back:() => rect(88, G - 12, 34, 12), fore:P => rect(P.sh[0] - 14, P.sh[1] - 11, 24, 8)};
T.calfseat = {A:{root:['toe', 132, G - 14], t:0, th:90, sh:0, ft:0, ua:30, fa:90}, B:{root:['toe', 132, G - 14], t:0, th:90, sh:0, ft:50, ua:30, fa:90}, back:P => rect(P.hip[0] - 18, P.hip[1] + 5, 40, 8) + rect(118, G - 12, 30, 12), fore:P => rect(P.kn[0] - 10, P.kn[1] - 14, 22, 8)};
T.bench = {A:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:180, fa:180}, B:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:10, fa:175}, back:() => bench(38, 126, 138), fore:(P, eq) => hold(eq, P.ha)};
T.incline = {A:{root:['hip', 112, 140], t:-58, th:85, sh:-5, ua:172, fa:172}, B:{root:['hip', 112, 140], t:-58, th:85, sh:-5, ua:18, fa:168}, back:P => pad(P.hip, add(P.sh, P.td, 14), -10) + bench(86, 132, 146), fore:(P, eq) => hold(eq, P.ha)};
T.benchfly = {A:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:180, fa:180}, B:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:232, fa:125}, back:() => bench(38, 126, 138), fore:P => dumb(P.ha)};
T.skull = {A:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:192, fa:188}, B:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:192, fa:282}, back:() => bench(38, 126, 138), fore:P => plate(P.ha)};
T.chestpress = {A:{root:['hip', 78, 140], t:-6, th:90, sh:0, ua:25, fa:100}, B:{root:['hip', 78, 140], t:-6, th:90, sh:0, ua:88, fa:88}, back:P => pad(P.hip, add(P.sh, P.td, 14), -9) + rect(58, 146, 52, 8) + seg([84, 154], [84, G], 4, EQC), fore:P => handle(P.ha)};
T.press = {A:{...stand, root:['an', 100, G - 2], ua:15, fa:175}, B:{...stand, root:['an', 100, G - 2], ua:176, fa:178}, fore:(P, eq) => hold(eq, P.ha)};
T.seatpress = {A:{root:['hip', 92, 140], t:0, th:90, sh:0, ua:15, fa:175}, B:{root:['hip', 92, 140], t:0, th:90, sh:0, ua:176, fa:178}, back:P => pad(P.hip, add(P.sh, P.td, 14), -9) + rect(72, 146, 46, 8) + seg([94, 154], [94, G], 4, EQC), fore:(P, eq) => hold(eq, P.ha)};
T.dip = {A:{root:['ha', 112, 112], t:8, th:12, sh:-55, ua:360, fa:0}, B:{root:['ha', 112, 112], t:24, th:15, sh:-60, ua:205, fa:-5}, back:() => rect(86, 110, 64, 6) + seg([140, 116], [140, G], 4, EQC)};
T.pushup = {A:{root:['ha', 150, G - 2], t:65, ua:0, fa:0, th:-65, sh:-65, ft:70}, B:{root:['ha', 150, G - 2], t:86, ua:-120, fa:45, th:-86, sh:-86, ft:80}};
T.row = {A:{...stand, root:['an', 92, G - 2], t:65, th:22, sh:-8}, B:{...stand, root:['an', 92, G - 2], t:65, th:22, sh:-8, ua:-70, fa:0}, fore:(P, eq) => hold(eq, P.ha)};
T.row1 = {A:{root:['an', 70, G - 2], t:82, th:15, sh:-6, ua:0, fa:0, ua2:2, fa2:0}, B:{root:['an', 70, G - 2], t:82, th:15, sh:-6, ua:-75, fa:0, ua2:2, fa2:0}, back:P => bench(P.ha2[0] - 14, P.ha2[0] + 40, P.ha2[1] + 3), fore:(P, eq) => hold(eq || 'man', P.ha)};
T.seatrow = {A:{root:['hip', 66, 168], t:18, th:82, sh:70, ua:90, fa:90}, B:{root:['hip', 66, 168], t:-6, th:82, sh:70, ua:-50, fa:85}, back:P => rect(48, 174, 40, 8) + seg([60, 182], [60, G], 4, EQC), fore:(P, eq) => pull(eq === 'band' ? 'band' : 'cav', P.ha, [188, 170]) + handle(P.ha)};
T.chestrow = {A:{...stand, root:['an', 96, G - 2], t:45, th:8, sh:-4}, B:{...stand, root:['an', 96, G - 2], t:45, th:8, sh:-4, ua:-62, fa:0}, back:P => pad(add(P.hip, P.td, 18), add(P.sh, P.td, 6), 10), fore:(P, eq) => hold(eq, P.ha)};
T.pulldown = {A:{root:['hip', 92, 140], t:-10, th:90, sh:0, ua:175, fa:176}, B:{root:['hip', 92, 140], t:-14, th:90, sh:0, ua:22, fa:172}, back:() => rect(72, 146, 46, 8) + seg([94, 154], [94, G], 4, EQC), fore:P => cable(P.ha, [P.ha[0], 2]) + handle(P.ha) + rect(P.kn[0] - 12, P.kn[1] - 14, 22, 7)};
T.pullover = {A:{...stand, root:['an', 82, G - 2], t:18, th:6, sh:-3, ua:158, fa:162}, B:{...stand, root:['an', 82, G - 2], t:18, th:6, sh:-3, ua:2, fa:2}, fore:P => cable(P.ha, [184, 14]) + handle(P.ha)};
T.facepull = {A:{...stand, root:['an', 84, G - 2], t:-6, ua:90, fa:90}, B:{...stand, root:['an', 84, G - 2], t:-6, ua:258, fa:150}, fore:(P, eq) => pull(eq === 'band' ? 'band' : 'cav', P.ha, [190, 56]) + handle(P.ha)};
T.curl = {A:{...stand, root:['an', 96, G - 2], ua:0, fa:4}, B:{...stand, root:['an', 96, G - 2], ua:-6, fa:150}, fore:(P, eq) => hold(eq, P.ha) + pull(eq, P.ha, eq === 'band' ? [P.toe[0], G - 2] : [150, G - 4])};
T.inclinecurl = {A:{root:['hip', 100, 140], t:-35, th:88, sh:-5, ua:-12, fa:-10}, B:{root:['hip', 100, 140], t:-35, th:88, sh:-5, ua:-12, fa:140}, back:P => pad(P.hip, add(P.sh, P.td, 14), -10) + bench(80, 124, 146), fore:P => dumb(P.ha)};
T.preacher = {A:{root:['hip', 78, 140], t:12, th:90, sh:0, ua:42, fa:46}, B:{root:['hip', 78, 140], t:12, th:90, sh:0, ua:42, fa:168}, back:P => rect(70, 146, 40, 8) + seg([88, 154], [88, G], 4, EQC), fore:P => pad(P.sh, P.el, 7) + plate(P.ha)};
T.pushdown = {A:{...stand, root:['an', 92, G - 2], t:10, ua:2, fa:160}, B:{...stand, root:['an', 92, G - 2], t:10, ua:2, fa:6}, fore:(P, eq) => (eq === 'mac' ? '' : pull(eq === 'band' ? 'band' : 'cav', P.ha, [150, 6])) + handle(P.ha)};
T.ohext = {A:{...stand, root:['an', 104, G - 2], t:22, th:6, sh:-4, ua:162, fa:318}, B:{...stand, root:['an', 104, G - 2], t:22, th:6, sh:-4, ua:162, fa:168}, fore:(P, eq) => eq === 'cav' ? cable(P.ha, [10, 150]) + handle(P.ha) : dumb(P.ha)};
T.ohextseat = {A:{root:['hip', 96, 140], t:0, th:90, sh:0, ua:172, fa:320}, B:{root:['hip', 96, 140], t:0, th:90, sh:0, ua:172, fa:176}, back:() => bench(74, 120, 146), fore:P => dumb(P.ha)};
T.crunch = {A:{root:['hip', 104, 176], t:-90, th:140, sh:32, ua:90, fa:90}, B:{root:['hip', 104, 176], t:-58, th:140, sh:32, ua:58, fa:58}};
T.cablecrunch = {A:{root:['hip', 104, 148], t:12, th:0, sh:-90, ft:90, ua:150, fa:205}, B:{root:['hip', 104, 148], t:78, th:0, sh:-90, ft:90, ua:220, fa:270}, fore:P => cable(P.ha, [124, 2]) + handle(P.ha)};
T.legraise = {A:{root:['ha', 104, 24], t:0, th:0, sh:0, ua:180, fa:180}, B:{root:['ha', 104, 24], t:-6, th:96, sh:96, ua:180, fa:180}, back:() => seg([60, 22], [160, 22], 5, EQC)};
T.abwheel = {A:{root:['kn', 42, G - 3], t:62, th:-15, sh:-90, ft:90, ua:0, fa:0}, B:{root:['kn', 42, G - 3], t:82, th:-55, sh:-90, ft:90, ua:66, fa:66}, fore:P => circ(add(P.ha, [0, 4]), 9, 'none', `stroke="${W}" stroke-width="5"`)};
T.hyper = {A:{root:['hip', 104, 118], t:158, th:-55, sh:-55, ua:-158, fa:-40}, B:{root:['hip', 104, 118], t:80, th:-55, sh:-55, ua:-80, fa:40}, back:P => rect(92, 122, 26, 10) + seg([104, 132], [70, G], 4, EQC) + circ(add(P.an, [4, 2]), 5, EQC)};
T.wristcurl = {A:{root:['hip', 82, 140], t:18, th:90, sh:0, ua:28, fa:90, hd:40}, B:{root:['hip', 82, 140], t:18, th:90, sh:0, ua:28, fa:90, hd:160}, back:() => rect(62, 146, 44, 8) + seg([84, 154], [84, G], 4, EQC), fore:P => dumb(P.grip)};
// vista frontale
const fstand = {a:8, f:8, l:4, lk:0};
const barF = P => seg(add(P.haL, [-22, 0]), add(P.haR, [22, 0]), 4, EQC) + rect(P.haL[0] - 30, P.haL[1] - 11, 7, 22, W) + rect(P.haR[0] + 23, P.haR[1] - 11, 7, 22, W);
T.latraise = {v:'f', A:{...fstand}, B:{...fstand, a:86, f:92}, fore:(P, eq) => ['L', 'R'].map(k => eq === 'cav' || eq === 'band' ? pull(eq, P['ha' + k], eq === 'band' ? [k === 'L' ? 88 : 112, G - 2] : [k === 'L' ? 150 : 50, G - 4]) + handle(P['ha' + k]) : eq === 'mac' ? handle(P['ha' + k]) : dumb(P['ha' + k])).join('')};
T.fly = {v:'f', A:{...fstand, a:86, f:96}, B:{...fstand, a:24, f:-48}, fore:P => ['L', 'R'].map(k => cable(P['ha' + k], [k === 'L' ? 8 : 192, 40]) + handle(P['ha' + k])).join('')};
T.pecdeck = {v:'f', A:{...fstand, seat:true, a:86, f:96}, B:{...fstand, seat:true, a:24, f:-48}, back:() => rect(78, 50, 44, 82, 'var(--dm-eq)', 6), fore:P => ['L', 'R'].map(k => handle(P['ha' + k])).join('')};
T.revfly = {v:'f', A:{...fstand, seat:true, a:24, f:-48}, B:{...fstand, seat:true, a:88, f:94}, back:() => rect(78, 50, 44, 82, 'var(--dm-eq)', 6), fore:P => ['L', 'R'].map(k => handle(P['ha' + k])).join('')};
T.shrug = {v:'f', A:{...fstand, sy:0, shY0:62}, B:{...fstand, sy:9, shY0:62}, fore:P => dumb(P.haL) + dumb(P.haR)};
T.pulldownf = {v:'f', A:{...fstand, seat:true, a:150, f:162}, B:{...fstand, seat:true, a:48, f:168}, fore:P => seg(add(P.haL, [-8, 0]), add(P.haR, [8, 0]), 5, EQC) + cable([100, (P.haL[1] + P.haR[1]) / 2], [100, 2]) + rect(70, P.knL[1] - 4, 60, 7)};
T.pullup = {v:'f', A:{root:'hands', hx:34, hy:24, a:166, f:170, l:2, lk:0}, B:{root:'hands', hx:34, hy:24, a:52, f:168, l:4, lk:18}, back:() => seg([30, 24], [170, 24], 5, EQC)};
T.abd = {v:'f', A:{...fstand, seat:true, a:12, f:20, l:4}, B:{...fstand, seat:true, a:12, f:20, l:36}, back:() => rect(70, 128, 60, 10), fore:P => rect(P.knL[0] - 12, P.knL[1] - 6, 8, 16) + rect(P.knR[0] + 4, P.knR[1] - 6, 8, 16)};
T.add = {v:'f', A:{...fstand, seat:true, a:12, f:20, l:36}, B:{...fstand, seat:true, a:12, f:20, l:4}, back:() => rect(70, 128, 60, 10), fore:P => rect(P.knL[0] + 4, P.knL[1] - 6, 8, 16) + rect(P.knR[0] - 12, P.knR[1] - 6, 8, 16)};

// ---------- schemi aggiuntivi ----------
const benchB = () => bench(38, 126, 138);
T.pulloverlying = {A:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:180, fa:180}, B:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:262, fa:262}, back:benchB, fore:P => dumb(P.ha)};
T.standpress = {A:{...stand, root:['an', 100, G - 2], t:6, ua:25, fa:100}, B:{...stand, root:['an', 100, G - 2], t:6, ua:88, fa:88}, fore:P => band(P.ha, [12, 72]) + handle(P.ha)};
T.squathang = {A:{...stand, root:['an', 96, G - 2], t:4}, B:{...stand, root:['an', 96, G - 2], t:30, th:82, sh:-34, ua:-6, fa:-6}, fore:(P, eq) => hold(eq, P.ha)};
T.airsquat = {A:{...stand, root:['an', 96, G - 2], t:2, ua:90, fa:90}, B:{...stand, root:['an', 96, G - 2], t:32, th:84, sh:-34, ua:70, fa:70}};
T.lungebar = {A:{...T.lunge.A, ua:-40, fa:175}, B:{...T.lunge.B, ua:-36, fa:172}, fore:P => plate(P.ha)};
T.stepup = {A:{root:['an', 132, 150], t:8, th:80, sh:-15, th2:0, sh2:0, ft2:0, ua:0, fa:0}, B:{root:['an', 132, 150], t:0, th:0, sh:0, th2:62, sh2:-12, ft2:20, ua:0, fa:0}, back:() => rect(110, 150, 52, 36), fore:(P, eq) => hold(eq, P.ha)};
T.rdl1 = {A:{...stand, root:['an', 100, G - 2], th:4, sh:-3, th2:0, sh2:0, ft2:0}, B:{...stand, root:['an', 100, G - 2], t:80, th:14, sh:-6, th2:-80, sh2:-80, ft2:90}, fore:(P, eq) => hold(eq, P.ha)};
T.goodmorning = {A:{...stand, root:['an', 96, G - 2], th:4, sh:-3, ua:-40, fa:175}, B:{...stand, root:['an', 96, G - 2], t:72, th:18, sh:-6, ua:30, fa:248}, fore:P => plate(P.ha)};
T.swing = {A:{...stand, root:['an', 100, G - 2], t:70, th:28, sh:-10, ua:-18, fa:-18}, B:{...stand, root:['an', 100, G - 2], t:-4, ua:92, fa:92}, fore:P => kbell(P.ha)};
T.pullthrough = {A:{...stand, root:['an', 110, G - 2], t:72, th:28, sh:-10, ua:-12, fa:-12}, B:{...stand, root:['an', 110, G - 2], t:-2, ua:6, fa:6}, fore:P => cable(P.ha, [8, G - 6]) + handle(P.ha)};
T.bridge = {A:{root:['sh', 60, 178], t:-95, th:120, sh:5, ua:95, fa:95}, B:{root:['sh', 60, 178], t:-115, th:95, sh:5, ua:115, fa:115}, fore:(P, eq) => eq === 'bil' ? plate(add(P.hip, [0, -12])) : ''};
T.gkick = {A:{...stand, root:['an', 104, G - 2], t:14, th2:0, sh2:0, ft2:0, ua:42, fa:60}, B:{...stand, root:['an', 104, G - 2], t:16, th2:-48, sh2:-48, ft2:30, ua:42, fa:60}, back:P => rect(P.ha[0] - 3, P.ha[1] - 4, 8, G - P.ha[1] + 4), fore:P => cable(P.an2, [178, G - 4])};
T.nordic = {A:{root:['kn', 72, G - 3], t:0, th:0, sh:-90, ft:90, ua:30, fa:60}, B:{root:['kn', 72, G - 3], t:62, th:-62, sh:-90, ft:90, ua:80, fa:100}, back:P => rect(P.an[0] - 8, P.an[1] - 12, 14, 8)};
T.standcurl = {A:{...stand, root:['an', 96, G - 2], t:8, ua:60, fa:90, th2:0, sh2:0, ft2:0}, B:{...stand, root:['an', 96, G - 2], t:8, ua:60, fa:90, th2:-6, sh2:-108, ft2:-60}, back:P => rect(P.ha[0] + 2, P.ha[1] - 4, 8, G - P.ha[1] + 4), fore:P => circ(add(P.an2, [-4, 0]), 6, EQC)};
T.revcrunch = {A:{root:['hip', 104, 176], t:-90, th:135, sh:40, ua:90, fa:90}, B:{root:['hip', 104, 170], t:-90, th:205, sh:150, ua:90, fa:90}};
T.kneeraise = {A:{...T.legraise.A}, B:{...T.legraise.B, th:100, sh:10}, back:T.legraise.back};
T.crunchmac = {A:{root:['hip', 92, 140], t:0, th:90, sh:0, ua:150, fa:210}, B:{root:['hip', 92, 140], t:42, th:90, sh:0, ua:192, fa:252}, back:P => rect(72, 146, 46, 8) + seg([94, 154], [94, G], 4, EQC), fore:P => handle(P.ha)};
T.situp = {A:{...T.crunch.A}, B:{...T.crunch.B, t:-8, ua:10, fa:10}};
T.lyingraise = {A:{root:['hip', 110, 132], t:-90, th:90, sh:90, ua:200, fa:200}, B:{root:['hip', 110, 132], t:-90, th:175, sh:175, ua:200, fa:200}, back:() => bench(38, 120, 138)};
T.thruster = {A:{...stand, root:['an', 96, G - 2], t:30, th:82, sh:-34, ua:20, fa:170}, B:{...stand, root:['an', 96, G - 2], t:0, ua:176, fa:178}, fore:(P, eq) => hold(eq, P.ha)};
T.frontraise = {A:{...stand, root:['an', 96, G - 2], ua:4, fa:4}, B:{...stand, root:['an', 96, G - 2], ua:94, fa:94}, fore:(P, eq) => hold(eq, P.ha) + pull(eq, P.ha, [70, G - 4])};
T.uprow = {v:'f', A:{...fstand, a:10, f:10}, B:{...fstand, a:80, f:-105}, fore:(P, eq) => seg(add(P.haL, [-8, 0]), add(P.haR, [8, 0]), 4, EQC) + (eq === 'cav' ? cable([100, (P.haL[1] + P.haR[1]) / 2], [100, G - 2]) : rect(P.haL[0] - 16, P.haL[1] - 9, 6, 18, W) + rect(P.haR[0] + 10, P.haR[1] - 9, 6, 18, W))};
T.kickback = {A:{...stand, root:['an', 92, G - 2], t:70, th:20, sh:-8, ua:-75, fa:0}, B:{...stand, root:['an', 92, G - 2], t:70, th:20, sh:-8, ua:-75, fa:-75}, fore:(P, eq) => hold(eq, P.ha) + pull(eq, P.ha, [176, G - 4])};
T.invrow = {A:{root:['ha', 140, 100], t:76, ua:180, fa:180, th:-76, sh:-76, ft:-70}, B:{root:['ha', 140, 100], t:64, ua:250, fa:120, th:-64, sh:-64, ft:-60}, back:() => seg([140, 100], [140, G], 3, EQC) + circ([140, 100], 4, EQC)};
T.benchdip = {A:{root:['ha', 70, 140], t:0, ua:-6, fa:-6, th:70, sh:30}, B:{root:['ha', 70, 140], t:0, ua:-70, fa:35, th:88, sh:50}, back:() => bench(26, 74, 140)};
T.landpress = {A:{...stand, root:['an', 104, G - 2], t:10, ua:30, fa:150}, B:{...stand, root:['an', 104, G - 2], t:12, ua:128, fa:124}, fore:P => { const piv = [14, G - 2], d = [P.ha[0] - piv[0], P.ha[1] - piv[1]]; return seg(piv, add(P.ha, d, .08), 4, EQC) + circ(add(piv, d, .2), 10, W); }};
T.spider = {A:{...stand, root:['an', 96, G - 2], t:45, th:8, sh:-4}, B:{...stand, root:['an', 96, G - 2], t:45, th:8, sh:-4, ua:0, fa:150}, back:P => pad(add(P.hip, P.td, 18), add(P.sh, P.td, 6), 10), fore:P => dumb(P.ha)};
T.conc = {A:{root:['hip', 78, 140], t:35, th:90, sh:0, ua:25, fa:25}, B:{root:['hip', 78, 140], t:35, th:90, sh:0, ua:25, fa:160}, back:() => rect(58, 146, 40, 8) + seg([78, 154], [78, G], 4, EQC), fore:P => dumb(P.ha)};
T.yraise = {A:{...stand, root:['an', 96, G - 2], t:45, th:8, sh:-4}, B:{...stand, root:['an', 96, G - 2], t:45, th:8, sh:-4, ua:148, fa:148}, back:P => pad(add(P.hip, P.td, 18), add(P.sh, P.td, 6), 10), fore:P => dumb(P.ha)};
T.highcurl = {v:'f', A:{...fstand, a:90, f:90}, B:{...fstand, a:90, f:205}, fore:P => cable(P.haL, [8, 46]) + cable(P.haR, [192, 46]) + handle(P.haL) + handle(P.haR)};
T.shrugbar = {v:'f', A:{...fstand, sy:0, shY0:62}, B:{...fstand, sy:9, shY0:62}, fore:barF};
T.calfbar = {A:{...stand, root:['toe', 104, G - 14], ft:0, ua:-40, fa:175}, B:{...stand, root:['toe', 104, G - 14], ft:55, ua:-40, fa:175}, back:() => rect(88, G - 12, 34, 12), fore:P => hold('smith', P.ha)};

// ---------- schemi corretti dopo la revisione ----------
const incBench = P => pad(P.hip, add(P.sh, P.td, 14), -10) + bench(86, 132, 146);
T.benchfly2 = {A:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:180, fa:180}, B:{root:['hip', 120, 132], t:-90, th:62, sh:0, ua:180, fa:186, al:.32}, back:benchB, fore:P => dumb(P.ha)};
T.inclinefly = {A:{root:['hip', 112, 140], t:-58, th:85, sh:-5, ua:172, fa:172}, B:{root:['hip', 112, 140], t:-58, th:85, sh:-5, ua:172, fa:180, al:.32}, back:incBench, fore:P => dumb(P.ha)};
T.decline = {A:{root:['hip', 118, 118], t:-108, th:55, sh:-30, ua:180, fa:180}, B:{root:['hip', 118, 118], t:-108, th:55, sh:-30, ua:8, fa:172}, back:P => pad(add(P.sh, P.td, 16), P.hip, 10) + seg([112, 130], [112, G], 4, EQC) + seg([60, 150], [60, G], 4, EQC) + circ(add(P.kn, [4, 8]), 6, EQC), fore:P => plate(P.ha)};
T.inclpress = {A:{root:['hip', 78, 140], t:-14, th:90, sh:0, ua:30, fa:110}, B:{root:['hip', 78, 140], t:-14, th:90, sh:0, ua:128, fa:128}, back:P => pad(P.hip, add(P.sh, P.td, 14), -9) + rect(58, 146, 52, 8) + seg([84, 154], [84, G], 4, EQC), fore:P => handle(P.ha)};
T.pushinc = {A:{root:['ha', 150, 140], t:52, ua:0, fa:0, th:-52, sh:-52, ft:60}, B:{root:['ha', 150, 140], t:72, ua:-125, fa:45, th:-72, sh:-72, ft:70}, back:() => bench(130, 190, 140)};
T.pushdec = {A:{root:['ha', 150, G - 2], t:98, ua:0, fa:0, th:-98, sh:-98, ft:90}, B:{root:['ha', 150, G - 2], t:106, ua:-120, fa:45, th:-106, sh:-106, ft:90}, back:() => bench(2, 48, 150)};
T.pullassist = {v:'f', A:{...T.pullup.A, l:2, lk:-80}, B:{...T.pullup.B, l:2, lk:-80}, back:() => seg([30, 24], [170, 24], 5, EQC), fore:P => rect(P.knL[0] - 12, P.knL[1] + 2, P.knR[0] - P.knL[0] + 24, 8)};
T.pullband = {v:'f', A:{...T.pullup.A}, B:{...T.pullup.B}, back:() => seg([30, 24], [170, 24], 5, EQC), fore:P => `<path d="M100 24 L${fix(P.anR[0] - 4)} ${fix(P.anR[1] - 4)} L${fix(P.anR[0] + 6)} ${fix(P.anR[1] - 4)} Z" fill="none" stroke="${W}" stroke-width="2.4"/>`};
T.tbar = {A:{...stand, root:['an', 96, G - 2], t:62, th:24, sh:-8}, B:{...stand, root:['an', 96, G - 2], t:62, th:24, sh:-8, ua:-58, fa:2}, fore:P => { const piv = [10, G - 2], d = [P.ha[0] - piv[0], P.ha[1] - piv[1]]; return seg(piv, add(P.ha, d, .05), 4, EQC) + circ(add(piv, d, .82), 12, W) + circ(add(piv, d, .82), 3.5, 'var(--dm-bg)'); }};
T.invrow = {A:{root:['ha', 150, 83], t:65, ua:205, fa:205, th:-65, sh:-65, ft:-60}, B:{root:['ha', 150, 83], t:51, ua:256, fa:127, th:-51, sh:-51, ft:-50}, back:() => seg([150, 83], [150, G], 3, EQC) + circ([150, 83], 5, EQC)};
T.highrow = {A:{root:['hip', 66, 168], t:14, th:82, sh:70, ua:112, fa:112}, B:{root:['hip', 66, 168], t:-4, th:82, sh:70, ua:-112, fa:90}, back:P => rect(48, 174, 40, 8) + seg([60, 182], [60, G], 4, EQC), fore:P => cable(P.ha, [188, 104]) + handle(P.ha)};
T.pushpress = {A:{...stand, root:['an', 100, G - 2], t:4, th:22, sh:-22, ua:15, fa:175}, B:{...stand, root:['an', 100, G - 2], t:0, ua:176, fa:178}, fore:P => plate(P.ha)};
T.latmac = {v:'f', A:{...fstand, seat:true, a:10, f:150}, B:{...fstand, seat:true, a:88, f:160}, back:() => rect(78, 50, 44, 82, 'var(--dm-eq)', 6), fore:P => ['L', 'R'].map(k => rect(P['el' + k][0] - 5, P['el' + k][1] - 8, 10, 16)).join('')};
const bentF = {a:6, f:6, l:6, lk:-10, shY:100, hipY:112, headY:97};
T.reardelt = {v:'f', A:{...bentF}, B:{...bentF, a:86, f:94}, fore:P => dumb(P.haL) + dumb(P.haR)};
T.reardeltinc = {v:'f', A:{...bentF}, B:{...bentF, a:86, f:94}, back:() => rect(84, 92, 32, 60, 'var(--dm-eq)', 6) + seg([100, 152], [100, G], 4, EQC), fore:P => dumb(P.haL) + dumb(P.haR)};
T.reardeltcable = {v:'f', A:{...fstand, a:24, f:-48}, B:{...fstand, a:88, f:94}, fore:P => cable(P.haL, [192, 64]) + cable(P.haR, [8, 64]) + handle(P.haL) + handle(P.haR)};
T.flylow = {v:'f', A:{...fstand, a:34, f:38}, B:{...fstand, a:22, f:-130}, fore:P => ['L', 'R'].map(k => cable(P['ha' + k], [k === 'L' ? 8 : 192, G - 6]) + handle(P['ha' + k])).join('')};
T.flyhigh = {v:'f', A:{...fstand, a:132, f:132}, B:{...fstand, a:22, f:-38}, fore:P => ['L', 'R'].map(k => cable(P['ha' + k], [k === 'L' ? 8 : 192, 14]) + handle(P['ha' + k])).join('')};
T.conc = {A:{root:['hip', 70, 140], t:42, th:90, sh:0, ua:4, fa:4}, B:{root:['hip', 70, 140], t:42, th:90, sh:0, ua:4, fa:158}, back:() => rect(48, 146, 40, 8) + seg([68, 154], [68, G], 4, EQC), fore:P => dumb(P.ha)};
T.preacher2 = {A:{...T.preacher.A}, B:{...T.preacher.B}, back:T.preacher.back, fore:(P, eq) => pad(P.sh, P.el, 7) + hold(eq, P.ha)};
T.benchdip = {A:{root:['ha', 50, 140], t:6, ua:-22, fa:-18, th:72, sh:28}, B:{root:['ha', 50, 140], t:8, ua:-82, fa:30, th:88, sh:50}, back:() => bench(8, 56, 140)};
T.dipassist = {A:{...T.dip.A, th:-2, sh:-75}, B:{...T.dip.B, th:-4, sh:-75}, back:T.dip.back, fore:P => rect(P.kn[0] - 14, P.kn[1] + 1, 26, 8)};
T.trimac = {A:{root:['hip', 82, 140], t:-4, th:90, sh:0, ua:40, fa:170}, B:{root:['hip', 82, 140], t:-4, th:90, sh:0, ua:40, fa:44}, back:P => pad(P.hip, add(P.sh, P.td, 10), -9) + rect(62, 146, 44, 8) + seg([84, 154], [84, G], 4, EQC), fore:P => pad(P.sh, P.el, 7) + handle(P.ha)};
T.legpress1 = {A:{...T.legpress.A, th2:110, sh2:30}, B:{...T.legpress.B, th2:110, sh2:30}, back:T.legpress.back, fore:T.legpress.fore};
T.hlegpress = {A:{root:['hip', 62, 150], t:-22, th:150, sh:52, ua:25, fa:40, ft:-80}, B:{root:['hip', 62, 150], t:-22, th:94, sh:92, ua:25, fa:40, ft:-80}, back:P => pad(P.hip, add(P.sh, P.td, 14), -9) + rect(46, 156, 44, 8) + seg([66, 164], [66, G], 4, EQC), fore:P => seg(add(P.an, [4, -22]), add(P.an, [4, 16]), 6, EQC)};
T.calfpress = {A:{root:['hip', 84, 148], t:-55, th:122, sh:122, ft:-100, ua:30, fa:30}, B:{root:['hip', 84, 148], t:-55, th:122, sh:122, ft:-40, ua:30, fa:30}, back:P => pad(P.hip, add(P.hip, tdir(-55), 60), -9) + seg([60, 160], [120, 160], 5, EQC), fore:P => { const d = dir(122), n = [-d[1], d[0]], c = add(P.toe, d, 3); return seg(add(c, n, -16), add(c, n, 16), 6, EQC); }};
T.sumo = {v:'f', A:{a:2, f:2, st:40, hipY:148, shY:104, headY:88}, B:{a:2, f:2, st:40, hipY:112, shY:62}, fore:barF};
T.cableabd = {v:'f', A:{...fstand, a:10, f:10, l:4, lR:4}, B:{...fstand, a:10, f:10, l:4, lR:36}, fore:P => cable(P.anR, [16, G - 4]) + circ(P.anR, 4, EQC)};
T.cableadd = {v:'f', A:{...fstand, a:10, f:10, l:4, lR:30}, B:{...fstand, a:10, f:10, l:4, lR:-8}, fore:P => cable(P.anR, [192, G - 4]) + circ(P.anR, 4, EQC)};
T.bandabd = {v:'f', A:{...fstand, seat:true, a:12, f:20, l:4}, B:{...fstand, seat:true, a:12, f:20, l:34}, back:() => rect(70, 128, 60, 10), fore:P => seg(add(P.knL, [0, -2]), add(P.knR, [0, -2]), 3, W)};
T.crunchmac = {A:{root:['hip', 92, 140], t:0, th:90, sh:0, ua:30, fa:150}, B:{root:['hip', 92, 140], t:40, th:90, sh:0, ua:70, fa:190}, back:P => pad(P.hip, add(P.hip, tdir(0), 56), -9) + rect(72, 146, 46, 8) + seg([94, 154], [94, G], 4, EQC), fore:P => rect(P.ha[0] - 6, P.ha[1] - 4, 14, 8)};
T.goodmorning = {A:{...stand, root:['an', 96, G - 2], th:4, sh:-3, ua:-40, fa:175}, B:{...stand, root:['an', 96, G - 2], t:72, th:18, sh:-6, ua:32, fa:247}, fore:P => { const n = [-Math.cos(Math.atan2(P.td[0], -P.td[1])), -Math.sin(Math.atan2(P.td[0], -P.td[1]))]; return plate(add(P.sh, n, 8)); }};
T.calf = {A:{...stand, root:['toe', 104, G - 14], ft:0}, B:{...stand, root:['toe', 104, G - 14], ft:62}, back:() => rect(88, G - 12, 34, 12), fore:(P, eq) => eq ? hold(eq, P.ha) : ''};
T.calfm = {A:{...stand, root:['toe', 104, G - 14], ft:0, ua:-30, fa:170}, B:{...stand, root:['toe', 104, G - 14], ft:62, ua:-30, fa:170}, back:() => rect(88, G - 12, 34, 12), fore:P => rect(P.sh[0] - 14, P.sh[1] - 11, 24, 8)};

const MAP = {
  panca_piana:['bench','bil'], panca_incl:['incline','bil'], panca_man:['bench','man'], panca_incl_man:['incline','man'], chest_press:['chestpress','mac'],
  croci_man:['benchfly2','man'], croci_cavi:['fly','cav'], pec_deck:['pecdeck','mac'], dip:['dip'], piegamenti:['pushup'],
  trazioni:['pullup'], lat_machine:['pulldownf','cav'], lat_presa_stretta:['pulldown','cav'], rematore_bil:['row','bil'], rematore_man:['row1','man'],
  pulley:['seatrow','cav'], rematore_mac:['chestrow','mac'], rematore_panca_incl:['chestrow','man'], pullover_cavo:['pullover','cav'],
  scrollate_man:['shrug','man'], military:['press','bil'], lento_man:['seatpress','man'], shoulder_press_mac:['seatpress','mac'],
  alzate_lat:['latraise','man'], alzate_lat_cavo:['latraise','cav'], alzate_post:['reardelt','man'], face_pull:['facepull','cav'], reverse_pec:['revfly','mac'],
  curl_bil:['curl','bil'], curl_man:['curl','man'], hammer:['curl','man'], curl_panca_incl:['inclinecurl','man'], curl_cavo:['curl','cav'], curl_scott:['preacher','bil'],
  pushdown:['pushdown','cav'], estensioni_sopra:['ohext','cav'], french:['skull','bil'], estensioni_man:['ohextseat','man'], panca_stretta:['bench','bil'],
  squat:['squat','bil'], front_squat:['frontsquat','bil'], leg_press:['legpress','mac'], hack_squat:['hack','mac'], goblet:['goblet','man'],
  affondi:['lunge','man'], bulgaro:['bulgarian','man'], leg_ext:['legext','mac'], stacco:['deadlift','bil'], rdl:['rdl','bil'], rdl_man:['rdl','man'],
  leg_curl_sdraiato:['lyingcurl','mac'], leg_curl_seduto:['seatcurl','mac'], hip_thrust:['hipthrust','bil'], hip_thrust_man:['hipthrust','man'],
  abductor:['abd','mac'], adductor:['add','mac'], iperestensioni:['hyper'], calf_piedi:['calfm','mac'], calf_seduto:['calfseat','mac'], calf_man:['calf','man'],
  crunch_cavo:['cablecrunch','cav'], leg_raise:['legraise'], ab_wheel:['abwheel'], crunch:['crunch'], wrist_curl:['wristcurl','man'],
  panca_decl:['decline','bil'], panca_smith:['bench','smith'], panca_incl_smith:['incline','smith'], panca_man_neutra:['bench','man'], croci_incl_man:['inclinefly','man'], croci_cavi_basso:['flylow','cav'], croci_cavi_alto:['flyhigh','cav'],
  chest_press_incl:['inclpress','mac'], piegamenti_incl:['pushinc'], piegamenti_decl:['pushdec'], piegamenti_diamante:['pushup'], pullover_man:['pulloverlying','man'], spinte_elastico:['standpress','band'],
  trazioni_supine:['pullup'], trazioni_neutre:['pullup'], trazioni_assistite:['pullassist'], trazioni_elastico:['pullband'], lat_supina:['pulldownf','cav'], lat_braccio:['pulldown','cav'],
  rematore_tbar:['tbar','bil'], rematore_pendlay:['row','bil'], rematore_supino:['row','bil'], rematore_cavo_braccio:['seatrow','cav'], rematore_inverso:['invrow'], rematore_kb:['row1','kb'], rematore_elastico:['seatrow','band'], rematore_alto_cavo:['highrow','cav'],
  scrollate_bil:['shrugbar','bil'], tirate_mento:['uprow','bil'], tirate_cavo:['uprow','cav'], arnold:['seatpress','man'], lento_man_piedi:['press','man'], lento_smith:['seatpress','smith'], push_press:['pushpress','bil'], landmine_press:['landpress'],
  alzate_frontali:['frontraise','man'], alzate_frontali_cavo:['frontraise','cav'], alzate_lat_macchina:['latmac','mac'], alzate_lat_elastico:['latraise','band'], alzate_post_cavo:['reardeltcable','cav'], alzate_post_panca:['reardeltinc','man'], face_pull_elastico:['facepull','band'], lento_kb:['press','kb'],
  curl_ez:['curl','bil'], curl_concentrato:['conc','man'], curl_scott_man:['preacher2','man'], curl_scott_mac:['preacher2','mac'], curl_spider:['spider','man'], curl_martello_cavo:['curl','cav'], curl_inverso:['curl','bil'], curl_elastico:['curl','band'], curl_bayesian:['curl','cav'], curl_cavo_alto:['highcurl','cav'],
  pushdown_corda:['pushdown','cav'], pushdown_inverso:['pushdown','cav'], pushdown_braccio:['pushdown','cav'], kickback_man:['kickback','man'], kickback_cavo:['kickback','cav'], french_man:['skull','man'], dip_panca:['benchdip'], estensioni_ez_seduto:['ohextseat','bil'], tricipiti_macchina:['trimac','mac'], pushdown_elastico:['pushdown','band'], dip_assistiti:['dipassist'],
  squat_smith:['squat','smith'], squat_box:['squat','bil'], squat_man:['squathang','man'], squat_kb:['goblet','kb'], squat_corpo:['airsquat'], split_squat:['lunge','man'], affondi_indietro:['lunge','man'], affondi_bil:['lungebar','bil'], step_up:['stepup','man'], step_up_corpo:['stepup'], affondi_corpo:['lunge'],
  leg_press_unilaterale:['legpress1','mac'], leg_press_orizzontale:['hlegpress','mac'], leg_ext_unilaterale:['legext','mac'],
  stacco_sumo:['sumo','bil'], stacco_trap:['deadlift','bil'], stacco_gambe_tese:['rdl','bil'], rdl_unilaterale:['rdl1','man'], good_morning:['goodmorning','bil'], rdl_kb:['rdl','kb'], kb_swing:['swing','kb'], pull_through:['pullthrough','cav'],
  hip_thrust_smith:['hipthrust','smith'], hip_thrust_mac:['hipthrust','mac'], ponte_glutei:['bridge'], ponte_glutei_bil:['bridge','bil'], calcio_cavo:['gkick','cav'], abduzioni_elastico:['bandabd','band'], abduzioni_cavo:['cableabd','cav'], adduzioni_cavo:['cableadd','cav'], nordic:['nordic'], leg_curl_piedi:['standcurl','mac'], iperestensioni_45:['hyper'],
  calf_leg_press:['calfpress','mac'], calf_smith:['calfbar','smith'], calf_corpo:['calf'], crunch_inverso:['revcrunch'], ginocchia_petto_sbarra:['kneeraise'], crunch_macchina:['crunchmac','mac'], sit_up:['situp'], leg_raise_panca:['lyingraise'],
  wrist_curl_inverso:['wristcurl','man'], thruster:['thruster','man'], y_raise:['yraise','man']
};

function lerpPose(A, B, t){
  const o = {};
  for (const k in A) {
    const a = A[k], b = B[k];
    if (typeof a === 'number' && typeof b === 'number') o[k] = lerp(a, b, t);
    else if (Array.isArray(a)) o[k] = typeof a[1] === 'number' ? [a[0], lerp(a[1], b[1], t), lerp(a[2], b[2], t)] : a;
    else o[k] = a;
  }
  return o;
}
function frame(id, t){
  const m = MAP[id]; if (!m) return '';
  const tp = T[m[0]], eq = m[1] || '';
  const pose = lerpPose(tp.A, tp.B, t);
  const P = tp.v === 'f' ? front(pose) : side(pose);
  return seg([4, G + 1], [196, G + 1], 2, 'var(--dm-ground)') + (tp.back ? tp.back(P, eq) : '') + (tp.v === 'f' ? drawFront(P) : drawSide(P)) + (tp.fore ? tp.fore(P, eq) : '');
}
const STYLE = '--dm-ink:var(--ink);--dm-eq:color-mix(in srgb,var(--mute) 55%,transparent);--dm-w:var(--acc);--dm-bg:var(--card);--dm-ground:var(--line)';

// gestore unico delle animazioni visibili
const live = new Set(); let raf = 0, t0 = 0;
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) { const d = e.target.__demo; if (d) d.vis = e.isIntersecting; } if (!raf && live.size) raf = requestAnimationFrame(loop); }) : null;
const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(ts){
  raf = 0; if (!t0) t0 = ts;
  for (const d of live) {
    if (!d.el.isConnected) { live.delete(d); io && io.unobserve(d.el); continue; }
    if (!d.vis) continue;
    const per = 2600, ph = ((ts - t0) % per) / per, p = ph < .5 ? ph * 2 : 2 - ph * 2;
    const e = (1 - Math.cos(Math.PI * Math.min(1, p * 1.12))) / 2;
    d.svg.innerHTML = frame(d.id, e);
  }
  if (live.size) raf = requestAnimationFrame(loop);
}
window.DEMO = {
  has: id => !!MAP[id],
  // crea una demo animata dentro el
  mount(el, id, {size} = {}){
    if (!MAP[id]) return false;
    el.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="Animazione dell'esercizio" style="${STYLE};width:100%;height:100%;display:block">${frame(id, reduce ? 1 : 0)}</svg>`;
    if (reduce) return true;
    const d = {el, id, svg:el.firstChild, vis:!io}; live.add(d);
    if (io) { el.__demo = d; io.observe(el); }
    if (!raf) raf = requestAnimationFrame(loop);
    return true;
  },
  still: (id, t = .55) => MAP[id] ? `<svg viewBox="0 0 200 200" aria-hidden="true" style="${STYLE};width:100%;height:100%;display:block">${frame(id, t)}</svg>` : '',
  _frame: frame, _map: MAP
};
})();
