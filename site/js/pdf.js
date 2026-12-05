/* Client PDF report — every part controlled by Settings > PDF report / Firm / Appearance. */
(function (G) {
'use strict';
let FONTS = null; // {inter, interB, play} base64 or false
async function b64(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('font ' + r.status);
  const u8 = new Uint8Array(await r.arrayBuffer()); let s = ''; const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s);
}
async function loadFonts() {
  if (FONTS !== null) return FONTS;
  try { FONTS = { inter: await b64('fonts/Inter_400Regular.ttf'), interB: await b64('fonts/Inter_600SemiBold.ttf'), play: await b64('fonts/PlayfairDisplay_700Bold.ttf') }; }
  catch (e) { FONTS = false; }
  return FONTS;
}
const rgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = parseInt(m ? m[1] : '0d1b2a', 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
async function toPng(dataUrl) {
  if (/^data:image\/(png|jpe?g)/i.test(dataUrl)) return dataUrl;
  return new Promise((res) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); res(c.toDataURL('image/png')); }; im.onerror = () => res(null); im.src = dataUrl; });
}
function imgSize(dataUrl) { return new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([1, 1]); im.src = dataUrl; }); }

async function build(o, SET, H) {
  const { jsPDF } = G.jspdf; const P = SET.pdf, Fm = SET.firm, T = SET.theme, S = P.sections || {}, C = o.C, v = o.v;
  const doc = new jsPDF({ unit:'pt', format:P.paper || 'a4' });
  const f = await loadFonts(); const ok = !!f;
  if (ok) { doc.addFileToVFS('Inter.ttf', f.inter); doc.addFont('Inter.ttf', 'Inter', 'normal'); doc.addFileToVFS('InterB.ttf', f.interB); doc.addFont('InterB.ttf', 'Inter', 'bold'); doc.addFileToVFS('Play.ttf', f.play); doc.addFont('Play.ttf', 'Play', 'bold'); }
  const BODY = ok ? 'Inter' : 'helvetica', HEAD = ok ? 'Play' : 'times';
  const money = x => { const s = G.Engine.inr(x); return ok ? s : s.replace('₹', 'Rs. '); };
  const txt = s => ok ? String(s) : String(s).replace(/₹/g, 'Rs. ').replace(/[–—]/g, '-').replace(/[^\x00-\xFF]/g, '');
  const W = doc.internal.pageSize.getWidth(), Hh = doc.internal.pageSize.getHeight(), M = 42;
  const PRI = rgb(T.pri), ACC = rgb(T.acc), PAPER = mix(rgb(T.paper), [255,255,255], .35), INK = [22,32,45], MUT = [96,106,120], LINE = mix(ACC, [255,255,255], .72);
  const yr = C.year + '-' + String(C.year + 1).slice(2);
  let y = 0;

  /* letterhead */
  const logo = Fm.logo && Fm.showLogo ? await toPng(Fm.logo) : null;
  const lines2 = [[Fm.sub, Fm.frn, Fm.tag].filter(Boolean).join('   |   '), Fm.addr, [Fm.phone, Fm.email, Fm.web].filter(Boolean).join('   |   ')].filter(Boolean);
  if (P.header === 'none') y = 96;
  else {
    const band = P.header !== 'plain', hgt = 30 + 13 * lines2.length + 22;
    if (band) { doc.setFillColor(...PRI); doc.rect(0, 0, W, hgt, 'F'); doc.setFillColor(...ACC); doc.rect(0, hgt, W, 3, 'F'); }
    let x = M;
    if (logo) { const [iw, ih] = await imgSize(logo); const h = Math.min(hgt - 26, 50), w = Math.min(130, h * iw / ih); if (band) { doc.setFillColor(255,255,255); doc.roundedRect(M - 4, (hgt - h) / 2 - 4, w + 8, h + 8, 4, 4, 'F'); } doc.addImage(logo, logo.includes('image/png') ? 'PNG' : 'JPEG', M, (hgt - h) / 2, w, h); x = M + w + 18; }
    doc.setFont(HEAD, 'bold'); doc.setFontSize(19); doc.setTextColor(...(band ? ACC : PRI)); doc.text(txt(Fm.name), x, 36);
    doc.setFont(BODY, 'normal'); doc.setFontSize(8.3); doc.setTextColor(...(band ? [222,228,236] : MUT));
    lines2.forEach((l, i) => doc.text(txt(l), x, 53 + i * 13));
    if (!band) { doc.setDrawColor(...ACC); doc.setLineWidth(1.2); doc.line(M, hgt, W - M, hgt); }
    y = hgt + 3;
  }
  /* title */
  y += 30; doc.setFont(HEAD, 'bold'); doc.setFontSize(17); doc.setTextColor(...PRI); doc.text(txt((P.title || 'Computation of Advance Tax') + ' — Tax Year ' + yr), M, y);
  y += 15; doc.setFont(BODY, 'normal'); doc.setFontSize(8.6); doc.setTextColor(...MUT);
  const today = new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
  doc.text(txt(`Financial Year ${yr} (Assessment Year ${C.year + 1}-${String(C.year + 2).slice(2)})   |   Income-tax Act, 2025   |   Prepared on ${today}${H.label ? '   |   ' + H.label : ''}`), M, y);
  if (SET.preparer.showOnPdf && SET.preparer.name) { y += 12; doc.text(txt('Prepared by ' + SET.preparer.name + (SET.preparer.designation ? ', ' + SET.preparer.designation : '')), M, y); }

  /* summary */
  if (S.summary !== false) {
    y += 16; const bh = 64; doc.setFillColor(...PAPER); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(M, y, W - 2 * M, bh, 6, 6, 'FD'); doc.setFillColor(...ACC); doc.rect(M, y + 8, 3, bh - 16, 'F');
    doc.setFont(BODY, 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text(txt('Net tax payable as advance tax'), M + 18, y + 20);
    doc.setFont(HEAD, 'bold'); doc.setFontSize(24); doc.setTextColor(...PRI); doc.text(money(o.net), M + 18, y + 48);
    const rx = W / 2 + 10; doc.setFont(BODY, 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT);
    if (o.next) { const p = H.nextPayable(o); doc.text(txt('Next instalment due ' + o.next.l), rx, y + 20); doc.setFont(BODY, 'bold'); doc.setFontSize(14); doc.setTextColor(...INK); doc.text(p ? money(p) : txt('Already covered'), rx, y + 40); doc.setFont(BODY, 'normal'); doc.setFontSize(8.2); doc.setTextColor(...MUT); doc.text(txt('Cumulative due by that date: ' + money(o.next.due)), rx, y + 54); }
    else { doc.text(txt(o.liable ? 'All instalment dates have passed' : 'Advance tax'), rx, y + 20); doc.setFont(BODY, 'bold'); doc.setFontSize(12); doc.setTextColor(...INK); doc.text(txt(o.liable ? 'Pay balance as self-assessment tax' : o.seniorEx ? 'Not required (senior citizen, no business income)' : 'Not required (below ' + money(C.adv.threshold) + ')'), rx, y + 42); }
    y += bh;
  }

  const headS = { fillColor:PRI, textColor:255, fontStyle:'bold', fontSize:8.6, font:BODY, cellPadding:{ top:6, bottom:6, left:7, right:7 } };
  const bodyS = { font:BODY, fontSize:8.8, textColor:INK, cellPadding:{ top:5, bottom:5, left:7, right:7 }, lineColor:LINE, lineWidth:.5, overflow:'linebreak' };
  const sec = (t) => { if (y > Hh - 120) { doc.addPage(); y = 50; } y += 26; doc.setFont(HEAD, 'bold'); doc.setFontSize(12.5); doc.setTextColor(...PRI); doc.text(txt(t), M, y); doc.setDrawColor(...ACC); doc.setLineWidth(1.4); doc.line(M, y + 5, M + 28, y + 5); y += 12; };
  const table = (head, body, cs, cls) => { doc.autoTable({ startY:y, head:[head.map(txt)], body:body.map(r => r.map(c => txt(c))), theme:'grid', headStyles:headS, styles:bodyS, alternateRowStyles:{ fillColor:mix(PAPER, [255,255,255], .45) }, columnStyles:cs || { 1:{ halign:'right', cellWidth:118 } }, margin:{ left:M, right:M, top:48, bottom:46 },
    didParseCell:d => { if (d.section === 'body' && cls) { const c = cls[d.row.index]; if (c === 'tot') { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = mix(ACC, [255,255,255], .78); } else if (c === 'sub') d.cell.styles.fontStyle = 'bold'; else if (c === 'ind') { d.cell.styles.textColor = MUT; d.cell.styles.fontSize = 8.2; if (d.column.index === 0) d.cell.styles.cellPadding = { top:4, bottom:4, left:20, right:7 }; } } } }); y = doc.lastAutoTable.finalY; };
  const money2 = rows => { const cls = rows.map(r => r[3] || ''); return [rows.map(([l, x, n]) => [l + (n ? '\n' + n : ''), money(x)]), cls]; };
  let L = 0; const letter = () => String.fromCharCode(65 + L++) + '. ';

  if (S.client !== false) { sec(letter() + 'Assessee'); table(['Particulars', 'Details'], [['Name', v.cName || '—'], ['PAN', v.cPan || '—'], ['Status', G.Engine.ENT[v.ent] + (['ind','huf','aop'].includes(v.ent) ? ' (' + (v.res === 'r' ? 'Resident' : 'Non-resident') + ')' : '')], ['Basis of tax', o.P.desc + (o.bus.basis ? '; business income: ' + o.bus.basis : '')]], { 0:{ cellWidth:130, fontStyle:'bold' } }); }
  if (S.income !== false) { const [b, c] = money2(H.incRows(o)); sec(letter() + 'Computation of total income'); table(['Particulars', 'Amount'], b, null, c); }
  if (S.tax !== false) { const [b, c] = money2(H.taxRows(o)); sec(letter() + 'Computation of tax'); table(['Particulars', 'Amount'], b, null, c); }
  if (S.comparison !== false && o.cmp) {
    const n = o.cmp.new, d = o.cmp.old, diff = d.gross - n.gross;
    sec(letter() + 'New and old tax regimes compared');
    table(['Particulars', 'New regime (s. 202)', 'Old regime'], [['Total income', money(n.TI), money(d.TI)], ['Tax liability', money(n.gross), money(d.gross)], ['Net payable after TDS / TCS', money(n.net), money(d.net)], ['Lower tax', diff > 0 ? 'Saves ' + money(diff) : diff === 0 ? 'Same' : '—', diff < 0 ? 'Saves ' + money(-diff) : diff === 0 ? 'Same' : '—']], { 1:{ halign:'right', cellWidth:130 }, 2:{ halign:'right', cellWidth:130 } }, ['', 'sub', '', 'tot']);
  }
  if (S.schedule !== false && o.liable) {
    sec(letter() + 'Advance tax instalments'); const ex = o.rows.some(r => r.excl);
    const head = ['Due date', 'Cum. %'].concat(ex ? ['Later CG tax excl.'] : [], ['Cumulative due', 'Paid to date', 'Payable by due date'], S.interest !== false ? ['Int. u/s 425'] : []);
    const body = o.rows.map(r => [r.l, (Math.round(r.p * 1000) / 10) + '%'].concat(ex ? [money(r.excl)] : [], [money(r.due), money(r.cumAct), money(r.payNow)], S.interest !== false ? [money(r.intr)] : []));
    const cs = {}; for (let i = 1; i < head.length; i++) cs[i] = { halign:'right' }; cs[head.indexOf('Payable by due date')].fontStyle = 'bold';
    table(head, body, cs);
    if (o.v.pres) { y += 12; doc.setFont(BODY, 'normal'); doc.setFontSize(8.2); doc.setTextColor(...MUT); doc.text(txt('Presumptive taxation: the full advance tax is due by 15 March in one instalment.'), M, y); }
  }
  if (S.interest !== false && o.liable) { sec(letter() + 'Interest estimate'); table(['Interest', 'Amount'], [['Section 425 — deferment of instalments', money(o.i425)], ['Section 424 — if less than 90% paid (' + o.mo424 + ' month(s) to ' + (v.sad ? v.sad.split('-').reverse().join('-') : '31-07-' + (C.year + 1)) + ')', money(o.i424)], ['Total estimated interest', money(o.i425 + o.i424)]], null, ['', '', 'tot']); }
  if (!o.liable && S.schedule !== false) { sec(letter() + 'Advance tax'); doc.setFont(BODY, 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK); y += 6; doc.text(txt(o.seniorEx ? 'Not liable to advance tax: resident senior citizen without business or professional income.' : 'Not liable to advance tax: net tax payable is below ' + money(C.adv.threshold) + '.'), M, y); y += 4; }
  const para = (t, size, col) => { doc.setFont(BODY, 'normal'); doc.setFontSize(size); doc.setTextColor(...col); const ls = doc.splitTextToSize(txt(t), W - 2 * M - 14); if (y + ls.length * size * 1.35 > Hh - 50) { doc.addPage(); y = 50; } doc.setFillColor(...ACC); doc.circle(M + 3, y + 7 - size * .35, 1.6, 'F'); doc.text(ls, M + 12, y + 7); y += ls.length * size * 1.35 + 4; };
  if (S.pay !== false && P.howToPay) { sec('How to pay'); y += 2; P.howToPay.split('\n').filter(s => s.trim()).forEach(l => para(H.fillTpl(l, o), 8.8, [40,50,62])); }
  if (S.notes !== false) { sec('Notes'); y += 2; H.noteList(o).concat(P.disclaimer ? [P.disclaimer] : []).forEach(n => para(n, 7.9, [80,90,102])); }
  if (S.signature) { if (y > Hh - 130) { doc.addPage(); y = 50; } y += 34; doc.setFont(BODY, 'bold'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(txt(H.fillTpl(P.signText || 'For {firm}', o)), W - M, y, { align:'right' }); y += 46; doc.setDrawColor(...MUT); doc.setLineWidth(.6); doc.line(W - M - 170, y, W - M, y); y += 13; doc.setFont(BODY, 'normal'); doc.setFontSize(8.6); doc.setTextColor(...MUT);
    const nm = SET.preparer.showOnPdf && SET.preparer.name ? SET.preparer.name + (SET.preparer.designation ? ', ' + SET.preparer.designation : '') : 'Authorised signatory'; doc.text(txt(nm), W - M, y, { align:'right' }); }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setDrawColor(...ACC); doc.setLineWidth(.8); doc.line(M, Hh - 32, W - M, Hh - 32); doc.setFont(BODY, 'normal'); doc.setFontSize(7.4); doc.setTextColor(...MUT); doc.text(txt([Fm.name, P.footer, 'Tax Year ' + yr].filter(Boolean).join('   |   ')), M, Hh - 19); doc.text('Page ' + i + ' of ' + pages, W - M, Hh - 19, { align:'right' }); }
  return doc;
}
G.Report = { build, loadFonts };
})(window);
