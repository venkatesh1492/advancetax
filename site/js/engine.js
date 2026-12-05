/* Advance tax engine — Income-tax Act, 2025 / Finance Act, 2026.
   Pure functions. Every rate, limit and date comes from the config object C,
   so the Settings > Tax rates screen can change any of them. */
(function (G) {
'use strict';
const INF = 1e15;

const DEFAULTS = {
  year: 2026,                       // tax year 2026-27 (1 Apr 2026 – 31 Mar 2027)
  slabs: {
    nw:  [[4e5,0],[8e5,.05],[12e5,.10],[16e5,.15],[2e6,.20],[24e5,.25],[INF,.30]],
    old: [[25e4,0],[5e5,.05],[1e6,.20],[INF,.30]],
    old60: [[3e5,0],[5e5,.05],[1e6,.20],[INF,.30]],
    old80: [[5e5,0],[1e6,.20],[INF,.30]],
    coop: [[1e4,.10],[2e4,.20],[INF,.30]]
  },
  std: { nw: 75000, old: 50000 },
  rebate: { nwLimit: 12e5, nwMax: 6e4, oldLimit: 5e5, oldMax: 12500 },
  cess: .04,
  sc: {
    ind: [[5e6,.10],[1e7,.15],[2e7,.25],[5e7,.37]],
    nwCap: .25, specialCap: .15, aopCoCap: .15,
    firm: [[1e7,.12]], la: [[1e7,.12]], dco: [[1e7,.07],[1e8,.12]], coop: [[1e7,.07],[1e8,.12]],
    fco: [[1e7,.02],[1e8,.05]], concessional: .10, unx: .25
  },
  rate: { dco25: .25, dco30: .30, s200: .22, s201: .15, firm: .30, la: .30, fco: .35, coop203: .22, coop204: .15 },
  special: { s111: .20, ltcg: .125, l112a: .125, ex112a: 125000, landIdx: .20, win: .30, vda: .30, unx: .30, nrDiv: .20, nrRoy: .20 },
  mat: .14, amt: .185, amtCoop: .15, amtIndThreshold: 2e6,
  hpCap: 2e5, agriMin: 5000,
  adv: { threshold: 10000, pct: [.15,.45,.75,1], tol: [.12,.36,.75,1], months: [3,3,3,1], interest: .01 },
  presum: { adDigital: .06, adCash: .08, ada: .50, aeHeavy: 1000, aeOther: 7500, adLimit: 2e7, adLimitDigital: 3e7, adaLimit: 5e6, adaLimitDigital: 75e5, cashShare: .05 }
};

const clone = o => JSON.parse(JSON.stringify(o));
function merge(base, over) { // deep merge, arrays replaced
  if (!over || typeof over !== 'object') return base;
  for (const k of Object.keys(over)) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], v);
    else if (v !== undefined && v !== null) base[k] = clone(v);
  }
  return base;
}
const config = over => merge(clone(DEFAULTS), over || {});

const ENT = { ind:'Individual', huf:'Hindu Undivided Family', aop:'AOP / BOI / AJP', firm:'Partnership firm / LLP', dco:'Domestic company', fco:'Foreign company', coop:'Co-operative society', la:'Local authority' };
const REG = {
  ind: [['new','New regime — s. 202 (default)'],['old','Old regime — opted out of s. 202']],
  dco: [['n25','Normal 25% — Tax Year 2024-25 turnover up to ₹400 crore'],['n30','Normal 30% — other domestic companies'],['s200','Concessional 22% — s. 200 (old 115BAA)'],['s201','New manufacturing 15% — s. 201 (old 115BAB)']],
  coop: [['nor','Normal slab rates (10% / 20% / 30%)'],['bad','Concessional 22% — s. 203 (old 115BAD)'],['bae','New manufacturing 15% — s. 204 (old 115BAE)']],
  firm: [['flat','30% flat']], fco: [['flat','35% flat']], la: [['flat','30% flat']]
};
REG.huf = REG.ind; REG.aop = REG.ind;

function slabTax(x, s) { let t = 0, lo = 0; for (const [hi, r] of s) { if (x > lo) t += (Math.min(x, hi) - lo) * r; lo = hi; } return t; }
const r10 = x => Math.round(x / 10) * 10, f100 = x => Math.floor(x / 100) * 100;
const inr = x => (x < 0 ? '-' : '') + '₹' + Math.round(Math.abs(x)).toLocaleString('en-IN');
const capSc = (sc, cap) => sc.map(([t, r]) => [t, Math.min(r, cap)]).filter((x, i, a) => i === 0 || x[1] !== a[i - 1][1]);

function prof(v, C) {
  const e = v.ent, g = v.reg, pct = x => Math.round(x * 1000) / 10 + '%';
  const P = { capSp:false, reb:null, adj:false, std:0, alt:null, fsc:null, sc:[], slab:null, flat:0, desc:'' };
  const ih = ['ind','huf','aop'].includes(e);
  if (ih) {
    const nw = g === 'new';
    P.slab = nw ? C.slabs.nw : (e === 'ind' && v.res === 'r' && v.age === '80') ? C.slabs.old80 : (e === 'ind' && v.res === 'r' && v.age === '60') ? C.slabs.old60 : C.slabs.old;
    P.sc = nw ? capSc(C.sc.ind, C.sc.nwCap) : C.sc.ind;
    if (e === 'aop' && v.aopCo) P.sc = capSc(P.sc, C.sc.aopCoCap);
    P.capSp = true;
    if (e === 'ind' && v.res === 'r') P.reb = nw ? 'new' : 'old';
    P.adj = e !== 'aop' && v.res === 'r';
    P.std = e === 'ind' ? (nw ? C.std.nw : C.std.old) : 0;
    if (!nw) P.alt = { k:'AMT', thr:C.amtIndThreshold, rate:C.amt };
    P.desc = nw ? 'New tax regime u/s 202 (slab rates)' : 'Old tax regime (slab rates)';
  } else if (e === 'firm') { P.flat = C.rate.firm; P.sc = C.sc.firm; P.alt = { k:'AMT', thr:0, rate:C.amt }; P.desc = 'Flat rate ' + pct(P.flat); }
  else if (e === 'la') { P.flat = C.rate.la; P.sc = C.sc.la; P.desc = 'Flat rate ' + pct(P.flat); }
  else if (e === 'fco') { P.flat = C.rate.fco; P.sc = C.sc.fco; P.alt = { k:'MAT', thr:0, rate:C.mat }; P.desc = 'Flat rate ' + pct(P.flat); }
  else if (e === 'dco') {
    if (g === 's200' || g === 's201') { P.flat = g === 's200' ? C.rate.s200 : C.rate.s201; P.fsc = C.sc.concessional; P.desc = (g === 's200' ? 'Section 200' : 'Section 201') + ' — ' + pct(P.flat) + ' + ' + pct(P.fsc) + ' surcharge'; }
    else { P.flat = g === 'n25' ? C.rate.dco25 : C.rate.dco30; P.sc = C.sc.dco; P.alt = { k:'MAT', thr:0, rate:C.mat }; P.desc = 'Normal provisions — ' + pct(P.flat); }
  } else if (e === 'coop') {
    if (g === 'bad' || g === 'bae') { P.flat = g === 'bad' ? C.rate.coop203 : C.rate.coop204; P.fsc = C.sc.concessional; P.desc = (g === 'bad' ? 'Section 203' : 'Section 204') + ' — ' + pct(P.flat) + ' + ' + pct(P.fsc) + ' surcharge'; }
    else { P.slab = C.slabs.coop; P.sc = C.sc.coop; P.alt = { k:'AMT', thr:0, rate:C.amtCoop }; P.desc = 'Normal slab rates for co-operative societies'; }
  }
  P.nw = ih && g === 'new'; P.pi = ih; P.idxOK = (e === 'ind' || e === 'huf') && v.res === 'r'; P.nrOK = (ih && v.res === 'nr') || e === 'fco';
  return P;
}

function busCalc(v, C) {
  const m = v.bm, L = [], W = [], Q = C.presum; let inc = 0, basis = '', single = false;
  const pc = x => Math.round(x * 1000) / 10 + '%';
  if (m === 'reg') {
    L.push(['Net profit as per P&L', v.bnp]);
    if (v.badd) L.push(['Add: disallowances / inadmissible expenses', v.badd]);
    if (v.bless) L.push(['Less: exempt income / allowable items', -v.bless]);
    if (v.bdep) L.push(['Less: excess of tax depreciation over book', -v.bdep]);
    inc = v.bnp + v.badd - v.bless - v.bdep;
    if (v.bloss) { const s = Math.min(v.bloss, Math.max(0, inc)); L.push(['Less: brought-forward loss / unabsorbed depreciation', -s]); inc -= s; }
    basis = 'Regular books';
  } else if (m === 'ad') {
    const T = v.tdig + v.tcash, pr = v.tdig * Q.adDigital + v.tcash * Q.adCash;
    L.push([pc(Q.adDigital) + ' of digital turnover of ' + inr(v.tdig), v.tdig * Q.adDigital]);
    if (v.tcash) L.push([pc(Q.adCash) + ' of cash turnover of ' + inr(v.tcash), v.tcash * Q.adCash]);
    inc = Math.max(pr, v.bdecl); if (v.bdecl > pr) L.push(['Higher income declared', v.bdecl]);
    basis = 'Presumptive — s. 58 Sl. 1 (old 44AD)'; single = true;
    const lim = v.tcash <= T * Q.cashShare ? Q.adLimitDigital : Q.adLimit;
    if (T > lim) W.push('Turnover ' + inr(T) + ' exceeds the ' + inr(lim) + ' limit for s. 58 Sl. 1.');
    if (!['ind','huf','firm'].includes(v.ent)) W.push('Presumptive business income is available only to resident individuals, HUFs and partnership firms (not LLPs or companies).');
    if (v.ent === 'firm') W.push('Check that the firm is not an LLP — LLPs cannot opt for presumptive taxation.');
  } else if (m === 'ada') {
    const pr = v.grc * Q.ada; L.push([pc(Q.ada) + ' of gross receipts of ' + inr(v.grc), pr]);
    inc = Math.max(pr, v.bdecl); if (v.bdecl > pr) L.push(['Higher income declared', v.bdecl]);
    basis = 'Presumptive — s. 58 Sl. 3 (old 44ADA)'; single = true;
    const lim = v.gcash <= v.grc * Q.cashShare ? Q.adaLimitDigital : Q.adaLimit;
    if (v.grc > lim) W.push('Gross receipts exceed the ' + inr(lim) + ' limit for s. 58 Sl. 3.');
    if (!['ind','firm'].includes(v.ent)) W.push('Presumptive professional income is available only to resident individuals and partnership firms (not LLPs).');
    if (v.ent === 'firm') W.push('Check that the firm is not an LLP — LLPs cannot opt for presumptive taxation.');
  } else if (m === 'ae') {
    const pr = v.hv * Q.aeHeavy + v.ov * Q.aeOther;
    if (v.hv) L.push(['Heavy goods vehicles: ' + v.hv + ' tonne-months × ' + inr(Q.aeHeavy), v.hv * Q.aeHeavy]);
    if (v.ov) L.push(['Other goods vehicles: ' + v.ov + ' vehicle-months × ' + inr(Q.aeOther), v.ov * Q.aeOther]);
    inc = Math.max(pr, v.bdecl); if (v.bdecl > pr) L.push(['Higher income declared', v.bdecl]);
    basis = 'Presumptive — s. 58 Sl. 2 (old 44AE); regular instalments apply';
  }
  if (single && v.res === 'nr') W.push('Presumptive taxation under s. 58 is for residents only.');
  return { inc: Math.round(inc), lines: L, basis, single, warn: W };
}

const NM = { S:'salary', hp:'house property', bus:'business income', os:'other sources', div:'dividend', stn:'STCG (normal rates)', s111:'STCG on listed equity', land:'LTCG on land / building', l112:'other LTCG', l112a:'LTCG on listed equity' };
function heads(v, P, C) {
  const L = [], cf = { hp:0, bus:0, stcl:0, ltcl:0 };
  const h = { S: P.std ? Math.max(0, v.sal - P.std) : 0, hp: v.hp, bus: v.bus, os: v.os, div: P.nrOK ? 0 : v.div, stn: v.stn, s111: v.s111, land: v.lland, lidx: (P.idxOK && v.landPre) ? v.lidx : null, l112: v.l112, l112a: v.l112a };
  const so = (keys, amt, tag) => { for (const k of keys) { if (amt <= 0) break; const t = Math.min(Math.max(0, h[k]), amt); if (t > 0) { h[k] -= t; if (k === 'land' && h.lidx != null) h.lidx = Math.max(0, h.lidx - t); amt -= t; L.push(tag + ' of ' + inr(t) + ' set off against ' + NM[k]); } } return amt; };
  cf.ltcl = so(['land','l112','l112a'], v.ltcl, 'Long-term capital loss');
  cf.stcl = so(['stn','s111','land','l112','l112a'], v.stcl, 'Short-term capital loss');
  if (h.bus < 0) { const l = -h.bus; h.bus = 0; cf.bus = so(['hp','os','div','stn','s111','land','l112','l112a'], l, 'Business loss'); }
  if (h.hp < 0) { const l = -h.hp; h.hp = 0; const allow = P.nw ? 0 : Math.min(l, C.hpCap); const left = so(['S','bus','os','div','stn','s111','land','l112','l112a'], allow, 'House property loss'); cf.hp = l - allow + left; }
  const gN = h.S + h.hp + h.bus + h.os + h.div + h.stn;
  const dedUse = Math.max(0, Math.min(v.dedU, gN)); const N = gN - dedUse;
  const sp = h.s111 + h.land + h.l112 + h.l112a + v.win + v.vda + v.unx + (P.nrOK ? v.nrd + v.nrr : 0);
  return { h, L, cf, cfTot: cf.hp + cf.bus + cf.stcl + cf.ltcl, gN, dedUse, N, GTI: gN + sp, TI: r10(Math.max(0, N + sp)) };
}

function base(P, a, C) {
  const S = C.special;
  let N = a.N, s111 = a.s111, land = a.land, lidx = a.lidx, l112 = a.l112, l112a = Math.max(0, a.l112a - S.ex112a), adjUsed = 0;
  const BE = P.slab && P.slab[0][1] === 0 ? P.slab[0][0] : 0;
  if (P.adj && BE) { let sh = Math.max(0, BE - N); const tk = x => { const t = Math.min(x, sh); sh -= t; adjUsed += t; return t; }; s111 -= tk(s111); const tl = tk(land); land -= tl; if (lidx != null) lidx = Math.max(0, lidx - tl); l112 -= tk(l112); l112a -= tk(l112a); }
  let tN = P.slab ? slabTax(N, P.slab) : N * P.flat, pi = false;
  if (P.pi && a.agri > C.agriMin && a.TI > BE) { tN = Math.max(0, slabTax(N + a.agri, P.slab) - slabTax(BE + a.agri, P.slab)); pi = true; }
  const t111 = s111 * S.s111, tLand12 = land * S.ltcg, tLandIdx = lidx != null ? lidx * S.landIdx : null, idxUsed = tLandIdx != null && tLandIdx < tLand12, tLand = idxUsed ? tLandIdx : tLand12;
  const t112 = l112 * S.ltcg, t112a = l112a * S.l112a, tW = a.win * S.win, tV = a.vda * S.vda, tU = a.unx * S.unx, tNd = a.nrd * S.nrDiv, tNr = a.nrr * S.nrRoy;
  let reb = 0;
  if (P.reb === 'new') { if (a.TI <= C.rebate.nwLimit) reb = Math.min(C.rebate.nwMax, tN); else if (tN > a.TI - C.rebate.nwLimit) reb = tN - (a.TI - C.rebate.nwLimit); }
  if (P.reb === 'old' && a.TI <= C.rebate.oldLimit) reb = Math.min(C.rebate.oldMax, tN + t111 + t112 + tLand);
  const tax = Math.max(0, tN + t111 + tLand + t112 + t112a + tW + tV + tU + tNd + tNr - reb);
  let r = 0; if (P.fsc != null) r = P.fsc; else for (const [t, rt] of P.sc) if (a.TI > t) r = rt;
  const scU = tU * C.sc.unx, oth = Math.max(0, tax - tU); let sc;
  if (P.capSp) {
    const ds = N > 0 ? Math.min(1, a.div / N) : 0, rebN = Math.min(reb, tN);
    const capped = Math.min(oth, Math.max(0, tN - rebN) * ds + Math.max(0, t111 + tLand + t112 - (reb - rebN)) + t112a + tNd);
    sc = (oth - capped) * r + capped * Math.min(r, C.sc.specialCap);
  } else sc = oth * r;
  return { tN, pi, t111, tLand, tLand12, idxUsed, t112, t112a, tW, tV, tU, tNd, tNr, reb, tax, r, sc: sc + scU, scU, adjUsed, x112a: Math.min(S.ex112a, a.l112a) };
}

function full(P, a, C) {
  const b = base(P, a, C); b.mr = 0;
  if (P.fsc == null && b.r > 0) {
    let T = 0; for (const [t] of P.sc) if (a.TI > t) T = t;
    const ex = a.TI - T, a2 = { ...a, TI: T }; let k = ex;
    for (const f of ['N','nrr','win','vda','s111','land','l112','l112a','nrd']) { const t = Math.min(Math.max(0, a2[f]), k); a2[f] -= t; if (f === 'land' && a2.lidx != null) a2.lidx = Math.max(0, a2.lidx - t); k -= t; }
    a2.div = Math.min(a2.div, a2.N);
    const b2 = base(P, a2, C), cur = b.tax - b.tU + b.sc - b.scU, prev = b2.tax - b2.tU + b2.sc - b2.scU;
    b.mr = Math.min(b.sc - b.scU, Math.max(0, cur - (prev + ex)));
  }
  b.cess = C.cess * (b.tax + b.sc - b.mr); b.total = b.tax + b.sc - b.mr + b.cess; return b;
}

const NUMS = ['bnp','badd','bless','bdep','bloss','tdig','tcash','grc','gcash','hv','ov','bdecl','sal','hp','os','div','nrd','nrr','stn','s111','l112a','l112','lland','lidx','stcl','ltcl','win','vda','unx','agri','ded','dedN','book','mrate','tds','tcs','rel','p1','p2','p3','p4','p5','w2','w3','w4','w5'];
function normalize(v0) {
  const v = { ent:'ind', reg:'new', res:'r', age:'b', aopCo:false, landPre:false, bm:'none', assume:true, sad:'', ...v0 };
  for (const k of NUMS) { const x = parseFloat(v[k]); v[k] = isFinite(x) ? x : 0; }
  const ih = ['ind','huf','aop'].includes(v.ent);
  if (!REG[v.ent].some(r => r[0] === v.reg)) v.reg = REG[v.ent][0][0];
  if (!ih) v.res = v.ent === 'fco' ? 'nr' : 'r';
  if (v.ent !== 'ind') { v.sal = 0; v.age = 'b'; }
  const nr = (ih && v.res === 'nr') || v.ent === 'fco';
  if (nr) v.div = 0; else { v.nrd = 0; v.nrr = 0; }
  if (!ih) { v.agri = 0; v.dedN = 0; }
  if (!((v.ent === 'ind' || v.ent === 'huf') && v.res === 'r')) v.landPre = false;
  if (!v.landPre) v.lidx = 0;
  if (!v.w5) v.p5 = 0;
  return v;
}

function core(v, C) {
  const P = prof(v, C), o = { P, v };
  o.bus = busCalc(v, C); v.bus = o.bus.inc; v.pres = o.bus.single;
  v.dedU = P.capSp ? (v.reg === 'new' ? v.dedN : v.ded) : v.ded;
  o.stdUsed = P.std ? Math.min(P.std, v.sal) : 0;
  Object.assign(o, heads(v, P, C));
  const a = { N:o.N, s111:o.h.s111, land:o.h.land, lidx:o.h.lidx, l112:o.h.l112, l112a:o.h.l112a, win:v.win, vda:v.vda, unx:v.unx, nrd:P.nrOK ? v.nrd : 0, nrr:P.nrOK ? v.nrr : 0, div:o.h.div, agri:P.pi ? v.agri : 0, TI:o.TI };
  o.b = full(P, a, C); o.alt = null;
  if (P.alt && v.book > 0 && v.book > P.alt.thr) {
    const rate = v.mrate > 0 ? v.mrate / 100 : P.alt.rate, t = v.book * rate;
    let r = 0; if (P.fsc != null) r = P.fsc; else for (const [th, rt] of P.sc) if (v.book > th) r = rt;
    const sc = t * r, ce = C.cess * (t + sc); o.alt = { k:P.alt.k, rate, base:v.book, tax:t, sc, cess:ce, total:t + sc + ce };
  }
  o.useAlt = !!(o.alt && o.alt.total > o.b.total);
  o.gross = r10(o.useAlt ? o.alt.total : o.b.total);
  o.net = Math.max(0, r10(o.gross - v.rel - v.tds - v.tcs));
  return o;
}

function schedule(C) {
  const y = C.year, D = (yy, m, d) => new Date(yy, m - 1, d), MO = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], lab = d => String(d.getDate()).padStart(2, '0') + ' ' + MO[d.getMonth()] + ' ' + d.getFullYear();
  const ds = [D(y,6,15), D(y,9,15), D(y,12,15), D(y + 1,3,15)];
  return ds.map((d, i) => ({ l: lab(d), d, p: C.adv.pct[i], tol: C.adv.tol[i], m: C.adv.months[i], w: 'p' + (i + 1), i }));
}
function windows(C) { const y = C.year; return [`16 Jun – 15 Sep ${y}`, `16 Sep – 15 Dec ${y}`, `16 Dec ${y} – 15 Mar ${y + 1}`, `16 – 31 Mar ${y + 1}`]; }
function payWindows(C) { const y = C.year; return [`Up to 15 Jun ${y}`, `16 Jun – 15 Sep ${y}`, `16 Sep – 15 Dec ${y}`, `16 Dec ${y} – 15 Mar ${y + 1}`, `16 – 31 Mar ${y + 1}`]; }

function calc(v0, over, today) {
  const C = (over && over.__cfg) ? over : config(over); C.__cfg = true;
  const vin = normalize(v0), o = core({ ...vin }, C), v = o.v, P = o.P;
  o.C = C;
  o.seniorEx = v.ent === 'ind' && v.res === 'r' && v.age !== 'b' && v.bus <= 0;
  o.liable = o.net >= C.adv.threshold && !o.seniorEx;
  if (P.capSp) o.cmp = { new: core({ ...vin, reg:'new' }, C), old: core({ ...vin, reg:'old' }, C) };
  const cgTot = v.stn + v.s111 + v.lland + v.l112 + v.l112a + (P.nrOK ? v.nrd : v.div);
  const W = [v.w2, v.w3, v.w4, v.w5], wSum = W.reduce((x, y) => x + y, 0);
  o.wWarn = wSum > cgTot + .5 ? 'Timing amounts (' + inr(wSum) + ') exceed total capital gains and dividend (' + inr(cgTot) + ').' : '';
  const after = [W[0] + W[1] + W[2] + W[3], W[1] + W[2] + W[3], W[2] + W[3], W[3]];
  const without = amt => { if (!amt || !cgTot) return o.net; const f = Math.max(0, 1 - amt / cgTot), v2 = { ...vin }; for (const k of ['stn','s111','lland','lidx','l112','l112a','div','nrd']) v2[k] = vin[k] * f; return core(v2, C).net; };
  const attr = after.map(x => Math.max(0, o.net - without(x)));
  const t = today || (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); })();
  const SCH = schedule(C);
  let rows = v.pres ? [{ ...SCH[3], p:1, tol:1, m:C.adv.months[3] }] : SCH;
  if (W[3] > 0) rows = rows.concat([{ l: '31 Mar ' + (C.year + 1), d: new Date(C.year + 1, 2, 31), p:1, tol:0, m:0, w:'p5', i:4 }]);
  let cumAct = 0, cumEff = 0;
  const paidIn = w => v.pres ? (w === 'p4' ? v.p1 + v.p2 + v.p3 + v.p4 : (w === 'p5' ? v.p5 : 0)) : v[w];
  o.rows = rows.map(s => {
    const baseAmt = s.i < 4 ? o.net - attr[s.i] : o.net, due = Math.round(baseAmt * s.p), act = paidIn(s.w), before = cumAct; cumAct += act;
    const past = s.d < t; let eff = cumEff + act; if (v.assume && !past && eff < due) eff = due; cumEff = eff;
    const payNow = Math.max(0, due - before), short = Math.max(0, due - eff);
    const intr = (o.liable && s.m > 0 && eff < baseAmt * s.tol) ? f100(short) * C.adv.interest * s.m : 0;
    return { l:s.l, d:s.d, p:s.p, due, excl: s.i < 4 ? attr[s.i] : 0, act, cumAct, eff, payNow, short, intr, m:s.m, past };
  });
  o.i425 = o.rows.reduce((x, r) => x + r.intr, 0);
  o.paidEff = cumEff; o.paidAct = cumAct;
  const sd = v.sad ? new Date(v.sad + 'T00:00') : new Date(C.year + 1, 6, 31); let mo = 0;
  const st = new Date(C.year + 1, 3, 1);
  if (sd >= st) mo = (sd.getFullYear() - st.getFullYear()) * 12 + (sd.getMonth() - 3) + 1;
  o.mo424 = mo; o.i424 = (o.liable && o.net > 0 && o.paidEff < .9 * o.net) ? f100(o.net - o.paidEff) * C.adv.interest * mo : 0;
  o.next = o.liable ? o.rows.find(r => !r.past) || null : null;
  return o;
}

G.Engine = { DEFAULTS, config, merge, clone, calc, normalize, prof, ENT, REG, NUMS, schedule, windows, payWindows, inr, r10 };
})(typeof window !== 'undefined' ? window : globalThis);
