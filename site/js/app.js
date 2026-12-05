/* Advance Tax Studio — UI */
(function () {
'use strict';
const E = Engine, inr = E.inr;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = E.clone;
const pc = x => (Math.round(x * 10000) / 100) + '%';
const fmtDT = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }); };
const short = x => { const a = Math.abs(x); return a >= 1e7 ? (x / 1e7).toFixed(2) + ' Cr' : a >= 1e5 ? (x / 1e5).toFixed(2) + ' L' : ''; };
const getP = (o, p) => p.split('.').reduce((x, k) => x == null ? x : x[k], o);
const setP = (o, p, v) => { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach((k, i) => { if (x[k] == null || typeof x[k] !== 'object') x[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[k]; }); x[ks[ks.length - 1]] = v; };
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const ih = v => ['ind','huf','aop'].includes(v.ent);
const ICON = {
  save:'<svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg>',
  pdf:'<svg viewBox="0 0 24 24"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>',
  wa:'<svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1.2-1.2 2 1-.4 1.6c-3.6.4-8-4-7.6-7.6L10.3 7l1 2z"/></svg>',
  plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  car:'<svg class="car" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  dl:'<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  up:'<svg viewBox="0 0 24 24"><path d="M12 20V9M7 13l5-5 5 5M5 4h14"/></svg>',
  folder:'<svg viewBox="0 0 24 24"><path d="M3 6h6l2 2h10v11H3z"/></svg>'
};

/* ---------------- settings ---------------- */
const DEF = {
  firm: { name:'S V T V P & Associates LLP', sub:'Chartered Accountants', frn:'FRN: 019007S/S000033', tag:'Peer Review Certified', addr:'New No 9, Plot No 993, 1st Floor, 74th Street, 12th Sector, K K Nagar, Chennai – 600078', phone:'', email:'', web:'', logo:'', showLogo:true },
  preparer: { name:'', designation:'', showOnPdf:false },
  theme: { preset:'navy', pri:'#0d1b2a', acc:'#c9a84c', paper:'#faf7f0', mode:'auto', density:'comfortable', scale:100 },
  pdf: { title:'Computation of Advance Tax', paper:'a4', header:'band',
    sections: { summary:true, client:true, income:true, tax:true, comparison:true, schedule:true, interest:true, setoff:true, pay:true, notes:true, signature:false },
    howToPay:'Pay online through e-Pay Tax on the Income Tax e-filing portal (incometax.gov.in) or through your bank\'s net banking.\nChoose the year applicable to FY {fy} and Type of Payment "Advance Tax (100)". Keep the challan (CRN / CIN) and share a copy with us.',
    disclaimer:'This computation is prepared on the basis of income estimates furnished by you. Advance tax should be revised if actual income differs materially from these estimates.',
    footer:'Advance tax computation', fileName:'Advance Tax {client} TY {year}', signText:'For {firm}' },
  compute: { ent:'ind', reg:'new', res:'r', assume:true, sad:'', compare:true, panels:{ business:true, income:true, cg:true, special:true, ded:true, pay:true, timing:true }, open:'first' },
  rates: null,
  msg: { wa:'*Advance Tax – Tax Year {year}*\n{client}{pan}\n\nEstimated total income: {ti}\nTax liability: {gross}\nLess TDS / TCS / relief: {credits}\n*Net advance tax: {net}*\n\n{schedule}\n\n{next}\n– {firm}' }
};
const PRESETS = [
  { id:'navy', n:'Navy & gold (firm)', pri:'#0d1b2a', acc:'#c9a84c', paper:'#faf7f0' },
  { id:'emerald', n:'Bottle green & brass', pri:'#0f2e26', acc:'#c8a45a', paper:'#f6f4ee' },
  { id:'oxblood', n:'Oxblood & sand', pri:'#3a1219', acc:'#d4a373', paper:'#fbf6f1' },
  { id:'slate', n:'Slate & teal', pri:'#1f2937', acc:'#3fa7a0', paper:'#f5f7f8' },
  { id:'ink', n:'Ink & bronze', pri:'#141414', acc:'#b08d57', paper:'#ffffff' }
];
let SET = null, CFG = null;
function loadSettings() { SET = E.merge(clone(DEF), Store.data.settings || {}); CFG = E.config(SET.rates || {}); }
const persist = debounce(async () => { try { await Store.save(); } catch (e) { toast(e.message || 'Could not save', 6000); } }, 600);
const logSettings = {};
function settingsChanged(section) {
  Store.data.settings = SET; CFG = E.config(SET.rates || {}); persist();
  clearTimeout(logSettings[section]); logSettings[section] = setTimeout(() => log('Settings changed', '', section), 2500);
}

/* ---------------- theme ---------------- */
function applyTheme() {
  const T = SET.theme, r = document.documentElement;
  r.style.setProperty('--pri', T.pri); r.style.setProperty('--acc', T.acc); r.style.setProperty('--paper', T.paper);
  r.style.setProperty('--fs', (16 * (T.scale || 100) / 100) + 'px');
  const dark = T.mode === 'dark' || (T.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  r.dataset.mode = dark ? 'dark' : 'light';
  document.body.classList.toggle('compact', T.density === 'compact');
  const m = $('#mono'); const F = SET.firm;
  if (F.logo && F.showLogo) m.innerHTML = `<img alt="" src="${esc(F.logo)}">`; else m.textContent = (F.name || 'SV').replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'SV';
  $('#brandName').textContent = F.name || 'Advance Tax Studio';
  $('#yearTxt').textContent = 'Tax Year ' + CFG.year + '-' + String(CFG.year + 1).slice(2);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => SET && applyTheme());

/* ---------------- toasts, modals, log ---------------- */
function toast(msg, ms, action) {
  const t = document.createElement('div'); t.className = 'toast'; const s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.fn(); t.remove(); }; t.appendChild(b); }
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms || 3800);
}
function modal(title, html, buttons) {
  return new Promise(res => {
    const L = $('#layer'); L.innerHTML = `<div class="scrim"></div><div class="modal" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><div>${html}</div><div class="acts">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
    const close = v => { L.innerHTML = ''; res(v); };
    L.querySelector('.scrim').onclick = () => close(null);
    L.querySelectorAll('.modal [data-i]').forEach(b => b.onclick = () => { const bt = buttons[+b.dataset.i]; close(bt.value === undefined ? true : (typeof bt.value === 'function' ? bt.value(L) : bt.value)); });
    const f = L.querySelector('.modal input,.modal select,.modal textarea') || L.querySelector('.modal .btn:last-child'); f && f.focus();
    L.querySelector('.modal').addEventListener('keydown', e => { if (e.key === 'Escape') close(null); if (e.key === 'Enter' && e.target.tagName === 'INPUT') L.querySelector('.modal .btn:last-child').click(); });
  });
}
const confirmBox = (title, text, ok, danger) => modal(title, `<p class="muted" style="margin:0">${esc(text)}</p>`, [{ label:'Cancel', value:false, cls:'ghost' }, { label:ok || 'OK', value:true, cls: danger ? 'pri danger' : 'pri' }]);
function log(action, client, detail, net) { return Store.log({ user: SET.preparer.name || '', action, client: client || '', detail: detail || '', net: net == null ? '' : net }); }

/* ---------------- amount inputs ---------------- */
function parseAmt(s) {
  if (typeof s === 'number') return s; s = String(s || '').trim().toLowerCase().replace(/[₹,\s]/g, '');
  if (!s) return 0; const m = s.match(/^(-?[\d.]+)(cr|crore|crores|l|lakh|lakhs|lac|k)?$/); if (!m) return parseFloat(s) || 0;
  const n = parseFloat(m[1]) || 0, u = m[2] || ''; return u.startsWith('c') ? n * 1e7 : (u.startsWith('l') ? n * 1e5 : u === 'k' ? n * 1e3 : n);
}
const fmtAmt = n => n ? Math.round(n * 100) / 100 === Math.round(n) ? Math.round(n).toLocaleString('en-IN') : n.toLocaleString('en-IN') : '';

/* ---------------- computation state ---------------- */
function defaults() { const c = SET.compute; return { ent:c.ent, reg:c.reg, res:c.res, age:'b', bm:'none', assume:c.assume, sad:c.sad || ((CFG.year + 1) + '-07-31'), landPre:false, aopCo:false, cName:'', cPan:'' }; }
let ST = { inputs:null, clientId:null, versionId:null, label:'', dirty:false }, R = null, tab = 'income', setTab = 'firm';
const saveDraft = debounce(() => { Store.data.draft = { ...ST }; persist(); }, 900);

/* ---------------- field schema ---------------- */
const isNR = v => (ih(v) && v.res === 'nr') || v.ent === 'fco';
const isIdx = v => (v.ent === 'ind' || v.ent === 'huf') && v.res === 'r';
const F = {
  cName:{ l:'Client name', t:'text' }, cPan:{ l:'PAN', t:'text', up:1, max:10 },
  ent:{ l:'Nature of entity', t:'sel', o:() => Object.entries(E.ENT) }, reg:{ l:'Tax regime / rate', t:'sel', o:v => E.REG[v.ent] },
  res:{ l:'Residential status', t:'sel', o:[['r','Resident'],['nr','Non-resident / RNOR']], sh:ih },
  age:{ l:'Age during the tax year', t:'sel', o:[['b','Below 60'],['60','60 to 79 (senior citizen)'],['80','80 and above (super senior)']], sh:v => v.ent === 'ind' },
  aopCo:{ l:'All members are companies — surcharge capped at 15%', t:'chk', full:1, sh:v => v.ent === 'aop' },
  bm:{ l:'Method of computing business income', t:'sel', full:1, o:[['none','No business or professional income'],['reg','Regular books — net profit with adjustments'],['ad','Presumptive business — s. 58 Sl. 1 (old 44AD)'],['ada','Presumptive profession — s. 58 Sl. 3 (old 44ADA)'],['ae','Goods carriages — s. 58 Sl. 2 (old 44AE)']] },
  bnp:{ l:'Estimated net profit as per P&L', t:'amt', neg:1, sh:v => v.bm === 'reg' }, badd:{ l:'Add: disallowances / inadmissible expenses', t:'amt', sh:v => v.bm === 'reg' },
  bless:{ l:'Less: exempt income, allowable items not in P&L', t:'amt', sh:v => v.bm === 'reg' }, bdep:{ l:'Less: depreciation difference (tax over book)', t:'amt', neg:1, sh:v => v.bm === 'reg' },
  bloss:{ l:'Less: brought-forward business loss / unabsorbed depreciation', t:'amt', sh:v => v.bm === 'reg' },
  tdig:{ l:'Turnover through banking / digital modes', t:'amt', sh:v => v.bm === 'ad' }, tcash:{ l:'Turnover in cash / other modes', t:'amt', sh:v => v.bm === 'ad' },
  grc:{ l:'Gross receipts of the profession', t:'amt', sh:v => v.bm === 'ada' }, gcash:{ l:'Of which received in cash', t:'amt', sh:v => v.bm === 'ada' },
  hv:{ l:'Heavy goods vehicles — tonne-months', t:'amt', sh:v => v.bm === 'ae' }, ov:{ l:'Other goods vehicles — vehicle-months', t:'amt', sh:v => v.bm === 'ae' },
  bdecl:{ l:'Higher income to be declared (optional)', t:'amt', full:1, sh:v => ['ad','ada','ae'].includes(v.bm) },
  sal:{ l:'Gross salary', t:'amt', sh:v => v.ent === 'ind', hint:v => '(standard deduction ' + inr(v.reg === 'new' ? CFG.std.nw : CFG.std.old) + ' applied)' },
  hp:{ l:'House property (net; loss as negative)', t:'amt', neg:1 }, os:{ l:'Other sources (interest etc.)', t:'amt' },
  div:{ l:'Dividend income', t:'amt', sh:v => !isNR(v) }, nrd:{ l:'Dividend — non-resident (s. 207)', t:'amt', sh:isNR }, nrr:{ l:'Royalty / FTS — non-resident (s. 207)', t:'amt', sh:isNR },
  stn:{ l:'STCG at normal rates', t:'amt' }, s111:{ l:'STCG on listed equity, STT paid (s. 196)', t:'amt' },
  l112a:{ l:'LTCG on listed equity, STT paid (s. 198)', t:'amt' }, l112:{ l:'Other LTCG, excluding land / building', t:'amt' },
  lland:{ l:'LTCG on land / building (s. 197)', t:'amt' },
  landPre:{ l:'Land / building acquired before 23 Jul 2024 — tax limited to indexed computation', t:'chk', full:1, sh:isIdx },
  lidx:{ l:'Indexed long-term gain on that land / building', t:'amt', sh:v => isIdx(v) && v.landPre },
  stcl:{ l:'Short-term capital loss (this year + b/f)', t:'amt' }, ltcl:{ l:'Long-term capital loss (this year + b/f)', t:'amt' },
  win:{ l:'Lottery / online games / winnings', t:'amt' }, vda:{ l:'Income from transfer of virtual digital assets', t:'amt' },
  unx:{ l:'Unexplained income (ss. 102–106)', t:'amt' }, agri:{ l:'Net agricultural income (for rate only)', t:'amt', sh:ih },
  ded:{ l:v => ih(v) ? 'Deductions — old regime' : 'Deductions allowed under the opted rate', t:'amt' }, dedN:{ l:'Deductions — new regime (e.g. employer NPS)', t:'amt', sh:ih },
  book:{ l:v => (E.prof(E.normalize(v), CFG).alt || {}).k === 'MAT' ? 'Book profit for MAT (s. 206)' : 'Adjusted total income for AMT (s. 206)', t:'amt', sh:v => !!E.prof(E.normalize(v), CFG).alt },
  mrate:{ l:v => ((E.prof(E.normalize(v), CFG).alt || {}).k || 'MAT') + ' rate % (blank = default)', t:'amt', sh:v => !!E.prof(E.normalize(v), CFG).alt },
  tds:{ l:'TDS expected for the year', t:'amt' }, tcs:{ l:'TCS expected for the year', t:'amt' }, rel:{ l:'Relief / foreign tax credit', t:'amt', full:1 },
  p1:{ l:() => 'Paid ' + E.payWindows(CFG)[0].replace(/^Up/, 'up'), t:'amt' }, p2:{ l:() => 'Paid ' + E.payWindows(CFG)[1], t:'amt' },
  p3:{ l:() => 'Paid ' + E.payWindows(CFG)[2], t:'amt' }, p4:{ l:() => 'Paid ' + E.payWindows(CFG)[3], t:'amt' },
  p5:{ l:() => 'Paid ' + E.payWindows(CFG)[4], t:'amt', sh:v => parseAmt(v.w5) > 0 },
  assume:{ l:'Assume instalments not yet due will be paid in full on time', t:'chk', full:1 },
  sad:{ l:'Expected self-assessment payment date', t:'date' },
  w2:{ l:() => 'Arising ' + E.windows(CFG)[0], t:'amt' }, w3:{ l:() => 'Arising ' + E.windows(CFG)[1], t:'amt' }, w4:{ l:() => 'Arising ' + E.windows(CFG)[2], t:'amt' }, w5:{ l:() => 'Arising ' + E.windows(CFG)[3], t:'amt' }
};
const PANELS = [
  { id:'assessee', t:'Assessee', f:['cName','cPan','ent','reg','res','age','aopCo'], fixed:1 },
  { id:'business', t:'Business or profession', f:['bm','bnp','badd','bless','bdep','bloss','tdig','tcash','grc','gcash','hv','ov','bdecl'], x:'bus' },
  { id:'income', t:'Salary, house property & other sources', f:['sal','hp','os','div','nrd','nrr'] },
  { id:'cg', t:'Capital gains & losses', f:['stn','s111','l112a','l112','lland','landPre','lidx','stcl','ltcl'] },
  { id:'special', t:'Special-rate & agricultural income', f:['win','vda','unx','agri'] },
  { id:'ded', t:'Deductions, MAT & AMT', f:['ded','dedN','book','mrate'] },
  { id:'pay', t:'TDS, TCS & advance tax paid', f:['tds','tcs','rel','p1','p2','p3','p4','p5','assume','sad'] },
  { id:'timing', t:'Timing of capital gains & dividend', f:['w2','w3','w4','w5'], intro:'Tax on capital gains or dividend arising after an instalment date can be paid in later instalments without s. 425 interest. Enter how much arises in each period; the rest is treated as arising by 15 June.', x:'wwarn' }
];
const PANEL_NAMES = Object.fromEntries(PANELS.map(p => [p.id, p.t]));
const lab = (k, v) => { const l = F[k].l; return typeof l === 'function' ? l(v) : l; };
const opts = (k, v) => { const o = F[k].o; return typeof o === 'function' ? o(v) : o; };

function fieldHTML(k, v) {
  const f = F[k], val = v[k], sh = !f.sh || f.sh(v), hint = f.hint ? `<small> ${esc(f.hint(v))}</small>` : '';
  const wrap = (inner, full) => `<div class="fld${full || f.full ? ' full' : ''}${sh ? '' : ' hide'}" data-f="${k}">${inner}</div>`;
  if (f.t === 'chk') return wrap(`<label class="tog"><input type="checkbox" data-k="${k}" ${val ? 'checked' : ''}><span>${esc(lab(k, v))}</span></label>`);
  const L = `<label for="f_${k}">${esc(lab(k, v))}${hint}</label>`;
  if (f.t === 'sel') return wrap(L + `<select class="in" id="f_${k}" data-k="${k}">${opts(k, v).map(([a, b]) => `<option value="${esc(a)}"${a === val ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`);
  if (f.t === 'date') return wrap(L + `<input class="in" type="date" id="f_${k}" data-k="${k}" value="${esc(val || '')}">`);
  if (f.t === 'text') return wrap(L + `<input class="in" id="f_${k}" data-k="${k}" value="${esc(val || '')}" autocomplete="off"${f.max ? ` maxlength="${f.max}"` : ''}${f.up ? ' style="text-transform:uppercase"' : ''}>`);
  const n = parseAmt(val);
  return wrap(L + `<div class="amtw"><input class="in amt" id="f_${k}" data-k="${k}" data-amt="1" inputmode="decimal" value="${esc(fmtAmt(n))}" placeholder="0" autocomplete="off"><span class="hint">${esc(short(n))}</span></div>`);
}
function panelValue(p, o) {
  if (!o) return ''; const v = o.v;
  switch (p.id) {
    case 'assessee': return (E.ENT[v.ent] || '') + (ih(v) ? ' · ' + (v.reg === 'new' ? 'new regime' : 'old regime') : '');
    case 'business': return v.bm === 'none' ? 'None' : inr(o.bus.inc);
    case 'income': return inr((v.ent === 'ind' ? v.sal - o.stdUsed : 0) + v.hp + v.os + v.div + v.nrd + v.nrr);
    case 'cg': return inr(v.stn + v.s111 + v.l112a + v.l112 + v.lland - v.stcl - v.ltcl);
    case 'special': return inr(v.win + v.vda + v.unx);
    case 'ded': return inr(o.dedUse);
    case 'pay': return 'TDS/TCS ' + inr(v.tds + v.tcs) + ' · paid ' + inr(o.paidAct);
    case 'timing': return inr(v.w2 + v.w3 + v.w4 + v.w5);
  } return '';
}

/* ---------------- views ---------------- */
function route() { const h = (location.hash || '#compute').slice(1); const v = ['compute','bulk','clients','log','settings'].includes(h) ? h : 'compute';
  $$('.nav a').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  ({ compute:viewCompute, bulk:viewBulk, clients:viewClients, log:viewLog, settings:viewSettings })[v](); window.scrollTo(0, 0); }

/* ---- computation ---- */
function recalc() { R = E.calc(ST.inputs, CFG); return R; }
function viewCompute() {
  const v = ST.inputs; recalc();
  const client = ST.clientId && Store.data.clients.find(c => c.id === ST.clientId);
  const ver = client && client.versions.find(x => x.id === ST.versionId);
  const vis = PANELS.filter(p => p.fixed || SET.compute.panels[p.id] !== false);
  $('#view').innerHTML = `
  <div class="topbar"><div><h1>Advance tax computation</h1><div class="sub" id="ctxLine">${client ? esc(client.name) + (ver ? ' · ' + esc(ver.label) : ' · unsaved') : 'New computation'} · Tax Year ${CFG.year}-${String(CFG.year + 1).slice(2)} <span id="dirty" class="${ST.dirty ? 'dirty' : ''}"></span></div></div>
   <div class="acts"><button class="btn ghost" id="bNew">${ICON.plus}New</button><button class="btn" id="bSaveNew">Save as new version</button><button class="btn pri" id="bSave" title="Ctrl+S">${ICON.save}Save</button></div></div>
  <div class="cgrid">
   <section>
    <div class="card" id="panels">${vis.map((p, i) => `<details class="panel" data-p="${p.id}" ${SET.compute.open === 'all' || i === 0 || (SET.compute.open === 'first' && i < 2) ? 'open' : ''}><summary><span class="ix">${i + 1}</span><h3>${esc(p.t)}</h3><span class="val" data-pv="${p.id}">${esc(panelValue(p, R))}</span>${ICON.car}</summary>
      <div class="pbody">${p.intro ? `<p class="small muted full" style="grid-column:1/-1;margin:0">${esc(p.intro)}</p>` : ''}${p.f.map(k => fieldHTML(k, v)).join('')}${p.x === 'bus' ? '<p class="warn" id="busWarn"></p><div class="calcline" id="busLine"><span>Business income taken</span><span class="num" id="busOut"></span></div>' : ''}${p.x === 'wwarn' ? '<p class="warn" id="wWarn"></p>' : ''}</div></details>`).join('')}</div>
    <div class="card" style="margin-top:22px"><div class="tabs" role="tablist">${[['income','Total income'],['tax','Tax'],['sched','Instalments'],['notes','Notes']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div><div id="tabBody"></div></div>
   </section>
   <aside class="sumcol" id="sum"></aside>
  </div>`;
  bindCompute(); refresh();
}
function refreshVis() {
  const v = ST.inputs;
  for (const el of $$('[data-f]')) { const k = el.dataset.f, f = F[k]; el.classList.toggle('hide', !!f.sh && !f.sh(v));
    const l = el.querySelector('label[for]'); if (l && typeof f.l === 'function') l.firstChild.textContent = lab(k, v);
    if (f.t === 'chk' && typeof f.l === 'function') el.querySelector('span').textContent = lab(k, v); }
  const reg = $('#f_reg'); if (reg) { const o = E.REG[v.ent]; if (!o.some(x => x[0] === v.reg)) v.reg = o[0][0]; reg.innerHTML = o.map(([a, b]) => `<option value="${a}"${a === v.reg ? ' selected' : ''}>${esc(b)}</option>`).join(''); }
  const sl = $('[data-f="sal"] small'); if (sl) sl.textContent = ' ' + F.sal.hint(v);
}
function bindCompute() {
  const V = $('#view');
  V.addEventListener('input', onField); V.addEventListener('change', onField);
  V.addEventListener('focusin', e => { const t = e.target; if (t.dataset.amt) { const n = parseAmt(t.value); t.value = n ? String(n) : ''; t.select(); } });
  V.addEventListener('focusout', e => { const t = e.target; if (t.dataset.amt) { const n = parseAmt(t.value); t.value = fmtAmt(n); } });
  $('#bSave').onclick = () => saveComp(false); $('#bSaveNew').onclick = () => saveComp(true); $('#bNew').onclick = newComp;
  $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); renderTab(); });
}
function onField(e) {
  const t = e.target, k = t.dataset.k; if (!k) return;
  if (e.type === 'change' && t.tagName === 'INPUT' && t.type !== 'checkbox') return; // already handled on input; re-rendering on blur would swallow the next click
  const v = ST.inputs; const f = F[k];
  if (f.t === 'chk') v[k] = t.checked; else if (f.t === 'amt') { let n = parseAmt(t.value); if (!f.neg && n < 0) n = Math.abs(n); v[k] = n; const h = t.parentNode.querySelector('.hint'); if (h) h.textContent = short(n); }
  else if (k === 'cPan') v[k] = t.value.toUpperCase(); else v[k] = t.value;
  if (['ent','reg','res','bm','landPre','w5','age'].includes(k)) refreshVis();
  ST.dirty = true; const d = $('#dirty'); if (d) d.className = 'dirty';
  refresh(); saveDraft();
}
function refresh() {
  recalc(); const o = R, v = o.v;
  for (const p of PANELS) { const el = $(`[data-pv="${p.id}"]`); if (el) el.textContent = panelValue(p, o); }
  const bw = $('#busWarn'); if (bw) { bw.textContent = o.bus.warn.join(' '); $('#busLine').classList.toggle('hide', v.bm === 'none'); $('#busOut').textContent = inr(o.bus.inc); }
  const ww = $('#wWarn'); if (ww) ww.textContent = o.wWarn;
  renderSummary(); renderTab();
}
function nextPayable(o) { return o.next ? Math.max(0, o.next.due - o.rows.filter(r => r.d <= o.next.d).reduce((x, r) => x + r.act, 0)) : 0; }
function renderSummary() {
  const o = R, v = o.v, showCmp = SET.compute.compare && o.cmp;
  const flag = o.seniorEx ? 'Resident senior citizen without business income — advance tax not required.' : o.net < CFG.adv.threshold ? 'Net liability below ' + inr(CFG.adv.threshold) + ' — advance tax not required.' : 'Gross tax ' + inr(o.gross) + ' · TDS / TCS / relief ' + inr(v.tds + v.tcs + v.rel) + (o.useAlt ? ' · ' + o.alt.k + ' applies' : '');
  let nx = '';
  if (o.next) { const p = nextPayable(o); nx = `<div class="next"><div class="lab">Next instalment · ${esc(o.next.l)}</div><b>${p ? 'Pay ' + esc(inr(p)) : 'Covered — nothing further due'}</b><div class="lab">Cumulative ${esc(pc(o.next.due / (o.net || 1)))} of the year = ${esc(inr(o.next.due))}</div></div>`; }
  else if (o.liable) nx = `<div class="next"><div class="lab">All instalment dates have passed</div><b>Balance ${esc(inr(Math.max(0, o.net - o.paidAct)))} as self-assessment tax</b></div>`;
  let cmp = '';
  if (showCmp) { const n = o.cmp.new, d = o.cmp.old, diff = d.gross - n.gross, best = diff > 0 ? 'new' : diff < 0 ? 'old' : '';
    cmp = `<div class="card pad"><h3 style="font-size:20px;margin-bottom:10px">New vs old regime</h3><table class="cmp"><tr><th></th><th>New</th><th>Old</th></tr>${[['Total income', n.TI, d.TI], ['Tax liability', n.gross, d.gross], ['Net after TDS / TCS', n.net, d.net]].map((r, i) => `<tr class="${i === 1 ? 'win' : ''}"><td>${r[0]}</td><td class="num">${esc(inr(r[1]))}</td><td class="num">${esc(inr(r[2]))}</td></tr>`).join('')}</table>
    <div class="verdict">${best ? `<b>${best === 'new' ? 'New' : 'Old'} regime saves ${esc(inr(Math.abs(diff)))}</b>${v.reg === best ? ' — selected.' : ` — you have selected the ${v.reg === 'new' ? 'new' : 'old'} regime. <button class="btn sm" id="bSwitch" style="margin-left:6px">Switch</button>`}` : 'Both regimes give the same tax.'}${v.bm !== 'none' && best === 'old' ? '<div class="small muted" style="margin-top:6px">With business income, returning to the new regime after opting out is restricted.</div>' : ''}</div></div>`; }
  $('#sum').innerHTML = `
   <div class="sheet"><div class="lab">Net tax payable as advance tax</div><div class="big">${esc(inr(o.net))}</div><p class="flag">${esc(flag)}</p>${nx}
    ${o.liable ? `<div class="ladder">${o.rows.map(r => `<div class="rung"><span>${esc(r.l.replace(/ 20(\d\d)$/, " '$1"))}</span><div class="bar"><i style="width:${o.net ? Math.min(100, r.due / o.net * 100) : 0}%"></i><s style="width:${o.net ? Math.min(100, r.cumAct / o.net * 100) : 0}%"></s></div><span class="num">${esc(inr(r.due))}</span></div>`).join('')}</div><div class="legend"><span>Cumulative due</span><span class="pd">Paid so far</span></div>` : ''}</div>
   ${cmp}
   <div class="card pad"><h3 style="font-size:20px;margin-bottom:4px">Interest exposure</h3><p class="small muted" style="margin:0 0 12px">${pc(CFG.adv.interest)} per month or part, on amounts rounded down to ₹100.</p>
    <div class="kv">${[['Section 425 — deferment', o.i425], ['Section 424 — default (' + o.mo424 + ' mo)', o.i424], ['Total estimated interest', o.i425 + o.i424]].map(([l, x]) => `<span>${esc(l)}</span><span class="num ${x ? 'bad' : ''}">${esc(inr(x))}</span>`).join('')}</div>
    <div class="acts" style="margin-top:16px"><button class="btn gold" id="bPdf" style="flex:1" title="Ctrl+P">${ICON.pdf}Client PDF</button><button class="btn" id="bWa" style="flex:1">${ICON.wa}WhatsApp text</button></div></div>`;
  $('#bPdf').onclick = () => makePdf(R, { clientId: ST.clientId, label: ST.label });
  $('#bWa').onclick = copyWA;
  const sw = $('#bSwitch'); if (sw) sw.onclick = () => { ST.inputs.reg = ST.inputs.reg === 'new' ? 'old' : 'new'; $('#f_reg').value = ST.inputs.reg; refreshVis(); ST.dirty = true; refresh(); saveDraft(); };
}

/* computation tables */
function incRows(o) {
  const v = o.v, P = o.P, C = o.C, R0 = []; const add = (l, x, n, c) => { if (x) R0.push([l, x, n || '', c || '']); };
  if (v.ent === 'ind') { add('Gross salary', v.sal); add('Less: Standard deduction', -o.stdUsed); }
  add('Income from house property', v.hp, v.hp < 0 ? (P.nw ? 'Loss cannot be set off against other heads under the new regime' : 'Set-off against other heads limited to ' + inr(C.hpCap)) : '');
  for (const [l, x] of o.bus.lines) R0.push([l, x, '', 'ind']);
  add('Profits and gains of business or profession', o.bus.inc, o.bus.basis, o.bus.lines.length ? 'sub' : '');
  add('Income from other sources', v.os); if (!P.nrOK) add('Dividend income', v.div);
  if (P.nrOK) { add('Dividend — non-resident (s. 207 @ ' + pc(C.special.nrDiv) + ')', v.nrd); add('Royalty / FTS — non-resident (s. 207 @ ' + pc(C.special.nrRoy) + ')', v.nrr); }
  add('Short-term capital gains (normal rates)', v.stn); add('STCG on listed equity — s. 196 (' + pc(C.special.s111) + ')', v.s111);
  add('LTCG on listed equity — s. 198 (' + pc(C.special.l112a) + ')', v.l112a); add('Other LTCG — s. 197 (' + pc(C.special.ltcg) + ')', v.l112);
  add('LTCG on land / building — s. 197', v.lland, P.idxOK && v.landPre ? 'Acquired before 23.07.2024; indexed gain ' + inr(v.lidx) : '');
  add('Less: Short-term capital loss', -v.stcl); add('Less: Long-term capital loss', -v.ltcl);
  add('Winnings / lottery / online games (' + pc(C.special.win) + ')', v.win); add('Virtual digital assets (' + pc(C.special.vda) + ')', v.vda); add('Unexplained income — s. 195', v.unx);
  if (o.cfTot) R0.push(['Add: losses not set off this year (carried forward)', o.cfTot, 'House property ' + inr(o.cf.hp) + ' · business ' + inr(o.cf.bus) + ' · STCL ' + inr(o.cf.stcl) + ' · LTCL ' + inr(o.cf.ltcl), '']);
  R0.push(['Gross total income', o.GTI, '', 'sub']);
  if (o.dedUse) R0.push(['Less: Deductions', -o.dedUse, '', '']);
  R0.push(['Total income (rounded to nearest ₹10)', o.TI, '', 'tot']);
  if (P.pi && v.agri) R0.push(['Net agricultural income (for rate purposes only)', v.agri, o.b.pi ? 'Partial integration applied' : 'Partial integration not attracted', 'ind']);
  return R0;
}
function taxRows(o) {
  const b = o.b, P = o.P, C = o.C, S = C.special, R0 = []; const add = (l, x, n, c) => { if (x || c) R0.push([l, x, n || '', c || '']); };
  add(P.slab ? 'Tax on income at slab rates' : 'Tax at ' + pc(P.flat) + ' on normal income', b.tN, b.pi ? 'After partial integration of agricultural income' : '', 'x');
  add('Tax on STCG on listed equity @ ' + pc(S.s111), b.t111);
  add('Tax on LTCG on land / building', b.tLand, b.idxUsed ? pc(S.landIdx) + ' on indexed gain adopted (lower than ' + pc(S.ltcg) + ')' : '@ ' + pc(S.ltcg));
  add('Tax on other LTCG @ ' + pc(S.ltcg), b.t112); add('Tax on LTCG on listed equity @ ' + pc(S.l112a), b.t112a, b.x112a ? inr(b.x112a) + ' exemption applied' : '');
  add('Tax on winnings @ ' + pc(S.win), b.tW); add('Tax on virtual digital assets @ ' + pc(S.vda), b.tV); add('Tax on unexplained income @ ' + pc(S.unx), b.tU);
  add('Tax on dividend (non-resident) @ ' + pc(S.nrDiv), b.tNd); add('Tax on royalty / FTS (non-resident) @ ' + pc(S.nrRoy), b.tNr);
  if (b.adjUsed) R0.push(['Unused basic exemption adjusted against capital gains', b.adjUsed, 'Amount of gains not taxed', 'ind']);
  add('Less: Rebate (resident individual)', -b.reb, o.TI > C.rebate.nwLimit && b.reb ? 'Marginal relief above ' + inr(C.rebate.nwLimit) : '');
  R0.push(['Tax before surcharge', b.tax, '', 'sub']);
  add('Surcharge @ ' + pc(b.r), b.sc - b.scU, P.capSp && b.r > C.sc.specialCap ? 'Capped at ' + pc(C.sc.specialCap) + ' on dividend and capital gains' : '');
  add('Surcharge @ ' + pc(C.sc.unx) + ' on tax on unexplained income', b.scU);
  add('Less: Marginal relief on surcharge', -b.mr); add('Health & Education Cess @ ' + pc(C.cess), b.cess);
  R0.push(['Tax on total income — regular provisions', b.total, '', 'sub']);
  if (o.alt) R0.push([o.alt.k + ' @ ' + pc(o.alt.rate) + ' on ' + inr(o.alt.base) + ' (incl. surcharge & cess)', o.alt.total, o.useAlt ? o.alt.k + ' is higher — payable' : 'Regular tax is higher', '']);
  R0.push(['Tax liability for the year (rounded)', o.gross, o.useAlt ? (o.alt.k === 'MAT' ? 'MAT is a final tax from Tax Year 2026-27; no credit' : 'AMT applies') : '', 'sub']);
  add('Less: Relief / foreign tax credit', -o.v.rel); add('Less: TDS', -o.v.tds); add('Less: TCS', -o.v.tcs);
  R0.push(['Net tax payable as advance tax', o.net, '', 'tot']); return R0;
}
function noteList(o) {
  const v = o.v, P = o.P, C = o.C, L = [];
  const D = E.config({});
  const changed = JSON.stringify(Object.assign({}, C, { __cfg: undefined, year: 0 })) !== JSON.stringify(Object.assign({}, D, { year: 0 }));
  L.push(changed ? 'Rates: as configured in this computation (one or more values differ from the Finance Act, 2026 defaults).' : 'Rates: Finance Act, 2026 — slab, surcharge and cess rates unchanged for Tax Year 2026-27; MAT reduced to 14% of book profit and made a final tax; tax on unexplained income under s. 195 reduced from 60% to 30%.');
  L.push('Advance tax: ss. 403–408 of the Income-tax Act, 2025; interest for default u/s 424 (old 234B) and for deferment u/s 425 (old 234C), at ' + pc(C.adv.interest) + ' per month or part.');
  if (v.ent === 'dco' && v.reg === 'n25') L.push(pc(C.rate.dco25) + ' rate applies where total turnover or gross receipts of Tax Year 2024-25 do not exceed ₹400 crore.');
  if (v.ent === 'dco' && v.reg === 's201') L.push('Under s. 201, income not derived from or incidental to manufacturing may be taxed at 22% — not modelled here.');
  if (P.reb === 'new') L.push('Rebate under the new regime: full rebate up to total income of ' + inr(C.rebate.nwLimit) + ' (max ' + inr(C.rebate.nwMax) + ') with marginal relief just above; not available against tax on special-rate income.');
  if (P.alt) L.push(P.alt.k + ' at ' + pc(o.alt ? o.alt.rate : P.alt.rate) + ' (s. 206); surcharge on ' + P.alt.k + ' is computed without marginal relief.');
  if (P.capSp) L.push('Surcharge on dividend and capital gains taxed at special rates is capped at ' + pc(C.sc.specialCap) + '.');
  if (SET.pdf.sections.setoff !== false) for (const x of o.L) L.push('Set-off: ' + x + '.');
  if (o.cfTot) L.push('Losses not absorbed this year (' + inr(o.cfTot) + ') are carried forward, subject to the return being filed by the due date.');
  if (v.stcl || v.ltcl) L.push('Capital losses are set off in the order most beneficial to the assessee: long-term loss only against long-term gains; short-term loss against gains at normal rates first. Capital losses are not set off against other heads.');
  if (v.vda) L.push('Virtual digital assets: no deduction other than cost and no set-off of any loss against this income.');
  if (o.b.pi) L.push('Agricultural income is included only to find the rate (partial integration). The rebate test uses total income excluding agricultural income; confirm borderline cases.');
  L.push(o.rows.some(r => r.excl) ? 'Section 425: tax on capital gains / dividend arising after an instalment date is excluded from that instalment, as permitted where it is paid in the remaining instalments.' : 'Section 425 interest assumes all capital gains and dividend arise by 15 June unless timings are entered.');
  L.push('Section 424 interest is an estimate assuming the balance is paid on the self-assessment date entered; it applies only if advance tax paid is below 90% of assessed tax.');
  if (o.seniorEx) L.push('Resident senior citizen with no income from business or profession: not liable to pay advance tax; tax is payable on self-assessment.');
  return L;
}
function trs(rows) { return rows.map(([l, x, n, c]) => `<tr class="${c === 'tot' ? 'tot' : c === 'sub' ? 'sub' : c === 'ind' ? 'ind' : ''}"><td>${esc(l)}${n ? `<span class="n">${esc(n)}</span>` : ''}</td><td class="num">${esc(inr(x))}</td></tr>`).join(''); }
function renderTab() {
  const o = R, el = $('#tabBody'); if (!el) return;
  if (tab === 'income') el.innerHTML = `<div class="scroll"><table class="tbl"><thead><tr><th>Particulars</th><th class="num">Amount</th></tr></thead><tbody>${trs(incRows(o))}</tbody></table></div>`;
  else if (tab === 'tax') el.innerHTML = `<div class="scroll"><table class="tbl"><thead><tr><th>Particulars</th><th class="num">Amount</th></tr></thead><tbody>${trs(taxRows(o))}</tbody></table></div>`;
  else if (tab === 'sched') el.innerHTML = o.liable ? `<p class="small muted" style="margin:14px var(--pad) 4px">${o.v.pres ? 'Presumptive taxation: 100% is due by 15 March in one instalment.' : 'Cumulative ' + CFG.adv.pct.map(pc).join(' / ') + ' of tax, excluding tax on capital gains / dividend not yet arisen.'}</p><div class="scroll"><table class="tbl"><thead><tr><th>Due date</th><th class="num">Later CG tax excluded</th><th class="num">Cumulative due</th><th class="num">Paid in window</th><th class="num">Paid to date</th><th class="num">Payable by due date</th><th class="num">Shortfall</th><th class="num">Interest u/s 425</th></tr></thead><tbody>${o.rows.map(r => `<tr><td>${esc(r.l)}${r.past ? '' : ' <span class="badge">upcoming</span>'}</td><td class="num">${esc(inr(r.excl))}</td><td class="num">${esc(inr(r.due))}</td><td class="num">${esc(inr(r.act))}</td><td class="num">${esc(inr(r.cumAct))}</td><td class="num"><b>${esc(inr(r.payNow))}</b></td><td class="num">${esc(inr(r.short))}</td><td class="num ${r.intr ? 'bad' : ''}">${esc(inr(r.intr))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><h3>No advance tax payable</h3><p>' + (o.seniorEx ? 'Resident senior citizen without business income.' : 'Net liability is below ' + esc(inr(CFG.adv.threshold)) + '.') + '</p></div>';
  else el.innerHTML = `<ul class="notes">${noteList(o).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}

/* save / new / open */
function summaryOf(o) { return { net:o.net, gross:o.gross, TI:o.TI, ent:o.v.ent, reg:o.v.reg }; }
async function saveComp(asNew) {
  const v = ST.inputs; const name = (v.cName || '').trim();
  if (!name) { toast('Enter the client name first.'); location.hash = '#compute'; const f = $('#f_cName'); if (f) { f.closest('details').open = true; f.focus(); } return; }
  let label = '';
  const C0 = ST.clientId && Store.data.clients.find(c => c.id === ST.clientId);
  if (asNew || !ST.versionId || !C0) {
    const n = C0 ? C0.versions.length + 1 : 1;
    label = await modal(asNew ? 'Save as new version' : 'Save computation', `<label class="lbl" for="mLabel">Version label</label><input class="in" id="mLabel" value="${esc('Version ' + n + ' · ' + new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short' }))}">`, [{ label:'Cancel', value:null, cls:'ghost' }, { label:'Save', cls:'pri', value:L => L.querySelector('#mLabel').value.trim() || ('Version ' + n) }]);
    if (!label) return;
  }
  recalc();
  let c = C0;
  if (!c) { c = Store.data.clients.find(x => x.name.toLowerCase() === name.toLowerCase() && (x.pan || '') === (v.cPan || '')); }
  const now = new Date().toISOString();
  if (!c) { c = { id:uid(), name, pan:v.cPan || '', ent:v.ent, phone:'', email:'', notes:'', created:now, versions:[] }; Store.data.clients.push(c); log('Client created', name, 'From computation'); }
  c.name = name; c.pan = v.cPan || c.pan; c.ent = v.ent; c.updated = now;
  let ver = !asNew && ST.versionId && c.versions.find(x => x.id === ST.versionId);
  if (ver) { ver.inputs = clone(v); ver.summary = summaryOf(R); ver.savedAt = now; ver.by = SET.preparer.name || ''; ver.edits = (ver.edits || 0) + 1; }
  else { ver = { id:uid(), label, inputs:clone(v), summary:summaryOf(R), savedAt:now, created:now, by:SET.preparer.name || '', year:CFG.year }; c.versions.push(ver); }
  ST.clientId = c.id; ST.versionId = ver.id; ST.label = ver.label; ST.dirty = false; Store.data.draft = { ...ST };
  try { await Store.save(); } catch (e) { toast('Could not save: ' + (e.message || e), 6000); return; }
  log(asNew || ver.edits == null ? 'Version saved' : 'Version updated', name, ver.label, R.net);
  toast('Saved — ' + name + ' · ' + ver.label);
  const cl = $('#ctxLine'); if (cl) cl.innerHTML = esc(name) + ' · ' + esc(ver.label) + ` · Tax Year ${CFG.year}-${String(CFG.year + 1).slice(2)} <span id="dirty"></span>`;
}
async function newComp() {
  if (ST.dirty && !(await confirmBox('Start a new computation?', 'Unsaved changes in the current computation will be lost.', 'Discard and start new', true))) return;
  ST = { inputs:defaults(), clientId:null, versionId:null, label:'', dirty:false }; Store.data.draft = { ...ST }; persist(); location.hash = '#compute'; viewCompute();
}
function openVersion(c, ver, fresh) {
  ST = { inputs:{ ...defaults(), ...clone(ver ? ver.inputs : {}), cName:c.name, cPan:c.pan || '', ...(ver ? {} : { ent:c.ent || SET.compute.ent }) }, clientId:c.id, versionId:fresh ? null : (ver ? ver.id : null), label:ver && !fresh ? ver.label : '', dirty:!!fresh };
  Store.data.draft = { ...ST }; persist();
  if (ver && !fresh) log('Version opened', c.name, ver.label, ver.summary && ver.summary.net);
  if (location.hash !== '#compute') location.hash = '#compute'; else viewCompute();
}

/* WhatsApp */
function fillTpl(tpl, o, extra) {
  const v = o.v, nx = o.next;
  const map = { year:CFG.year + '-' + String(CFG.year + 1).slice(2), fy:CFG.year + '-' + String(CFG.year + 1).slice(2), client:v.cName || 'Client', pan:v.cPan ? ' (' + v.cPan + ')' : '', ti:inr(o.TI), gross:inr(o.gross), credits:inr(v.tds + v.tcs + v.rel), net:inr(o.net),
    schedule:o.liable ? o.rows.map(r => r.l + ': cumulative ' + inr(r.due) + ' — pay ' + inr(r.payNow)).join('\n') : 'Advance tax not payable on these estimates.',
    next:nx ? '*Next due ' + nx.l + ': ' + inr(nextPayable(o)) + '*' : '', next_date:nx ? nx.l : '', next_amount:nx ? inr(nextPayable(o)) : '', firm:SET.firm.name, preparer:SET.preparer.name || '', ...(extra || {}) };
  return tpl.replace(/\{(\w+)\}/g, (m, k) => k in map ? map[k] : m);
}
async function copyWA() { const t = fillTpl(SET.msg.wa, R); try { await navigator.clipboard.writeText(t); toast('WhatsApp text copied — paste it into the chat.'); log('WhatsApp text copied', R.v.cName, '', R.net); } catch (e) { modal('Copy this text', `<textarea class="in" style="min-height:240px">${esc(t)}</textarea>`, [{ label:'Close', cls:'pri' }]); } }

/* PDF */
async function makePdf(o, ctx) {
  if (!window.jspdf) { toast('PDF engine did not load.'); return; }
  toast('Preparing PDF…', 1500);
  let doc; try { doc = await Report.build(o, SET, { fillTpl, incRows, taxRows, noteList, nextPayable, label:ctx && ctx.label }); } catch (e) { console.error(e); toast('PDF failed: ' + (e.message || e), 6000); return; }
  const base = fillTpl(SET.pdf.fileName || 'Advance Tax {client}', o).replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'Advance Tax';
  const name = base + '.pdf';
  try {
    const r = await Store.saveFile(name, doc.output('blob'), 'pdf');
    log('PDF generated', o.v.cName, name, o.net);
    if (r.path) toast('PDF saved: ' + r.path, 7000, { label:'Open', fn:() => Store.open('file', r.path) }); else toast('PDF ready: ' + name);
  } catch (e) { toast(e && e.code === 'declined' ? 'Download cancelled.' : 'Could not save the PDF (' + ((e && (e.code || e.message)) || 'error') + ').', 6000); }
}


/* ---- bulk ---- */
const BK = { rows:[], notes:[], files:[], results:null, busy:false };
const stamp = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); };
async function saveOut(name, blob, kind, dir, what) {
  try { const r = await Store.saveFile(name, blob, kind, dir); toast(r.path ? what + ' saved: ' + r.path : what + ' ready: ' + name, 7000, r.path ? { label:'Open', fn:() => Store.open('file', r.path) } : null); return r; }
  catch (e) { toast(e && e.code === 'declined' ? 'Download cancelled.' : 'Could not save (' + ((e && (e.code || e.message)) || 'error') + ').', 6000); return null; }
}
function viewBulk() {
  const ok = BK.rows.filter(r => !r.errors.length), bad = BK.rows.filter(r => r.errors.length), warn = ok.filter(r => r.warns.length);
  $('#view').innerHTML = `<div class="topbar"><div><h1>Bulk computation</h1><div class="sub">Send the source document, upload what comes back, and calculate every client in one click.</div></div>
   <div class="acts">${BK.rows.length ? '<button class="btn ghost" id="bkClear">Start over</button>' : ''}</div></div>
   <div class="steps">
    <div class="card pad step"><span class="ix">1</span><h3>Get the source document</h3><p class="small muted">Excel files with drop-down lists for every choice and an example sheet.</p>
     <div class="acts" style="flex-direction:column;align-items:stretch"><button class="btn" id="tplBulk">${ICON.dl}Bulk template — many clients</button><button class="btn" id="tplQ">${ICON.dl}Client questionnaire — one client</button></div></div>
    <div class="card pad step"><span class="ix">2</span><h3>Upload filled files</h3><label class="drop" id="drop"><input type="file" id="bkFiles" accept=".xlsx,.csv" multiple hidden>${ICON.up}<b>Drop .xlsx or .csv files here</b><span class="small muted">or click to choose · several at once</span></label>
     ${BK.files.length ? `<p class="small muted" style="margin:10px 0 0">${esc(BK.files.join(', '))}</p>` : ''}</div>
    <div class="card pad step"><span class="ix">3</span><h3>Calculate</h3><p class="small muted">${BK.rows.length ? `${ok.length} of ${BK.rows.length} rows ready${bad.length ? ' · ' + bad.length + ' with errors will be skipped' : ''}.` : 'Upload files to begin.'}</p>
     <button class="btn gold" id="bkCalc" style="width:100%;min-height:52px;font-size:16px"${ok.length && !BK.busy ? '' : ' disabled'}>${BK.results ? 'Recalculate all' : 'Calculate all'}${ok.length ? ' (' + ok.length + ')' : ''}</button></div>
   </div>
   ${BK.rows.length || BK.notes.length ? `<div class="card" style="margin-top:22px"><div class="toolbar" style="align-items:center"><h3 style="font-size:20px;flex:1">Upload check</h3><span class="chip">${BK.rows.length} rows</span><span class="chip on">${ok.length - warn.length} clean</span>${warn.length ? `<span class="badge">${warn.length} with warnings</span>` : ''}${bad.length ? `<span class="badge b3">${bad.length} with errors</span>` : ''}</div>
     ${BK.notes.length ? `<ul class="notes">${BK.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
     ${BK.rows.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Client</th><th>PAN</th><th>Entity</th><th>Status</th><th>Details</th><th></th></tr></thead><tbody>${BK.rows.map((r, i) => `<tr><td><b>${esc(r.inputs.cName || '—')}</b><span class="n">${esc(r.src)}</span></td><td>${esc(r.inputs.cPan || '—')}</td><td>${esc(E.ENT[r.inputs.ent] || '—')}</td><td>${r.errors.length ? '<span class="badge b3">Error</span>' : r.warns.length ? '<span class="badge">Check</span>' : '<span class="badge b2">Ready</span>'}</td><td class="small">${r.errors.concat(r.warns).map(esc).join('<br>') || '<span class="muted">—</span>'}</td><td class="num"><button class="btn sm ghost" data-rmrow="${i}" title="Remove this row">✕</button></td></tr>`).join('')}</tbody></table></div>` : ''}</div>` : ''}
   <div id="bkRes"></div>`;
  bindBulk(); if (BK.results) drawResults();
}
function bindBulk() {
  const C0 = CFG.year;
  $('#tplBulk').onclick = async () => { const b = await Bulk.bulkTemplate(SET, C0); if (await saveOut('Advance tax bulk template TY ' + C0 + '-' + String(C0 + 1).slice(2) + '.xlsx', b, 'template', '', 'Template')) log('Template downloaded', '', 'Bulk template'); };
  $('#tplQ').onclick = async () => { const b = await Bulk.questionnaire(SET, C0); if (await saveOut('Advance tax questionnaire TY ' + C0 + '-' + String(C0 + 1).slice(2) + '.xlsx', b, 'template', '', 'Questionnaire')) log('Template downloaded', '', 'Client questionnaire'); };
  const take = async files => { files = [...files].filter(f => /\.(xlsx|csv)$/i.test(f.name)); if (!files.length) { toast('Choose .xlsx or .csv files.'); return; }
    toast('Reading ' + files.length + ' file(s)…', 1500);
    const res = await Bulk.parseFiles(files, { reg:SET.compute.reg, res:SET.compute.res, assume:SET.compute.assume });
    BK.rows = BK.rows.concat(res.rows); BK.notes = BK.notes.concat(res.notes); BK.files = BK.files.concat(files.map(f => f.name)); BK.results = null;
    log('Bulk upload', '', files.length + ' file(s), ' + res.rows.length + ' row(s), ' + res.rows.filter(r => r.errors.length).length + ' with errors'); viewBulk(); };
  $('#bkFiles').onchange = e => take(e.target.files);
  const d = $('#drop'); ['dragenter','dragover'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add('over'); })); ['dragleave','drop'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove('over'); }));
  d.addEventListener('drop', e => take(e.dataTransfer.files));
  $('#bkCalc').onclick = bulkCalc;
  const cl = $('#bkClear'); if (cl) cl.onclick = () => { BK.rows = []; BK.notes = []; BK.files = []; BK.results = null; viewBulk(); };
  $$('[data-rmrow]').forEach(b => b.onclick = () => { BK.rows.splice(+b.dataset.rmrow, 1); BK.results = null; viewBulk(); });
}
function bulkCalc() {
  const ok = BK.rows.filter(r => !r.errors.length);
  BK.results = ok.map(row => ({ row, o:E.calc(row.inputs, CFG) }));
  log('Bulk calculation', '', BK.results.length + ' client(s)', BK.results.reduce((x, r) => x + r.o.net, 0));
  viewBulk(); setTimeout(() => { const r = $('#bkRes'); r && r.scrollIntoView({ behavior:'smooth', block:'start' }); }, 50);
}
function drawResults() {
  const RS = BK.results, tot = k => RS.reduce((x, r) => x + k(r.o), 0);
  const nextDue = RS.map(r => r.o.next).find(Boolean); const nd = nextDue ? nextDue.l : '';
  const payNext = tot(o => o.next ? nextPayable(o) : 0), liable = RS.filter(r => r.o.liable).length;
  $('#bkRes').innerHTML = `<div class="card" style="margin-top:22px">
   <div class="stats">${[['Clients calculated', RS.length], ['Liable to advance tax', liable], ['Total net advance tax', inr(tot(o => o.net))], ['Payable by ' + (nd || 'next due date'), inr(payNext)], ['Interest exposure', inr(tot(o => o.i425 + o.i424))]].map(([l, x]) => `<div><span class="small muted">${esc(l)}</span><b>${esc(String(x))}</b></div>`).join('')}</div>
   <div class="toolbar" style="align-items:center"><h3 style="font-size:20px;flex:1">Results</h3><button class="btn" id="bkXlsx">${ICON.dl}Export results (Excel)</button><button class="btn" id="bkPdfs">${ICON.pdf}Generate all PDFs</button><button class="btn pri" id="bkSave">${ICON.save}Save all to clients</button></div>
   <div class="scroll"><table class="tbl"><thead><tr><th>Client</th><th>Entity · rate</th><th class="num">Total income</th><th class="num">Tax liability</th><th class="num">Net advance tax</th><th class="num">Pay by ${esc(nd || 'next due')}</th><th class="num">Interest</th><th>Lower tax</th><th></th></tr></thead><tbody>
   ${RS.map((x, i) => { const o = x.o, v = o.v, c = o.cmp, d = c ? c.old.gross - c.new.gross : 0; return `<tr><td><b>${esc(v.cName)}</b><span class="n">${esc(v.cPan || '')}</span></td><td class="small">${esc(E.ENT[v.ent])}<span class="n">${esc((E.REG[v.ent].find(q => q[0] === v.reg) || [, ''])[1])}</span></td><td class="num">${esc(inr(o.TI))}</td><td class="num">${esc(inr(o.gross))}</td><td class="num"><b>${esc(inr(o.net))}</b></td><td class="num">${o.next ? esc(inr(nextPayable(o))) : '<span class="muted">' + (o.liable ? 'past' : 'n/a') + '</span>'}</td><td class="num ${o.i425 + o.i424 ? 'bad' : ''}">${esc(inr(o.i425 + o.i424))}</td><td class="small">${c ? (d > 0 ? 'New (saves ' + esc(inr(d)) + ')' : d < 0 ? 'Old (saves ' + esc(inr(-d)) + ')' : 'Same') : '—'}${c && ((d > 0 && v.reg === 'old') || (d < 0 && v.reg === 'new')) ? ' <span class="badge">switch?</span>' : ''}</td><td class="num" style="white-space:nowrap"><button class="btn sm" data-bopen="${i}">Open</button> <button class="btn sm" data-bpdf="${i}" title="PDF">${ICON.pdf}</button></td></tr>`; }).join('')}
   <tr class="tot"><td>Total</td><td></td><td class="num">${esc(inr(tot(o => o.TI)))}</td><td class="num">${esc(inr(tot(o => o.gross)))}</td><td class="num">${esc(inr(tot(o => o.net)))}</td><td class="num">${esc(inr(payNext))}</td><td class="num">${esc(inr(tot(o => o.i425 + o.i424)))}</td><td></td><td></td></tr></tbody></table></div></div>`;
  $('#bkXlsx').onclick = async () => { const b = await Bulk.resultsWorkbook(RS, SET, CFG); if (await saveOut('Advance tax bulk results ' + stamp().replace(' ', ' at ') + '.xlsx', b, 'xlsx', '', 'Results')) log('Bulk results exported', '', RS.length + ' client(s)'); };
  $('#bkSave').onclick = bulkSave; $('#bkPdfs').onclick = bulkPdfs;
  $$('[data-bopen]').forEach(b => b.onclick = async () => { const x = RS[+b.dataset.bopen]; if (ST.dirty && !(await confirmBox('Open this client?', 'Unsaved changes in the current computation will be lost.', 'Discard and open', true))) return;
    const c = Store.data.clients.find(q => q.name.toLowerCase() === x.o.v.cName.toLowerCase() && (q.pan || '') === (x.o.v.cPan || ''));
    ST = { inputs:{ ...defaults(), ...clone(x.row.inputs) }, clientId:c ? c.id : null, versionId:null, label:'', dirty:true }; Store.data.draft = { ...ST }; persist(); location.hash = '#compute'; });
  $$('[data-bpdf]').forEach(b => b.onclick = () => { const x = RS[+b.dataset.bpdf]; makePdf(x.o, { label:x.row.extra.label }); });
}
async function bulkSave() {
  const RS = BK.results; if (!RS || !RS.length) return;
  const lbl = 'Bulk upload ' + new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
  if (!(await confirmBox('Save ' + RS.length + ' computation(s)?', 'Each row is saved as a new version under its client (matched by name and PAN; new clients are created). Rows without a version label are named "' + lbl + '".', 'Save all'))) return;
  const now = new Date().toISOString(); let created = 0;
  for (const x of RS) {
    const v = x.o.v, I = x.row.inputs, ex = x.row.extra;
    let c = Store.data.clients.find(q => q.name.toLowerCase() === v.cName.toLowerCase() && (q.pan || '') === (v.cPan || ''));
    if (!c) { c = { id:uid(), name:v.cName, pan:v.cPan || '', ent:v.ent, phone:'', email:'', notes:'', created:now, versions:[] }; Store.data.clients.push(c); created++; }
    c.ent = v.ent; c.updated = now; if (ex.phone) c.phone = ex.phone; if (ex.email) c.email = ex.email; if (ex.notes) c.notes = c.notes ? c.notes + '\n' + ex.notes : ex.notes;
    c.versions.push({ id:uid(), label:ex.label || lbl, inputs:clone(I), summary:summaryOf(x.o), savedAt:now, created:now, by:SET.preparer.name || '', year:CFG.year, source:x.row.src });
  }
  try { await Store.save(); } catch (e) { toast('Could not save: ' + (e.message || e), 6000); return; }
  for (const x of RS) log('Version saved', x.o.v.cName, (x.row.extra.label || lbl) + ' (bulk)', x.o.net);
  log('Bulk saved', '', RS.length + ' version(s), ' + created + ' new client(s)');
  toast('Saved ' + RS.length + ' computation(s); ' + created + ' new client(s) added.', 6000);
}
async function bulkPdfs() {
  const RS = BK.results; if (!RS || !RS.length || BK.busy) return; BK.busy = true;
  const btn = $('#bkPdfs'); const dir = 'Bulk ' + stamp(); const names = new Set(); const zip = Store.mode === 'desktop' ? null : new JSZip(); let first = null, n = 0;
  try {
    for (const x of RS) {
      n++; btn.textContent = 'Generating ' + n + ' of ' + RS.length + '…';
      const doc = await Report.build(x.o, SET, { fillTpl, incRows, taxRows, noteList, nextPayable, label:x.row.extra.label });
      let base = fillTpl(SET.pdf.fileName || 'Advance Tax {client}', x.o).replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'Advance Tax'; let nm = base + '.pdf', k = 2; while (names.has(nm)) nm = base + ' (' + k++ + ').pdf'; names.add(nm);
      if (zip) zip.file(nm, doc.output('arraybuffer')); else { const r = await Store.saveFile(nm, doc.output('blob'), 'pdf', dir); first = first || r.path; }
    }
    if (zip) await saveOut(dir + '.zip', await zip.generateAsync({ type:'blob' }), 'zip', '', 'PDFs (zip)');
    else toast(RS.length + ' PDFs saved in ' + dir, 8000, first ? { label:'Open folder', fn:() => Store.open('file', first.replace(/[\\/][^\\/]+$/, '')) } : null);
    log('Bulk PDFs generated', '', RS.length + ' PDF(s) · ' + dir);
  } catch (e) { console.error(e); toast('PDF generation stopped: ' + (e.message || e.code || e), 7000); }
  finally { BK.busy = false; btn.innerHTML = ICON.pdf + 'Generate all PDFs'; }
}

/* ---- clients ---- */
let cq = '';
function viewClients() {
  const list = Store.data.clients.slice().sort((a, b) => (b.updated || b.created || '').localeCompare(a.updated || a.created || ''));
  $('#view').innerHTML = `<div class="topbar"><div><h1>Clients</h1><div class="sub">${list.length} client${list.length === 1 ? '' : 's'} · every saved computation is kept as a version</div></div><div class="acts"><button class="btn pri" id="bAddC">${ICON.plus}New client</button></div></div>
   <div class="card"><div class="toolbar"><div class="grow"><label class="lbl" for="cq">Search</label><input class="in" id="cq" placeholder="Name, PAN or entity" value="${esc(cq)}"></div></div><div id="clist"></div></div>`;
  const draw = () => { const q = cq.toLowerCase(); const L = list.filter(c => !q || (c.name + ' ' + (c.pan || '') + ' ' + E.ENT[c.ent]).toLowerCase().includes(q));
    $('#clist').innerHTML = L.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Client</th><th>PAN</th><th>Entity</th><th>Last saved</th><th class="num">Versions</th><th class="num">Latest net advance tax</th></tr></thead><tbody>${L.map(c => { const lv = c.versions[c.versions.length - 1]; return `<tr class="click" data-c="${c.id}"><td><b>${esc(c.name)}</b></td><td>${esc(c.pan || '—')}</td><td>${esc(E.ENT[c.ent] || '')}</td><td>${lv ? esc(fmtDT(lv.savedAt)) : '<span class="muted">No computation yet</span>'}</td><td class="num">${c.versions.length}</td><td class="num">${lv ? esc(inr(lv.summary.net)) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`
      : `<div class="empty"><h3>${Store.data.clients.length ? 'No match' : 'No clients yet'}</h3><p>${Store.data.clients.length ? 'Try another name or PAN.' : 'Save a computation or add a client to start the register.'}</p></div>`;
    $$('[data-c]').forEach(r => r.onclick = () => drawer(Store.data.clients.find(c => c.id === r.dataset.c))); };
  $('#cq').oninput = e => { cq = e.target.value; draw(); }; $('#bAddC').onclick = () => drawer(null); draw();
}
function drawer(c) {
  const isNew = !c; c = c || { id:uid(), name:'', pan:'', ent:SET.compute.ent, phone:'', email:'', notes:'', versions:[] };
  const L = $('#layer');
  L.innerHTML = `<div class="scrim"></div><aside class="drawer" role="dialog" aria-modal="true"><header><div><h2 style="font-size:26px">${isNew ? 'New client' : esc(c.name)}</h2><div class="small muted">${isNew ? 'Details used on reports and messages' : esc(c.pan || 'PAN not recorded') + ' · ' + esc(E.ENT[c.ent] || '')}</div></div><button class="btn ghost sm" id="dClose">Close</button></header>
   <div class="body"><div class="sform">
    <div class="fld"><label class="lbl" for="dName">Name</label><input class="in" id="dName" value="${esc(c.name)}"></div>
    <div class="fld"><label class="lbl" for="dPan">PAN</label><input class="in" id="dPan" maxlength="10" style="text-transform:uppercase" value="${esc(c.pan)}"></div>
    <div class="fld"><label class="lbl" for="dEnt">Entity</label><select class="in" id="dEnt">${Object.entries(E.ENT).map(([k, l]) => `<option value="${k}"${k === c.ent ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="fld"><label class="lbl" for="dPhone">Phone / WhatsApp</label><input class="in" id="dPhone" value="${esc(c.phone)}"></div>
    <div class="fld full"><label class="lbl" for="dEmail">Email</label><input class="in" id="dEmail" value="${esc(c.email)}"></div>
    <div class="fld full"><label class="lbl" for="dNotes">Notes</label><textarea class="in" id="dNotes">${esc(c.notes)}</textarea></div></div>
    <div class="acts"><button class="btn pri" id="dSave">${isNew ? 'Add client' : 'Save details'}</button><button class="btn" id="dStart">${ICON.plus}New computation</button>${isNew ? '' : '<button class="btn ghost danger" id="dDel" style="margin-left:auto">Delete client</button>'}</div>
    ${isNew ? '' : `<div><h3 style="font-size:20px;margin:6px 0 10px">Saved versions</h3>${c.versions.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Version</th><th>Saved</th><th class="num">Net tax</th><th></th></tr></thead><tbody>${c.versions.slice().reverse().map(x => `<tr><td><b>${esc(x.label)}</b><span class="n">${esc(E.ENT[x.summary.ent] || '')}${x.summary.reg && ['ind','huf','aop'].includes(x.summary.ent) ? ' · ' + (x.summary.reg === 'new' ? 'new' : 'old') + ' regime' : ''}${x.by ? ' · ' + esc(x.by) : ''}</span></td><td class="small">${esc(fmtDT(x.savedAt))}</td><td class="num">${esc(inr(x.summary.net))}</td><td class="num"><button class="btn sm" data-open="${x.id}">Open</button> <button class="btn sm" data-pdf="${x.id}" title="PDF">${ICON.pdf}</button> <button class="btn sm" data-copy="${x.id}" title="Copy as new">Copy</button> <button class="btn sm ghost danger" data-delv="${x.id}" title="Delete">✕</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No computations saved yet.</p>'}</div>`}
   </div></aside>`;
  const close = () => { L.innerHTML = ''; };
  L.querySelector('.scrim').onclick = close; $('#dClose').onclick = close;
  const read = () => { c.name = $('#dName').value.trim(); c.pan = $('#dPan').value.trim().toUpperCase(); c.ent = $('#dEnt').value; c.phone = $('#dPhone').value.trim(); c.email = $('#dEmail').value.trim(); c.notes = $('#dNotes').value; };
  $('#dSave').onclick = async () => { read(); if (!c.name) { toast('Enter a name.'); return; } if (isNew) { c.created = new Date().toISOString(); Store.data.clients.push(c); } c.updated = new Date().toISOString(); await Store.save(); log(isNew ? 'Client created' : 'Client updated', c.name); toast('Saved ' + c.name); close(); if (location.hash === '#clients' || !location.hash) viewClients(); };
  $('#dStart').onclick = async () => { read(); if (!c.name) { toast('Enter a name.'); return; } if (isNew) { c.created = new Date().toISOString(); Store.data.clients.push(c); await Store.save(); log('Client created', c.name); } close(); if (ST.dirty && !(await confirmBox('Start a new computation?', 'Unsaved changes in the current computation will be lost.', 'Discard and continue', true))) return; openVersion(c, null, true); };
  const dd = $('#dDel'); if (dd) dd.onclick = async () => { if (!(await confirmBox('Delete ' + c.name + '?', 'This removes the client and all ' + c.versions.length + ' saved version(s). The activity log keeps its entries.', 'Delete client', true))) return; Store.data.clients = Store.data.clients.filter(x => x.id !== c.id); if (ST.clientId === c.id) { ST.clientId = null; ST.versionId = null; } await Store.save(); log('Client deleted', c.name, c.versions.length + ' version(s)'); close(); viewClients(); };
  const V = id => c.versions.find(x => x.id === id);
  L.querySelectorAll('[data-open]').forEach(b => b.onclick = async () => { if (ST.dirty && !(await confirmBox('Open this version?', 'Unsaved changes in the current computation will be lost.', 'Discard and open', true))) return; close(); openVersion(c, V(b.dataset.open)); });
  L.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => { if (ST.dirty && !(await confirmBox('Copy this version?', 'Unsaved changes in the current computation will be lost.', 'Discard and copy', true))) return; close(); openVersion(c, V(b.dataset.copy), true); toast('Copied — save it as a new version when ready.'); });
  L.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => { const x = V(b.dataset.pdf); makePdf(E.calc({ ...x.inputs, cName:c.name, cPan:c.pan }, CFG), { clientId:c.id, label:x.label }); });
  L.querySelectorAll('[data-delv]').forEach(b => b.onclick = async () => { const x = V(b.dataset.delv); if (!(await confirmBox('Delete ' + x.label + '?', 'This saved version will be removed permanently.', 'Delete version', true))) return; c.versions = c.versions.filter(y => y !== x); if (ST.versionId === x.id) ST.versionId = null; await Store.save(); log('Version deleted', c.name, x.label); drawer(c); });
  setTimeout(() => $('#dName').focus(), 50);
}

/* ---- activity log ---- */
let lf = { q:'', a:'', from:'', to:'' };
async function viewLog() {
  const all = (await Store.getLog()).slice().reverse();
  const acts = [...new Set(all.map(x => x.action))].sort();
  $('#view').innerHTML = `<div class="topbar"><div><h1>Activity log</h1><div class="sub">${all.length} entr${all.length === 1 ? 'y' : 'ies'} · ${Store.mode === 'desktop' ? 'stored on this computer' : 'stored in this browser'}</div></div><div class="acts"><button class="btn" id="bCsv">${ICON.dl}Export CSV</button><button class="btn ghost danger" id="bClr">Clear log</button></div></div>
   <div class="card"><div class="toolbar"><div class="grow"><label class="lbl" for="lq">Search</label><input class="in" id="lq" placeholder="Client, detail or user" value="${esc(lf.q)}"></div>
    <div><label class="lbl" for="la">Action</label><select class="in" id="la"><option value="">All actions</option>${acts.map(a => `<option${a === lf.a ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
    <div><label class="lbl" for="lfr">From</label><input class="in" type="date" id="lfr" value="${esc(lf.from)}"></div><div><label class="lbl" for="lto">To</label><input class="in" type="date" id="lto" value="${esc(lf.to)}"></div></div><div id="llist"></div></div>`;
  const filt = () => all.filter(x => { const d = (x.ts || '').slice(0, 10); const loc = new Date(x.ts); const ld = isNaN(loc) ? d : loc.getFullYear() + '-' + String(loc.getMonth() + 1).padStart(2, '0') + '-' + String(loc.getDate()).padStart(2, '0');
    return (!lf.a || x.action === lf.a) && (!lf.from || ld >= lf.from) && (!lf.to || ld <= lf.to) && (!lf.q || ((x.client || '') + ' ' + (x.detail || '') + ' ' + (x.user || '')).toLowerCase().includes(lf.q.toLowerCase())); });
  const cls = a => /delet|clear/i.test(a) ? 'b3' : /saved|created|updated/i.test(a) ? 'b2' : '';
  const draw = () => { const L = filt(); $('#llist').innerHTML = L.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>When</th><th>Action</th><th>Client</th><th>Detail</th><th>By</th><th class="num">Net tax</th></tr></thead><tbody>${L.slice(0, 1000).map(x => `<tr><td class="small" style="white-space:nowrap">${esc(fmtDT(x.ts))}</td><td><span class="badge ${cls(x.action)}">${esc(x.action)}</span></td><td>${esc(x.client)}</td><td class="small">${esc(x.detail)}</td><td class="small">${esc(x.user || '—')}</td><td class="num">${x.net === '' || x.net == null ? '' : esc(inr(+x.net))}</td></tr>`).join('')}</tbody></table></div>${L.length > 1000 ? '<p class="small muted" style="padding:0 var(--pad)">Showing the latest 1,000 — narrow the filters or export CSV for all.</p>' : ''}` : '<div class="empty"><h3>Nothing logged yet</h3><p>Saving, opening, PDFs, messages and settings changes are recorded here.</p></div>'; };
  $('#lq').oninput = e => { lf.q = e.target.value; draw(); }; $('#la').onchange = e => { lf.a = e.target.value; draw(); };
  $('#lfr').onchange = e => { lf.from = e.target.value; draw(); }; $('#lto').onchange = e => { lf.to = e.target.value; draw(); };
  $('#bCsv').onclick = async () => { const L = filt(); const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; const csv = 'When,Action,Client,Detail,By,Net tax\r\n' + L.map(x => [fmtDT(x.ts), x.action, x.client, x.detail, x.user, x.net].map(q).join(',')).join('\r\n');
    try { const r = await Store.saveFile('Activity log ' + new Date().toISOString().slice(0, 10) + '.csv', new Blob(['﻿' + csv], { type:'text/csv' }), 'csv'); toast(r.path ? 'Saved: ' + r.path : 'CSV ready', 6000, r.path ? { label:'Open', fn:() => Store.open('file', r.path) } : null); log('Log exported', '', L.length + ' entries'); } catch (e) { toast('Could not export (' + ((e && e.code) || 'error') + ').'); } };
  $('#bClr').onclick = async () => { if (!(await confirmBox('Clear the activity log?', 'All ' + all.length + ' entries will be removed. Export a CSV first if you need a record.', 'Clear log', true))) return; await Store.clearLog(); await log('Log cleared', '', all.length + ' entries removed'); viewLog(); };
  draw();
}

/* ---- settings ---- */
const SECTIONS = [['firm','Firm & letterhead'],['pdf','PDF report'],['look','Appearance'],['comp','Computation defaults'],['rates','Tax rates & rules'],['msg','Messages'],['data','Data & backup']];
const tx = (p, l, o = {}) => `<div class="fld${o.full ? ' full' : ''}"><label class="lbl" for="s_${p}">${esc(l)}</label>${o.area ? `<textarea class="in" id="s_${p}" data-s="${p}">${esc(getP(SET, p))}</textarea>` : `<input class="in" id="s_${p}" data-s="${p}" value="${esc(getP(SET, p))}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}>`}${o.help ? `<div class="small muted" style="margin-top:4px">${o.help}</div>` : ''}</div>`;
const tg = (p, l, o = {}) => `<div class="fld${o.full ? ' full' : ''}"><label class="tog"><input type="checkbox" data-s="${p}" ${getP(SET, p) !== false ? 'checked' : ''}><span>${esc(l)}</span></label></div>`;
const sl = (p, l, op, o = {}) => `<div class="fld${o.full ? ' full' : ''}"><label class="lbl" for="s_${p}">${esc(l)}</label><select class="in" id="s_${p}" data-s="${p}">${op.map(([a, b]) => `<option value="${esc(a)}"${String(getP(SET, p)) === String(a) ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></div>`;
function viewSettings() {
  $('#view').innerHTML = `<div class="topbar"><div><h1>Settings</h1><div class="sub">Changes save automatically and are recorded in the activity log.</div></div></div>
   <div class="sgrid"><nav class="snav">${SECTIONS.map(([k, l]) => `<button data-sec="${k}" aria-current="${k === setTab}">${esc(l)}</button>`).join('')}</nav><section id="secBody" class="sec"></section></div>`;
  $$('[data-sec]').forEach(b => b.onclick = () => { setTab = b.dataset.sec; $$('[data-sec]').forEach(x => x.setAttribute('aria-current', x === b)); drawSec(); });
  drawSec();
}
function lhPreview() {
  const F0 = SET.firm, P = SET.pdf; return `<div class="lhprev"><div class="band" style="background:${P.header === 'band' ? esc(SET.theme.pri) : '#fff'};color:${P.header === 'band' ? '#fff' : esc(SET.theme.pri)}">${F0.logo && F0.showLogo ? `<img alt="" src="${esc(F0.logo)}">` : ''}<div><b style="color:${P.header === 'band' ? esc(SET.theme.acc) : esc(SET.theme.pri)}">${esc(F0.name)}</b><span>${esc([F0.sub, F0.frn, F0.tag].filter(Boolean).join('  |  '))}</span><span>${esc(F0.addr)}</span></div></div><div class="rule" style="background:${esc(SET.theme.acc)}"></div><div class="t">${esc(P.title)} — Tax Year ${CFG.year}-${String(CFG.year + 1).slice(2)}</div></div>`;
}
function drawSec() {
  const B = $('#secBody'); let h = '';
  if (setTab === 'firm') h = `<h2>Firm &amp; letterhead</h2><p class="lead">Shown in the app and at the top of every client PDF.</p>
   <div class="card"><div class="group"><div class="sform">${tx('firm.name', 'Firm name', { full:1 })}${tx('firm.sub', 'Line under the name')}${tx('firm.frn', 'Registration (FRN)')}${tx('firm.tag', 'Tag line', { ph:'e.g. Peer Review Certified' })}${tx('firm.web', 'Website')}${tx('firm.addr', 'Address', { full:1 })}${tx('firm.phone', 'Phone')}${tx('firm.email', 'Email')}</div></div>
   <div class="group"><h3>Logo</h3><div class="acts"><label class="btn">${ICON.up}Upload logo<input type="file" id="logoIn" accept="image/png,image/jpeg,image/webp" hidden></label>${SET.firm.logo ? '<button class="btn ghost danger" id="logoDel">Remove</button>' : ''}</div><div style="margin-top:10px">${tg('firm.showLogo', 'Show logo in the app and on PDFs')}</div><p class="small muted">PNG or JPG, ideally on a white background, under 600 KB.</p></div>
   <div class="group"><h3>Prepared by</h3><div class="sform">${tx('preparer.name', 'Your name (recorded in the log)')}${tx('preparer.designation', 'Designation')}${tg('preparer.showOnPdf', 'Print the preparer\'s name on client PDFs')}</div><p class="small muted">Off by default, so client PDFs carry only the firm's name.</p></div>
   <div class="group"><h3>Preview</h3><div id="lhp">${lhPreview()}</div></div></div>`;
  else if (setTab === 'pdf') { const S0 = [['summary','Summary box (net tax and next instalment)'],['client','Client details'],['income','A. Computation of total income'],['tax','B. Computation of tax'],['comparison','New vs old regime comparison'],['schedule','Instalment schedule'],['interest','Interest estimate'],['setoff','Set-off details in notes'],['pay','How to pay'],['notes','Notes and basis'],['signature','Signature block']];
    h = `<h2>PDF report</h2><p class="lead">Choose what goes into the client PDF and how it reads.</p><div class="card">
   <div class="group"><h3>Sections to include</h3><div class="secs">${S0.map(([k, l]) => tg('pdf.sections.' + k, l)).join('')}</div></div>
   <div class="group"><h3>Layout</h3><div class="sform">${tx('pdf.title', 'Report title')}${sl('pdf.paper', 'Paper size', [['a4','A4'],['letter','Letter'],['legal','Legal']])}${sl('pdf.header', 'Letterhead style', [['band','Coloured band'],['plain','Plain (for pre-printed stationery)'],['none','No letterhead (blank top margin)']])}${tx('pdf.fileName', 'File name', { help:'Placeholders: <span class="code">{client}</span> <span class="code">{year}</span> <span class="code">{pan}</span>' })}${tx('pdf.footer', 'Footer text', { full:1 })}</div></div>
   <div class="group"><h3>Wording</h3><div class="sform">${tx('pdf.howToPay', 'How to pay', { area:1, full:1, help:'One point per line. <span class="code">{fy}</span> becomes the financial year.' })}${tx('pdf.disclaimer', 'Disclaimer (last note)', { area:1, full:1 })}${tx('pdf.signText', 'Signature block heading', { help:'<span class="code">{firm}</span> becomes the firm name.' })}</div></div></div>`; }
  else if (setTab === 'look') h = `<h2>Appearance</h2><p class="lead">Colours also flow into the PDF letterhead.</p><div class="card">
   <div class="group"><h3>Theme</h3><div class="presets">${PRESETS.map(p => `<button class="preset" data-preset="${p.id}" aria-pressed="${SET.theme.preset === p.id}"><div class="sw"><i style="background:${p.pri}"></i><i style="background:${p.acc}"></i><i style="background:${p.paper}"></i></div><b>${esc(p.n)}</b></button>`).join('')}</div></div>
   <div class="group"><h3>Custom colours</h3><div class="colors"><label><input type="color" data-s="theme.pri" value="${esc(SET.theme.pri)}">Primary</label><label><input type="color" data-s="theme.acc" value="${esc(SET.theme.acc)}">Accent</label><label><input type="color" data-s="theme.paper" value="${esc(SET.theme.paper)}">Background</label></div></div>
   <div class="group"><div class="sform">${sl('theme.mode', 'Light or dark', [['auto','Follow Windows'],['light','Light'],['dark','Dark']])}${sl('theme.density', 'Density', [['comfortable','Comfortable'],['compact','Compact']])}${sl('theme.scale', 'Text size', [[90,'Small'],[100,'Standard'],[110,'Large'],[120,'Extra large']])}</div></div></div>`;
  else if (setTab === 'comp') h = `<h2>Computation defaults</h2><p class="lead">What a new computation starts with, and which input sections you see.</p><div class="card">
   <div class="group"><div class="sform">${sl('rates.year', 'Tax year', [[2026,'2026-27 (FY 2026-27)'],[2027,'2027-28 (FY 2027-28)'],[2028,'2028-29 (FY 2028-29)']])}${sl('compute.ent', 'Default entity', Object.entries(E.ENT))}${sl('compute.reg', 'Default regime (individual / HUF / AOP)', [['new','New regime'],['old','Old regime']])}${sl('compute.res', 'Default residential status', [['r','Resident'],['nr','Non-resident']])}${tx('compute.sad', 'Default self-assessment date', { ph:'YYYY-MM-DD; blank = 31 July' })}${sl('compute.open', 'Sections open on load', [['first','First two'],['all','All'],['one','Only the first']])}${tg('compute.assume', 'Assume future instalments will be paid on time', { full:1 })}${tg('compute.compare', 'Show new vs old regime comparison on screen', { full:1 })}</div><p class="small muted">Rates for a later tax year default to Finance Act 2026 values until you change them under Tax rates &amp; rules.</p></div>
   <div class="group"><h3>Input sections</h3><div class="secs">${PANELS.filter(p => !p.fixed).map(p => tg('compute.panels.' + p.id, p.t)).join('')}</div><p class="small muted">Hidden sections still count any amounts already entered.</p></div></div>`;
  else if (setTab === 'rates') h = ratesHTML();
  else if (setTab === 'msg') h = `<h2>Messages</h2><p class="lead">Text copied by the WhatsApp button.</p><div class="card"><div class="group"><div class="sform">${tx('msg.wa', 'WhatsApp template', { area:1, full:1, help:['client','pan','year','ti','gross','credits','net','schedule','next','next_date','next_amount','firm','preparer'].map(k => `<span class="code">{${k}}</span>`).join(' ') })}</div><div style="margin-top:14px"><div class="lbl">Preview (current computation)</div><div class="prev" id="waPrev"></div></div><div class="acts" style="margin-top:12px"><button class="btn ghost" id="waReset">Restore default text</button></div></div></div>`;
  else if (setTab === 'data') h = `<h2>Data &amp; backup</h2><p class="lead">${Store.mode === 'desktop' ? 'Everything is stored on this computer.' : 'Running in a browser: data is kept in this browser only. Export a backup regularly.'}</p><div class="card">
   ${Store.mode === 'desktop' ? `<div class="group"><h3>Locations</h3><div class="kv"><span>Data and log</span><span class="small">${esc(Store.info.dataDir || '')}</span><span>PDFs and exports</span><span class="small">${esc(Store.info.outDir || '')}</span></div><div class="acts" style="margin-top:12px"><button class="btn" id="oData">${ICON.folder}Open data folder</button><button class="btn" id="oOut">${ICON.folder}Open PDF folder</button></div></div>` : ''}
   <div class="group"><h3>Backup</h3><p class="small muted" style="margin-top:0">One file with settings, clients, every version and the log.</p><div class="acts"><button class="btn pri" id="bExp">${ICON.dl}Export backup</button><label class="btn">${ICON.up}Import backup<input type="file" id="bImp" accept=".json,application/json" hidden></label></div></div>
   <div class="group"><h3>Reset</h3><div class="acts"><button class="btn ghost" id="rSet">Restore default settings</button><button class="btn ghost danger" id="rAll">Delete all clients</button></div></div></div>`;
  B.innerHTML = h; bindSec();
}
function bindSec() {
  const B = $('#secBody');
  B.onchange = e => { rateChange(e); settingInput(e); };
  B.oninput = e => settingInput(e);
  function settingInput(e) {
    const t = e.target, p = t.dataset.s; if (!p) return;
    let val = t.type === 'checkbox' ? t.checked : t.value; if (p === 'theme.scale' || p === 'rates.year') val = +val;
    if (p === 'rates.year') { SET.rates = SET.rates || {}; SET.rates.year = val; } else setP(SET, p, val);
    if (p.startsWith('theme.') && p !== 'theme.mode' && p !== 'theme.density' && p !== 'theme.scale') SET.theme.preset = 'custom';
    settingsChanged(SECTIONS.find(s => s[0] === setTab)[1]); applyTheme();
    const lh = $('#lhp'); if (lh) lh.innerHTML = lhPreview(); const wp = $('#waPrev'); if (wp) wp.textContent = fillTpl(SET.msg.wa, R || E.calc(ST.inputs, CFG));
  }
  $$('[data-preset]').forEach(b => b.onclick = () => { const p = PRESETS.find(x => x.id === b.dataset.preset); Object.assign(SET.theme, { preset:p.id, pri:p.pri, acc:p.acc, paper:p.paper }); applyTheme(); settingsChanged('Appearance'); drawSec(); });
  const li = $('#logoIn'); if (li) li.onchange = () => { const f = li.files[0]; if (!f) return; if (f.size > 600 * 1024) { toast('Logo is larger than 600 KB — please use a smaller image.'); return; } const r = new FileReader(); r.onload = () => { SET.firm.logo = r.result; SET.firm.showLogo = true; applyTheme(); settingsChanged('Firm & letterhead'); drawSec(); }; r.readAsDataURL(f); };
  const ld = $('#logoDel'); if (ld) ld.onclick = () => { SET.firm.logo = ''; applyTheme(); settingsChanged('Firm & letterhead'); drawSec(); };
  const wp = $('#waPrev'); if (wp) wp.textContent = fillTpl(SET.msg.wa, R || E.calc(ST.inputs, CFG));
  const wr = $('#waReset'); if (wr) wr.onclick = () => { SET.msg.wa = DEF.msg.wa; settingsChanged('Messages'); drawSec(); };
  const od = $('#oData'); if (od) od.onclick = () => Store.open('data'); const oo = $('#oOut'); if (oo) oo.onclick = () => Store.open('out');
  const be = $('#bExp'); if (be) be.onclick = async () => { try { const r = await Store.saveFile('Advance Tax backup ' + new Date().toISOString().slice(0, 10) + '.json', new Blob([await Store.exportBackup()], { type:'application/json' }), 'backup'); log('Backup exported', '', r.path || ''); toast(r.path ? 'Backup saved: ' + r.path : 'Backup ready', 7000, r.path ? { label:'Open', fn:() => Store.open('file', r.path) } : null); } catch (e) { toast('Backup failed (' + ((e && e.code) || e.message || 'error') + ').'); } };
  const bi = $('#bImp'); if (bi) bi.onchange = async () => { const f = bi.files[0]; if (!f) return; const mode = await modal('Import backup', '<p class="muted" style="margin:0">Merge adds clients that are not already here. Replace overwrites settings and all clients with the backup.</p>', [{ label:'Cancel', value:null, cls:'ghost' }, { label:'Replace', value:'replace' }, { label:'Merge', value:'merge', cls:'pri' }]); if (!mode) return; try { const n = await Store.importBackup(await f.text(), mode); loadSettings(); applyTheme(); log('Backup imported', '', mode + ' · ' + n + ' client(s) in file'); toast('Backup imported (' + mode + ').'); drawSec(); } catch (e) { toast('Import failed: ' + e.message, 6000); } };
  const rs = $('#rSet'); if (rs) rs.onclick = async () => { if (!(await confirmBox('Restore default settings?', 'Letterhead, PDF options, appearance, defaults, rates and messages return to their original values. Clients are not affected.', 'Restore defaults', true))) return; Store.data.settings = {}; loadSettings(); applyTheme(); await Store.save(); log('Settings reset', '', 'All settings restored to defaults'); drawSec(); };
  const ra = $('#rAll'); if (ra) ra.onclick = async () => { const n = Store.data.clients.length; const ok = await modal('Delete all clients?', `<p class="muted" style="margin-top:0">All ${n} clients and their versions will be removed. Type <b>DELETE</b> to confirm.</p><input class="in" id="mDel">`, [{ label:'Cancel', value:false, cls:'ghost' }, { label:'Delete all', cls:'pri danger', value:L => L.querySelector('#mDel').value.trim() === 'DELETE' }]); if (!ok) return; Store.data.clients = []; ST.clientId = null; ST.versionId = null; await Store.save(); log('All clients deleted', '', n + ' client(s)'); toast('All clients deleted.'); };
  bindRates();
}

/* rates editor */
function rateChange(e) { if (setTab === 'rates' && window.__rateChange) window.__rateChange(e); }
const RG = [
  { g:'Slab rates', slabs:[['slabs.nw','New regime (s. 202)'],['slabs.old','Old regime — below 60, HUF, AOP'],['slabs.old60','Old regime — resident senior citizen'],['slabs.old80','Old regime — resident super senior citizen'],['slabs.coop','Co-operative society (normal)']] },
  { g:'Standard deduction & rebate', f:[['std.nw','Standard deduction — new regime','a'],['std.old','Standard deduction — old regime','a'],['rebate.nwLimit','Rebate: income limit — new regime','a'],['rebate.nwMax','Rebate: maximum — new regime','a'],['rebate.oldLimit','Rebate: income limit — old regime','a'],['rebate.oldMax','Rebate: maximum — old regime','a']] },
  { g:'Entity rates', f:[['rate.dco25','Domestic company — turnover up to ₹400 crore','p'],['rate.dco30','Domestic company — others','p'],['rate.s200','Section 200','p'],['rate.s201','Section 201','p'],['rate.firm','Firm / LLP','p'],['rate.la','Local authority','p'],['rate.fco','Foreign company','p'],['rate.coop203','Co-operative — s. 203','p'],['rate.coop204','Co-operative — s. 204','p']] },
  { g:'Surcharge', thr:[['sc.ind','Individual / HUF / AOP (old regime)'],['sc.firm','Firm / LLP'],['sc.la','Local authority'],['sc.dco','Domestic company (normal)'],['sc.coop','Co-operative (normal)'],['sc.fco','Foreign company']], f:[['sc.nwCap','Maximum — new regime','p'],['sc.specialCap','Cap on dividend and capital gains','p'],['sc.aopCoCap','Cap — AOP of companies','p'],['sc.concessional','Concessional regimes (ss. 200, 201, 203, 204)','p'],['sc.unx','On tax on unexplained income','p'],['cess','Health & Education Cess','p']] },
  { g:'Special rates', f:[['special.s111','STCG on listed equity (s. 196)','p'],['special.ltcg','LTCG (s. 197)','p'],['special.l112a','LTCG on listed equity (s. 198)','p'],['special.ex112a','Exemption on listed-equity LTCG','a'],['special.landIdx','Land / building — indexed option','p'],['special.win','Winnings','p'],['special.vda','Virtual digital assets','p'],['special.unx','Unexplained income (s. 195)','p'],['special.nrDiv','Non-resident dividend (s. 207)','p'],['special.nrRoy','Non-resident royalty / FTS (s. 207)','p']] },
  { g:'MAT, AMT & set-off', f:[['mat','MAT rate','p'],['amt','AMT rate','p'],['amtCoop','AMT rate — co-operative','p'],['amtIndThreshold','AMT threshold — individual / HUF / AOP','a'],['hpCap','House property loss set-off cap','a'],['agriMin','Agricultural income — minimum for integration','a']] },
  { g:'Advance tax rules', f:[['adv.threshold','Advance tax payable only if liability is at least','a'],['adv.interest','Interest rate per month (ss. 424 / 425)','p'],['adv.pct.0','Cumulative by 15 June','p'],['adv.pct.1','Cumulative by 15 September','p'],['adv.pct.2','Cumulative by 15 December','p'],['adv.tol.0','No interest if paid by 15 June at least','p'],['adv.tol.1','No interest if paid by 15 September at least','p']] },
  { g:'Presumptive income (s. 58)', f:[['presum.adDigital','Business — digital turnover','p'],['presum.adCash','Business — cash turnover','p'],['presum.ada','Profession — gross receipts','p'],['presum.aeHeavy','Heavy goods vehicle — per tonne per month','a'],['presum.aeOther','Other goods vehicle — per month','a'],['presum.adLimit','Business turnover limit','a'],['presum.adLimitDigital','Business limit — cash within 5%','a'],['presum.adaLimit','Profession receipts limit','a'],['presum.adaLimitDigital','Profession limit — cash within 5%','a']] }
];
function ratesHTML() {
  const D = E.DEFAULTS, mod = p => JSON.stringify(getP(CFG, p)) !== JSON.stringify(getP(D, p));
  const num = (p, t) => { const x = getP(CFG, p); return t === 'p' ? +(x * 100).toFixed(4) : x; };
  const anyMod = SET.rates && Object.keys(SET.rates).some(k => k !== 'year');
  return `<h2>Tax rates &amp; rules</h2><p class="lead">Pre-filled with Finance Act, 2026 values for Tax Year 2026-27. Change any figure for a future Finance Act or a what-if; every computation uses these values.</p>
   <div class="acts" style="margin-bottom:14px"><button class="btn ghost" id="rReset"${anyMod ? '' : ' disabled'}>Restore Finance Act 2026 defaults</button>${anyMod ? '<span class="mod">Customised</span>' : '<span class="chip">Using defaults</span>'}</div>
   <div class="card">${RG.map(G => `<div class="group"><h3>${esc(G.g)}</h3>
    ${(G.slabs || []).map(([p, l]) => slabEd(p, l, 'slab', mod(p))).join('')}${(G.thr || []).map(([p, l]) => slabEd(p, l, 'thr', mod(p))).join('')}
    ${G.f ? `<div class="sform">${G.f.map(([p, l, t]) => `<div class="fld"><label class="lbl" for="r_${p}">${esc(l)} ${mod(p) ? '<span class="mod">changed</span>' : ''}</label><div class="amtw"><input class="in amt" id="r_${p}" data-r="${p}" data-t="${t}" inputmode="decimal" value="${num(p, t)}"><span class="hint">${t === 'p' ? '%' : '₹'}</span></div></div>`).join('')}</div>` : ''}</div>`).join('')}</div>`;
}
function slabEd(p, l, kind, m) {
  const rows = getP(CFG, p);
  return `<div style="margin-bottom:16px"><div class="lbl">${esc(l)} ${m ? '<span class="mod">changed</span>' : ''}</div><table class="slab"><tbody>${rows.map(([lim, r], i) => { const last = kind === 'slab' && i === rows.length - 1;
    return `<tr><td style="width:7.5em" class="small muted">${kind === 'thr' ? 'Income above' : last ? 'Above' : 'Up to'}</td><td>${last ? `<span class="small muted">${esc(inr(rows[i - 1] ? rows[i - 1][0] : 0))}</span>` : `<input class="in amt" data-slab="${p}" data-i="${i}" data-c="0" value="${lim}">`}</td><td style="width:7em"><div class="amtw"><input class="in amt" data-slab="${p}" data-i="${i}" data-c="1" value="${+(r * 100).toFixed(4)}"><span class="hint">%</span></div></td><td style="width:44px"><button class="btn sm ghost" data-rm="${p}" data-i="${i}" title="Remove row"${rows.length < 2 || last ? ' disabled' : ''}>✕</button></td></tr>`; }).join('')}</tbody></table><button class="btn sm ghost" data-add="${p}" data-kind="${kind}">${ICON.plus}Add row</button></div>`;
}
function bindRates() {
  const B = $('#secBody'); if (setTab !== 'rates') return;
  const commit = () => { settingsChanged('Tax rates & rules'); };
  const ensure = () => { SET.rates = SET.rates || {}; };
  window.__rateChange = e => {
    const t = e.target;
    if (t.dataset.r) { ensure(); const v = parseFloat(String(t.value).replace(/,/g, '')); if (!isFinite(v)) { toast('Enter a number.'); return; } setP(SET.rates, t.dataset.r, t.dataset.t === 'p' ? v / 100 : v); commit(); drawSec(); }
    if (t.dataset.slab) { ensure(); const p = t.dataset.slab, rows = clone(getP(CFG, p)); const v = parseFloat(String(t.value).replace(/,/g, '')); if (!isFinite(v)) { toast('Enter a number.'); return; } rows[+t.dataset.i][+t.dataset.c] = t.dataset.c === '1' ? v / 100 : v; rows.sort((a, b) => a[0] - b[0]); setP(SET.rates, p, rows); commit(); drawSec(); }
  };
  $$('[data-rm]').forEach(b => b.onclick = () => { ensure(); const p = b.dataset.rm, rows = clone(getP(CFG, p)); rows.splice(+b.dataset.i, 1); setP(SET.rates, p, rows); commit(); drawSec(); });
  $$('[data-add]').forEach(b => b.onclick = () => { ensure(); const p = b.dataset.add, rows = clone(getP(CFG, p)); if (b.dataset.kind === 'slab') { const last = rows.pop(), prev = rows.length ? rows[rows.length - 1][0] : 0; rows.push([prev + 100000, last[1]], last); } else { const prev = rows.length ? rows[rows.length - 1] : [0, 0]; rows.push([prev[0] * 2 || 1e7, prev[1]]); } setP(SET.rates, p, rows); commit(); drawSec(); });
  const rr = $('#rReset'); if (rr) rr.onclick = async () => { if (!(await confirmBox('Restore Finance Act 2026 defaults?', 'All custom rates and rules will be removed. The tax year setting is kept.', 'Restore', true))) return; SET.rates = SET.rates && SET.rates.year ? { year:SET.rates.year } : null; commit(); drawSec(); };
}

/* ---------------- boot ---------------- */
async function boot() {
  await Store.init(); loadSettings(); applyTheme();
  $('#modeDot').className = 'dot' + (Store.mode === 'desktop' ? '' : ' web');
  $('#modeTxt').textContent = Store.mode === 'desktop' ? 'Saved on this computer' : 'Browser storage';
  const d = Store.data.draft;
  ST = d && d.inputs ? { inputs:d.inputs, clientId:d.clientId || null, versionId:d.versionId || null, label:d.label || '', dirty:!!d.dirty } : { inputs:defaults(), clientId:null, versionId:null, label:'', dirty:false };
  // Earlier versions pre-filled an unsaved 'Sample client'; clear it so the app opens blank.
  if (!ST.clientId && ST.inputs.cName === 'Sample client' && ST.inputs.sal === 1800000 && ST.inputs.os === 120000) ST = { inputs:defaults(), clientId:null, versionId:null, label:'', dirty:false };
  addEventListener('hashchange', route); route();
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveComp(false); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && location.hash !== '#settings') { e.preventDefault(); makePdf(R || E.calc(ST.inputs, CFG), { label:ST.label }); } });
  if (Store.mode === 'desktop') log('App opened', '', 'Version ' + (Store.info.version || ''));
}
if (document.querySelector('meta[name="ats-sw"]') && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = { BK, get R() { return R; }, get ST() { return ST; }, get SET() { return SET; }, get CFG() { return CFG; }, incRows, taxRows, noteList, makePdf, fillTpl };
boot().catch(e => { console.error(e); $('#view').innerHTML = '<div class="card pad"><h2>Something went wrong while starting</h2><p class="muted">' + esc(e.message || e) + '</p></div>'; });
})();
