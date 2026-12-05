/* Bulk computation: Excel templates, upload parsing, validation and results workbook. */
(function (G) {
'use strict';
const E = G.Engine;
const A = 'amt', T = 'text', EN = 'enum', YN = 'yn', DT = 'date';
const ENUMS = {
  ent: [['Individual','ind'],['HUF','huf'],['AOP / BOI / AJP','aop'],['Firm / LLP','firm'],['Domestic company','dco'],['Foreign company','fco'],['Co-operative society','coop'],['Local authority','la']],
  reg: [['New regime','new'],['Old regime','old'],['Company 25% (turnover up to 400 Cr)','n25'],['Company 30%','n30'],['Section 200 (22%)','s200'],['Section 201 (15%)','s201'],['Co-op normal slabs','nor'],['Section 203 (22%)','bad'],['Section 204 (15%)','bae']],
  res: [['Resident','r'],['Non-resident','nr']],
  age: [['Below 60','b'],['60 to 79','60'],['80 and above','80']],
  bm: [['None','none'],['Regular books','reg'],['Presumptive business (44AD)','ad'],['Presumptive profession (44ADA)','ada'],['Goods carriages (44AE)','ae']],
  yn: [['Yes',true],['No',false]]
};
const ALIAS = { ent: { individual:'ind', hinduundividedfamily:'huf', aop:'aop', boi:'aop', ajp:'aop', firm:'firm', llp:'firm', partnershipfirm:'firm', partnership:'firm', company:'dco', domesticcompany:'dco', foreigncompany:'fco', cooperativesociety:'coop', coop:'coop', cooperative:'coop', localauthority:'la' },
  reg: { new:'new', newregime:'new', old:'old', oldregime:'old', '25':'n25', '30':'n30', '200':'s200', '201':'s201', '115baa':'s200', '115bab':'s201', '22':'s200', '15':'s201', normal:'nor', '203':'bad', '204':'bae', '115bad':'bad', '115bae':'bae' },
  res: { resident:'r', r:'r', nonresident:'nr', nr:'nr', rnor:'nr' }, age: { below60:'b', '60':'60', '80':'80', senior:'60', supersenior:'80' },
  bm: { none:'none', no:'none', regular:'reg', books:'reg', '44ad':'ad', '44ada':'ada', '44ae':'ae' } };
// [key, label, group, type, help, example]
const SCHEMA = [
  ['cName','Client name *','Client',T,'Required. Used to match an existing client.','Ramesh Traders'],
  ['cPan','PAN','Client',T,'10 characters; checked against the entity type.','ABCPR1234K'],
  ['phone','Phone / WhatsApp','Client',T,'Saved to the client record.',''],
  ['email','Email','Client',T,'Saved to the client record.',''],
  ['ent','Entity *','Status',EN,'Choose from the list.','Individual'],
  ['reg','Regime / rate','Status',EN,'Individual, HUF, AOP: New or Old (blank = default). Companies and co-operatives: required.','New regime'],
  ['res','Residential status','Status',EN,'Blank = Resident.','Resident'],
  ['age','Age group','Status',EN,'Individuals only. Blank = Below 60.','Below 60'],
  ['aopCo','AOP of companies only','Status',YN,'AOP / BOI only: surcharge capped at 15%.',''],
  ['bm','Business income method','Business',EN,'Blank = worked out from the columns filled.','Regular books'],
  ['bnp','Net profit as per P&L','Business',A,'Regular books. Loss as negative.',2400000],
  ['badd','Add: disallowances','Business',A,'Regular books.',50000],
  ['bless','Less: exempt / allowable items','Business',A,'Regular books.',''],
  ['bdep','Less: depreciation difference','Business',A,'Tax depreciation over book (negative if book is higher).',''],
  ['bloss','Less: b/f business loss','Business',A,'Brought-forward loss or unabsorbed depreciation.',''],
  ['tdig','Turnover — digital (44AD)','Business',A,'Presumptive business: taxed at 6%.',''],
  ['tcash','Turnover — cash (44AD)','Business',A,'Presumptive business: taxed at 8%.',''],
  ['grc','Gross receipts (44ADA)','Business',A,'Presumptive profession: 50%.',''],
  ['gcash','Of which cash (44ADA)','Business',A,'',''],
  ['hv','Heavy vehicles: tonne-months (44AE)','Business',A,'',''],
  ['ov','Other vehicles: vehicle-months (44AE)','Business',A,'',''],
  ['bdecl','Higher income declared','Business',A,'Presumptive only, if above the presumptive figure.',''],
  ['sal','Gross salary','Other income',A,'Individuals. Standard deduction is applied automatically.',''],
  ['hp','House property (net)','Other income',A,'Loss as negative.',''],
  ['os','Other sources (interest etc.)','Other income',A,'',120000],
  ['div','Dividend','Other income',A,'Residents.',''],
  ['nrd','Dividend — non-resident (s. 207)','Other income',A,'Non-residents / foreign companies.',''],
  ['nrr','Royalty / FTS — non-resident','Other income',A,'Non-residents / foreign companies.',''],
  ['stn','STCG — normal rates','Capital gains',A,'',''],
  ['s111','STCG listed equity (20%)','Capital gains',A,'STT paid.',200000],
  ['l112a','LTCG listed equity (12.5%)','Capital gains',A,'Before the ₹1.25 lakh exemption.',''],
  ['l112','Other LTCG (12.5%)','Capital gains',A,'Excluding land / building.',''],
  ['lland','LTCG land / building','Capital gains',A,'',''],
  ['landPre','Land bought before 23-07-2024','Capital gains',YN,'Resident individual / HUF: tax limited to 20% of indexed gain.',''],
  ['lidx','Indexed gain on that land','Capital gains',A,'Needed if the previous column is Yes.',''],
  ['stcl','Short-term capital loss','Capital gains',A,'This year plus brought forward.',''],
  ['ltcl','Long-term capital loss','Capital gains',A,'This year plus brought forward.',''],
  ['win','Winnings / lottery (30%)','Special income',A,'',''],
  ['vda','Virtual digital assets (30%)','Special income',A,'',''],
  ['unx','Unexplained income (s. 195)','Special income',A,'',''],
  ['agri','Agricultural income','Special income',A,'For rate purposes only.',''],
  ['ded','Deductions — old regime / entity','Deductions',A,'Chapter VI-A equivalents.',''],
  ['dedN','Deductions — new regime','Deductions',A,'E.g. employer NPS contribution.',''],
  ['book','Book profit (MAT) / ATI (AMT)','Deductions',A,'Only where MAT / AMT applies.',''],
  ['mrate','MAT / AMT rate %','Deductions',A,'Blank = default rate.',''],
  ['tds','TDS for the year','Credits & payments',A,'',50000],
  ['tcs','TCS for the year','Credits & payments',A,'',''],
  ['rel','Relief / foreign tax credit','Credits & payments',A,'',''],
  ['p1','Advance tax paid up to 15 Jun','Credits & payments',A,'',60000],
  ['p2','Paid 16 Jun – 15 Sep','Credits & payments',A,'',150000],
  ['p3','Paid 16 Sep – 15 Dec','Credits & payments',A,'',''],
  ['p4','Paid 16 Dec – 15 Mar','Credits & payments',A,'',''],
  ['p5','Paid 16 – 31 Mar','Credits & payments',A,'',''],
  ['w2','CG / dividend arising 16 Jun – 15 Sep','Timing',A,'Optional. Rest is treated as arising by 15 June.',''],
  ['w3','CG / dividend arising 16 Sep – 15 Dec','Timing',A,'',''],
  ['w4','CG / dividend arising 16 Dec – 15 Mar','Timing',A,'',''],
  ['w5','CG / dividend arising 16 – 31 Mar','Timing',A,'',''],
  ['sad','Self-assessment payment date','Other',DT,'Blank = 31 July after the year.',''],
  ['label','Version label','Other',T,'Blank = "Bulk upload <date>".',''],
  ['notes','Notes','Other',T,'Saved to the client record.','']
];
const KEYS = new Set(SCHEMA.map(s => s[0]));
const BY = Object.fromEntries(SCHEMA.map(s => [s[0], s]));
const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const LABEL2KEY = Object.fromEntries(SCHEMA.map(s => [norm(s[1].replace('*', '')), s[0]]));
const GROUPS = [...new Set(SCHEMA.map(s => s[2]))];
const GCOL = { 'Client':'0D1B2A', 'Status':'1B2F45', 'Business':'0D1B2A', 'Other income':'1B2F45', 'Capital gains':'0D1B2A', 'Special income':'1B2F45', 'Deductions':'0D1B2A', 'Credits & payments':'1B2F45', 'Timing':'0D1B2A', 'Other':'1B2F45' };
const INDNUM = '[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;##,##0';
const colL = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

function parseAmt(v) {
  if (v == null || v === '') return { ok:true, n:0, blank:true };
  if (typeof v === 'number') return { ok:isFinite(v), n:v };
  let s = String(v).trim().toLowerCase().replace(/[₹,\s]/g, '').replace(/^rs\.?/, '');
  if (!s || s === '-') return { ok:true, n:0, blank:true };
  let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const m = s.match(/^(-?[\d.]+)(cr|crore|crores|l|lakh|lakhs|lac|lacs|k)?$/); if (!m) return { ok:false };
  let n = parseFloat(m[1]); if (!isFinite(n)) return { ok:false };
  const u = m[2] || ''; n = u.startsWith('c') ? n * 1e7 : u.startsWith('l') ? n * 1e5 : u === 'k' ? n * 1e3 : n;
  return { ok:true, n: neg ? -n : n };
}
function cellVal(c) {
  let v = c && c.value !== undefined ? c.value : c;
  if (v && typeof v === 'object' && !(v instanceof Date)) { if ('result' in v) v = v.result; else if (v.richText) v = v.richText.map(x => x.text).join(''); else if ('text' in v) v = v.text; else if (v.error) v = ''; }
  return v;
}
function enumVal(k, v) {
  if (v == null || v === '') return { blank:true };
  const list = k === 'aopCo' || k === 'landPre' ? ENUMS.yn : ENUMS[k]; const n = norm(v);
  if (k === 'aopCo' || k === 'landPre') { if (['yes','y','true','1'].includes(n)) return { v:true }; if (['no','n','false','0'].includes(n)) return { v:false }; return { bad:true }; }
  for (const [l, code] of list) if (norm(l) === n || norm(code) === n) return { v:code };
  const al = ALIAS[k] || {}; if (n in al) return { v:al[n] };
  for (const [l, code] of list) if (n && norm(l).startsWith(n)) return { v:code };
  for (const a of Object.keys(al)) if (n.includes(a) && a.length > 2) return { v:al[a] };
  return { bad:true };
}
function toISODate(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date) return v.getUTCFullYear() + '-' + String(v.getUTCMonth() + 1).padStart(2, '0') + '-' + String(v.getUTCDate()).padStart(2, '0');
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return toISODate(d); }
  const s = String(v).trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return null;
}
const PAN4 = { ind:['P'], huf:['H'], aop:['A','B','J'], firm:['F'], dco:['C'], fco:['C'], la:['L'], coop:['A'] };

/* turn one raw record {key: value} into engine inputs + messages */
function buildRow(raw, src, defaults) {
  const r = { src, raw, inputs:{}, extra:{}, errors:[], warns:[] }, I = r.inputs, cell = k => raw['@' + k] ? ' (' + raw['@' + k] + ')' : '';
  const name = String(raw.cName == null ? '' : raw.cName).trim(); I.cName = name; if (!name) r.errors.push('Client name is missing');
  I.cPan = String(raw.cPan == null ? '' : raw.cPan).trim().toUpperCase();
  for (const k of ['phone','email','label','notes']) r.extra[k] = raw[k] == null ? '' : String(raw[k]).trim();
  for (const k of ['ent','reg','res','age','bm','aopCo','landPre']) { const x = enumVal(k, raw[k]); if (x.bad) r.errors.push(BY[k][1].replace(' *', '') + ' "' + raw[k] + '" not recognised' + cell(k)); else if (!x.blank) I[k] = x.v; }
  if (!I.ent) { if (raw.ent == null || raw.ent === '') r.errors.push('Entity is missing'); }
  const e = I.ent;
  if (e) {
    const ok = E.REG[e].map(x => x[0]);
    if (I.reg && !ok.includes(I.reg)) r.errors.push('Regime / rate "' + raw.reg + '" does not apply to ' + E.ENT[e]);
    if (!I.reg) { if (e === 'dco') r.errors.push('Choose the company rate (25%, 30%, s. 200 or s. 201)'); else if (['ind','huf','aop'].includes(e)) I.reg = defaults.reg || 'new'; else if (e === 'coop') { I.reg = 'nor'; r.warns.push('Co-operative rate not given — normal slab rates used'); } else I.reg = 'flat'; }
    if (I.age && e !== 'ind') I.age = 'b';
    if (I.cPan && /^[A-Z]{5}\d{4}[A-Z]$/.test(I.cPan) && PAN4[e] && !PAN4[e].includes(I.cPan[3])) r.warns.push('PAN 4th letter "' + I.cPan[3] + '" does not match ' + E.ENT[e]);
  }
  if (I.cPan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(I.cPan)) r.warns.push('PAN "' + I.cPan + '" is not in the AAAAA9999A format');
  if (!I.res) I.res = e === 'fco' ? 'nr' : (defaults.res || 'r');
  if (!I.age) I.age = 'b';
  const NEG = new Set(['hp','bnp','bdep']);
  for (const [k, , , t] of SCHEMA) {
    if (t !== A) continue; const p = parseAmt(raw[k]);
    if (!p.ok) { r.errors.push(BY[k][1] + ': "' + raw[k] + '" is not an amount' + cell(k)); continue; }
    if (p.n < 0 && !NEG.has(k)) { r.errors.push(BY[k][1] + ' cannot be negative' + cell(k)); continue; }
    I[k] = p.n;
  }
  const sd = toISODate(raw.sad); if (sd === null) r.errors.push('Self-assessment date "' + raw.sad + '" not understood (use DD-MM-YYYY)'); else if (sd) I.sad = sd;
  if (!I.bm) { I.bm = (I.bnp || I.badd || I.bless || I.bdep || I.bloss) ? 'reg' : (I.tdig || I.tcash) ? 'ad' : I.grc ? 'ada' : (I.hv || I.ov) ? 'ae' : 'none'; }
  const bmFields = { reg:['bnp','badd','bless','bdep','bloss'], ad:['tdig','tcash'], ada:['grc','gcash'], ae:['hv','ov'] };
  for (const [m, fs] of Object.entries(bmFields)) if (m !== I.bm && fs.some(k => I[k])) r.warns.push('Business figures for another method are filled but ignored (method: ' + ENUMS.bm.find(x => x[1] === I.bm)[0] + ')');
  if (I.landPre && !I.lidx) r.warns.push('"Land bought before 23-07-2024" is Yes but the indexed gain is blank');
  if (e && e !== 'ind' && I.sal) r.warns.push('Salary is ignored for ' + E.ENT[e]);
  if (e && !['ind','huf','aop'].includes(e) && I.agri) r.warns.push('Agricultural income is used only for individuals, HUFs and AOPs');
  I.assume = defaults.assume !== false;
  return r;
}

/* ---------- reading files ---------- */
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}
function headerMap(cells) { const m = {}; let hits = 0; cells.forEach((v, i) => { const s = String(v == null ? '' : v).trim(); const k = KEYS.has(s) ? s : LABEL2KEY[norm(s.replace('*', ''))]; if (k && !(k in m)) { m[k] = i; hits++; } }); return { m, hits }; }
function rowsFromGrid(grid, src, defaults, colName) {
  let hi = -1, map = null, best = 0;
  for (let i = 0; i < Math.min(grid.length, 12); i++) { const h = headerMap(grid[i] || []); if (h.hits > best && 'cName' in h.m) { best = h.hits; hi = i; map = h.m; } }
  if (hi < 0) return { rows:[], note:src + ': no header row with a "Client name" column was found.' };
  // prefer the key row when both label and key rows exist
  if (grid[hi + 1]) { const h2 = headerMap(grid[hi + 1]); if (h2.hits >= best && 'cName' in h2.m) { hi = hi + 1; map = h2.m; } }
  const out = [];
  for (let i = hi + 1; i < grid.length; i++) {
    const g = grid[i] || []; if (!g.some(v => v !== null && v !== undefined && String(v).trim() !== '')) continue;
    const raw = {}; for (const [k, c] of Object.entries(map)) { raw[k] = g[c]; raw['@' + k] = colName ? colName(c, i) : ''; }
    out.push(buildRow(raw, src + ' · row ' + (i + 1), defaults));
  }
  const unknown = (grid[hi] || []).map(x => String(x == null ? '' : x).trim()).filter(s => s && !KEYS.has(s) && !LABEL2KEY[norm(s.replace('*', ''))]);
  return { rows:out, note: unknown.length ? src + ': ignored unknown column(s): ' + unknown.slice(0, 6).join(', ') + (unknown.length > 6 ? '…' : '') : '' };
}

/* Minimal, tolerant .xlsx value reader (JSZip + DOMParser): sheet name -> grid of values. */
async function readXlsx(buf) {
  const zip = await G.JSZip.loadAsync(buf), X = t => new DOMParser().parseFromString(t, 'application/xml');
  const txt = async p => { const f = zip.file(p) || zip.file(p.replace(/^\//, '')); return f ? f.async('string') : null; };
  const tags = (n, name) => [...n.getElementsByTagName(name)].concat(n.getElementsByTagNameNS ? [...n.getElementsByTagNameNS('*', name)].filter(e => e.prefix) : []);
  const ss = []; const sx = await txt('xl/sharedStrings.xml');
  if (sx) for (const si of tags(X(sx), 'si')) ss.push(tags(si, 't').map(t => t.textContent).join(''));
  const wb = X(await txt('xl/workbook.xml')), rels = X(await txt('xl/_rels/workbook.xml.rels') || '<r/>');
  const target = {}; for (const r of tags(rels, 'Relationship')) target[r.getAttribute('Id')] = r.getAttribute('Target');
  const out = {};
  for (const sh of tags(wb, 'sheet')) {
    const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    let t = target[rid]; if (!t) continue; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    const xml = await txt(t); if (!xml) continue; const grid = [];
    for (const c of tags(X(xml), 'c')) {
      const ref = c.getAttribute('r') || ''; const m = ref.match(/^([A-Z]+)(\d+)$/); if (!m) continue;
      let col = 0; for (const ch of m[1]) col = col * 26 + ch.charCodeAt(0) - 64; col--; const row = +m[2] - 1;
      const ty = c.getAttribute('t'), vEl = tags(c, 'v')[0]; let v = vEl ? vEl.textContent : null;
      if (ty === 's') v = ss[+v]; else if (ty === 'inlineStr') v = tags(c, 't').map(x => x.textContent).join(''); else if (ty === 'b') v = v === '1'; else if (ty === 'str' || ty === 'e') v = ty === 'e' ? '' : v; else if (v != null && v !== '') v = +v;
      (grid[row] = grid[row] || [])[col] = v;
    }
    out[sh.getAttribute('name')] = grid;
  }
  return out;
}

async function parseFile(file, defaults) {
  const name = file.name, ext = name.split('.').pop().toLowerCase();
  if (ext === 'csv' || ext === 'txt') { const t = await file.text(); return rowsFromGrid(parseCSV(t.replace(/^﻿/, '')), name, defaults); }
  if (ext !== 'xlsx') return { rows:[], note:name + ': only .xlsx and .csv files can be read (save .xls files as .xlsx first).' };
  const books = await readXlsx(await file.arrayBuffer());
  const q = books['Questionnaire'];
  if (q) {
    const raw = {}; let n = 0;
    q.forEach((row, ri) => { const key = String((row || [])[4] == null ? '' : row[4]).trim(); if (KEYS.has(key)) { raw[key] = row[2]; raw['@' + key] = 'C' + (ri + 1); n++; } });
    if (n) return { rows:[buildRow(raw, name + ' · questionnaire', defaults)], note:'' };
  }
  const names = books['Clients'] ? ['Clients'] : Object.keys(books).filter(s => !['Instructions','Example','Lists','Questionnaire'].includes(s));
  let rows = [], notes = [];
  for (const sn of names) {
    const r = rowsFromGrid(books[sn], name + (names.length > 1 || sn !== 'Clients' ? ' · ' + sn : ''), defaults, (c, i) => colL(c) + (i + 1));
    rows = rows.concat(r.rows); if (r.note && (names.length === 1 || r.rows.length)) notes.push(r.note);
  }
  if (!rows.length && !notes.length) notes.push(name + ': no client rows found.');
  return { rows, note:notes.join(' ') };
}
async function parseFiles(files, defaults) {
  let rows = [], notes = [];
  for (const f of files) { try { const r = await parseFile(f, defaults); rows = rows.concat(r.rows); if (r.note) notes.push(r.note); } catch (e) { notes.push(f.name + ': could not be read (' + (e.message || e) + ').'); } }
  const seen = {}; for (const r of rows) { const k = (r.inputs.cName || '').toLowerCase() + '|' + r.inputs.cPan; if (seen[k]) { r.warns.push('Same client also appears in ' + seen[k]); } else seen[k] = r.src; }
  return { rows, notes };
}

/* ---------- templates ---------- */
function style(ws, SET) {
  const pri = (SET.theme.pri || '#0d1b2a').replace('#', '').toUpperCase(), acc = (SET.theme.acc || '#c9a84c').replace('#', '').toUpperCase();
  return { pri, acc, head:{ type:'pattern', pattern:'solid', fgColor:{ argb:'FF' + pri } }, light:{ type:'pattern', pattern:'solid', fgColor:{ argb:'FFF6F1E4' } } };
}
function listsSheet(wb) {
  const L = wb.addWorksheet('Lists', { state:'veryHidden' }); const ref = {};
  Object.entries(ENUMS).forEach(([k, list], i) => { const c = colL(i); L.getCell(c + '1').value = k; list.forEach(([l], j) => { L.getCell(c + (j + 2)).value = l; }); ref[k] = `Lists!$${c}$2:$${c}$${list.length + 1}`; });
  return ref;
}
function validate(ws, addr, k, ref) {
  const key = (k === 'aopCo' || k === 'landPre') ? 'yn' : k;
  if (ref[key]) ws.getCell(addr).dataValidation = { type:'list', allowBlank:true, formulae:[ref[key]], showErrorMessage:true, errorStyle:'warning', errorTitle:'Choose from the list', error:'Pick a value from the drop-down list.' };
}
async function bulkTemplate(SET, year) {
  const wb = new G.ExcelJS.Workbook(); wb.creator = SET.firm.name; wb.created = new Date();
  const S = style(null, SET), yr = year + '-' + String(year + 1).slice(2);
  const ins = wb.addWorksheet('Instructions', { views:[{ showGridLines:false }] });
  ins.columns = [{ width:4 }, { width:34 }, { width:22 }, { width:70 }, { width:22 }];
  ins.getCell('B2').value = SET.firm.name; ins.getCell('B2').font = { name:'Georgia', size:16, bold:true, color:{ argb:'FF' + S.pri } };
  ins.getCell('B3').value = 'Advance tax — bulk input template · Tax Year ' + yr; ins.getCell('B3').font = { size:12, color:{ argb:'FF5D6877' } };
  const steps = ['Fill one row per client in the "Clients" sheet, starting at row 4. Do not change rows 1–3.', 'Columns marked * are required. Leave any other cell blank if nil.', 'Amounts can be typed as numbers (2400000) or short forms (24L, 1.5Cr, 50k).', 'Use the drop-down lists for entity, regime, residential status, age group, business method and Yes/No columns.', 'See the "Example" sheet for three filled rows. Rows in that sheet are not imported.', 'In Advance Tax Studio, open Bulk, upload this file (several files can be uploaded together) and click Calculate all.'];
  steps.forEach((s, i) => { const r = 5 + i; ins.getCell('B' + r).value = (i + 1) + '.'; ins.getCell('B' + r).alignment = { horizontal:'right', vertical:'top' }; ins.mergeCells(`C${r}:E${r}`); ins.getCell('C' + r).value = s; ins.getCell('C' + r).alignment = { wrapText:true, vertical:'top' }; ins.getRow(r).height = 30; });
  let r0 = 13; ['Column','Group','What to enter'].forEach((h, i) => { const c = ins.getCell(r0, 2 + i); c.value = h; c.font = { bold:true, color:{ argb:'FFFFFFFF' } }; c.fill = S.head; });
  SCHEMA.forEach(([k, l, g, t, help], i) => { const r = r0 + 1 + i; ins.getCell(r, 2).value = l; ins.getCell(r, 3).value = g; ins.getCell(r, 4).value = help + (t === EN ? (help ? ' ' : '') + 'Options: ' + ENUMS[k].map(x => x[0]).join(' | ') : '') + (t === YN ? ' Yes or No.' : ''); ins.getCell(r, 4).alignment = { wrapText:true, vertical:'top' }; if (i % 2) [2, 3, 4].forEach(c => { ins.getCell(r, c).fill = S.light; }); });
  const ref = listsSheet(wb);
  const mk = (name, rowsN, examples) => {
    const ws = wb.addWorksheet(name, { views:[{ state:'frozen', xSplit:2, ySplit:3 }] });
    ws.columns = SCHEMA.map(([k, , , t]) => ({ key:k, width: k === 'cName' ? 28 : k === 'notes' ? 30 : t === A ? 16 : t === EN ? 24 : 16 }));
    let start = 0;
    GROUPS.forEach(g => { const n = SCHEMA.filter(s => s[2] === g).length; const a = colL(start) + '1', b = colL(start + n - 1) + '1'; if (n > 1) ws.mergeCells(a + ':' + b); const c = ws.getCell(a); c.value = g; c.font = { bold:true, color:{ argb:'FF' + S.acc } }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF' + GCOL[g] } }; c.alignment = { horizontal:'center' }; start += n; });
    SCHEMA.forEach(([k, l, , t, help], i) => { const c = ws.getCell(2, i + 1); c.value = l; c.font = { bold:true, color:{ argb:'FF0D1B2A' } }; c.fill = S.light; c.alignment = { wrapText:true, vertical:'middle' }; c.border = { bottom:{ style:'thin', color:{ argb:'FF' + S.acc } } }; if (help) c.note = help;
      const kc = ws.getCell(3, i + 1); kc.value = k; kc.font = { size:8, italic:true, color:{ argb:'FF9AA5B1' } }; });
    ws.getRow(2).height = 46; ws.getRow(3).height = 13;
    SCHEMA.forEach(([k, , , t], i) => { const col = ws.getColumn(i + 1); if (t === A) col.numFmt = INDNUM; if (t === DT) col.numFmt = 'dd-mm-yyyy';
      if (t === EN || t === YN) for (let r = 4; r < 4 + rowsN; r++) validate(ws, colL(i) + r, k, ref); });
    (examples || []).forEach((ex, j) => { SCHEMA.forEach(([k], i) => { if (ex[k] !== undefined && ex[k] !== '') ws.getCell(4 + j, i + 1).value = ex[k]; }); });
    return ws;
  };
  mk('Clients', 300);
  const exs = [
    Object.fromEntries(SCHEMA.map(s => [s[0], s[5]])),
    { cName:'Lakshmi Krishnan', cPan:'AKLPK4321M', ent:'Individual', reg:'Old regime', res:'Resident', age:'60 to 79', sal:1550000, hp:-300000, ded:150000, tds:180000 },
    { cName:'Arun Agencies Pvt Ltd', cPan:'AACCA9876F', ent:'Domestic company', reg:'Section 200 (22%)', bm:'Regular books', bnp:12500000, badd:400000, tds:300000, p1:400000, p2:1000000 }
  ];
  const ex = mk('Example', 3, exs); ex.getCell('A1').note = 'Rows in this sheet are NOT imported.';
  wb.views = [{ activeTab:1 }];
  return new Blob([await wb.xlsx.writeBuffer()], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
async function questionnaire(SET, year) {
  const wb = new G.ExcelJS.Workbook(); wb.creator = SET.firm.name; const S = style(null, SET), yr = year + '-' + String(year + 1).slice(2);
  const ref = listsSheet(wb);
  const ws = wb.addWorksheet('Questionnaire', { views:[{ showGridLines:false, state:'frozen', ySplit:6 }] });
  ws.columns = [{ width:20 }, { width:44 }, { width:26 }, { width:58 }, { width:6, hidden:true }];
  ws.mergeCells('A1:D1'); ws.getCell('A1').value = SET.firm.name; ws.getCell('A1').font = { name:'Georgia', size:16, bold:true, color:{ argb:'FF' + S.acc } }; ws.getCell('A1').fill = S.head; ws.getRow(1).height = 30; ws.getCell('A1').alignment = { vertical:'middle', indent:1 };
  ws.mergeCells('A2:D2'); ws.getCell('A2').value = [SET.firm.sub, SET.firm.addr].filter(Boolean).join(' · '); ws.getCell('A2').font = { size:9, color:{ argb:'FFDDE3EA' } }; ws.getCell('A2').fill = S.head; ws.getCell('A2').alignment = { indent:1 };
  ws.mergeCells('A3:D3'); ws.getCell('A3').value = 'Information for advance tax — Tax Year ' + yr + ' (April ' + year + ' to March ' + (year + 1) + ')'; ws.getCell('A3').font = { bold:true, size:12, color:{ argb:'FF' + S.pri } }; ws.getRow(3).height = 24; ws.getCell('A3').alignment = { vertical:'bottom' };
  ws.mergeCells('A4:D4'); ws.getCell('A4').value = 'Please fill the yellow column with your best estimate for the full year. Leave blank if not applicable. Amounts in rupees.'; ws.getCell('A4').font = { size:10, italic:true, color:{ argb:'FF5D6877' } };
  ['Section','Particulars','Your answer','Notes'].forEach((h, i) => { const c = ws.getCell(6, i + 1); c.value = h; c.font = { bold:true, color:{ argb:'FFFFFFFF' } }; c.fill = S.head; });
  let r = 7, last = '';
  for (const [k, l, g, t, help] of SCHEMA) {
    if (k === 'label') continue;
    ws.getCell(r, 1).value = g === last ? '' : g; if (g !== last) ws.getCell(r, 1).font = { bold:true, color:{ argb:'FF' + S.pri } }; last = g;
    ws.getCell(r, 2).value = l; ws.getCell(r, 4).value = help + (t === EN ? (help ? ' ' : '') + 'Choose from the list.' : t === YN ? ' Yes or No.' : ''); ws.getCell(r, 4).font = { size:9, color:{ argb:'FF5D6877' } }; ws.getCell(r, 4).alignment = { wrapText:true, vertical:'top' };
    const a = ws.getCell(r, 3); a.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFFFF8DC' } }; a.border = { top:{ style:'thin', color:{ argb:'FFE8E0CC' } }, bottom:{ style:'thin', color:{ argb:'FFE8E0CC' } }, left:{ style:'thin', color:{ argb:'FFE8E0CC' } }, right:{ style:'thin', color:{ argb:'FFE8E0CC' } } };
    if (t === A) a.numFmt = INDNUM; if (t === DT) a.numFmt = 'dd-mm-yyyy'; if (t === EN || t === YN) validate(ws, 'C' + r, k, ref);
    ws.getCell(r, 5).value = k; r++;
  }
  return new Blob([await wb.xlsx.writeBuffer()], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- results workbook ---------- */
async function resultsWorkbook(results, SET, C) {
  const wb = new G.ExcelJS.Workbook(); wb.creator = SET.firm.name; const S = style(null, SET);
  const ws = wb.addWorksheet('Results', { views:[{ state:'frozen', xSplit:2, ySplit:3 }] });
  const yr = C.year + '-' + String(C.year + 1).slice(2);
  const sch = E.schedule(C).map(s => s.l);
  const cols = [['Client',28],['PAN',13],['Entity',20],['Regime / rate',22],['Total income',15],['Tax liability',15],['TDS + TCS + relief',15],['Net advance tax',15]].concat(sch.map(l => ['Cumulative due ' + l, 15]), sch.map(l => ['Payable by ' + l, 15]), [['Interest u/s 425',13],['Interest u/s 424',13],['Tax — new regime',15],['Tax — old regime',15],['Lower under',14],['Warnings',50],['Source',40]]);
  ws.mergeCells(1, 1, 1, cols.length); ws.getCell('A1').value = SET.firm.name + ' — Advance tax, Tax Year ' + yr + ' — bulk results ' + new Date().toLocaleDateString('en-IN'); ws.getCell('A1').font = { bold:true, size:13, color:{ argb:'FF' + S.acc } }; ws.getCell('A1').fill = S.head; ws.getRow(1).height = 24;
  cols.forEach(([h, w], i) => { const c = ws.getCell(3, i + 1); c.value = h; c.font = { bold:true }; c.fill = S.light; c.alignment = { wrapText:true, vertical:'middle' }; ws.getColumn(i + 1).width = w; });
  ws.getRow(3).height = 40;
  let r = 4; const moneyCols = [];
  for (const x of results) {
    const o = x.o, v = o.v, rowsBy = l => o.rows.find(q => q.l === l);
    const vals = [v.cName, v.cPan, E.ENT[v.ent], (E.REG[v.ent].find(q => q[0] === v.reg) || [, ''])[1], o.TI, o.gross, v.tds + v.tcs + v.rel, o.net]
      .concat(sch.map(l => { const q = rowsBy(l); return o.liable && q ? q.due : 0; }), sch.map(l => { const q = rowsBy(l); return o.liable && q ? q.payNow : 0; }),
        [o.i425, o.i424, o.cmp ? o.cmp.new.gross : '', o.cmp ? o.cmp.old.gross : '', o.cmp ? (o.cmp.new.gross < o.cmp.old.gross ? 'New' : o.cmp.new.gross > o.cmp.old.gross ? 'Old' : 'Same') : '', x.row.warns.join('; '), x.row.src]);
    vals.forEach((val, i) => { ws.getCell(r, i + 1).value = val; }); r++;
  }
  for (let i = 5; i <= 8 + sch.length * 2 + 4; i++) { if (i === 8 + sch.length * 2 + 5) continue; ws.getColumn(i).numFmt = INDNUM; moneyCols.push(i); }
  const tr = r; ws.getCell(tr, 1).value = 'Total (' + results.length + ' clients)'; ws.getCell(tr, 1).font = { bold:true };
  for (const i of moneyCols) { if (i > 8 + sch.length * 2 + 2) continue; const L = colL(i - 1); ws.getCell(tr, i).value = { formula:`SUM(${L}4:${L}${tr - 1})` }; ws.getCell(tr, i).font = { bold:true }; ws.getCell(tr, i).border = { top:{ style:'medium', color:{ argb:'FF' + S.acc } } }; }
  ws.autoFilter = { from:{ row:3, column:1 }, to:{ row:3, column:cols.length } };
  return new Blob([await wb.xlsx.writeBuffer()], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

G.Bulk = { SCHEMA, ENUMS, parseFiles, parseCSV, buildRow, bulkTemplate, questionnaire, resultsWorkbook, parseAmt };
})(window);
