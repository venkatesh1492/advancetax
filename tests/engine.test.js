const E=require(require('path').join(__dirname, '../site/js/engine.js'))||globalThis.Engine;const Engine=globalThis.Engine;
const V=o=>Object.assign({ent:'ind',reg:'new',res:'r',age:'b',aopCo:false,landPre:false,bm:'none',assume:false,sad:'2027-07-31'},o);
const TODAY=new Date(2026,11,4);let fails=0;
const CASES = [
 // Individual, new regime: sal 18L -> 17.25L, os 1.2L -> N 18.45L; slab 1,69,000; 111A 1.5L@20% 30,000; 112A (3L-1.25L)@12.5% 21,875; cess -> 2,29,710
 ['new basic + special CG', V({sal:1800000, os:120000, s111:150000, l112a:300000}), ({gross:229710})],
 // s.200 company 5 Cr: 1.1 Cr + 10% sc + 4% cess
 ['company s200', V({ent:'dco', reg:'s200', bm:'reg', bnp:5e7}), ({gross:12584000})],
 // Firm 1.05 Cr: 31.5L + 12% sc 3.78L - MR 28,000 + cess 1.4L = 36.4L
 ['firm marginal relief', V({ent:'firm', reg:'flat', bm:'reg', bnp:1e7, badd:8e5, bless:3e5}), ({gross:3640000})],
 // Old regime 51L: tax 13,42,500 + sc 1,34,250 - MR 64,250 = 14,12,500 x1.04
 ['old 51L marginal relief', V({reg:'old', bm:'reg', bnp:5.1e6}), ({gross:1469000})],
 ['rebate at 12L', V({sal:1275000}), ({gross:0})],
 // 12.7L: slab 70,500; relief 500 -> 70,000 + cess 2,800
 ['rebate marginal relief 12.7L', V({sal:1345000}), ({gross:72800})],
 ['no rebate 13.25L', V({sal:1400000}), ({gross:81900})],
 // MAT 14% of 5 Cr = 70L + 7% sc + cess = 77,89,600
 ['MAT final tax', V({ent:'dco', reg:'n25', bm:'reg', bnp:1e6, book:5e7}), ({gross:7789600, useAlt:true})],
 // Business loss -3L cannot reduce salary; set off vs os 1L; 2L carried forward; N = 20L -> 2,00,000 x1.04
 ['business loss not vs salary', V({sal:2075000, os:100000, bm:'reg', bnp:-300000}), ({gross:208000, cfTot:200000, TI:2000000})],
 // Old: S 15L, HP loss 3L (2L allowed), ded 1.5L -> N 11.5L -> 1,57,500 x1.04
 ['HP loss old regime', V({reg:'old', sal:1550000, hp:-300000, ded:150000}), ({gross:163800, cfTot:100000, TI:1150000})],
 // New: HP loss not allowed; S 14.75L -> 1,01,250 x1.04
 ['HP loss new regime', V({reg:'new', sal:1550000, hp:-300000, ded:150000}), ({gross:105300, cfTot:300000})],
 // Capital losses: LTCL 1L vs 112A (4L->3L); STCL 2.5L vs 111A (3L->0.5L); TI 23.5L
 ['capital loss set-off', V({os:2000000, s111:300000, l112a:400000, ltcl:100000, stcl:250000}), ({gross:241150, TI:2350000})],
 // Land pre-23.07.2024: min(12.5% x 50L, 20% x 25L) = 5L; tN 4.8L; sc 10% (capped part) = 98,000; cess -> 11,21,120
 ['land indexation option', V({os:3000000, lland:5000000, landPre:true, lidx:2500000}), ({gross:1121120})],
 // Partial integration old: slab(10L) - slab(4.5L) = 1,02,500 x1.04
 ['agri partial integration old', V({reg:'old', os:800000, agri:200000}), ({gross:106600})],
 ['agri partial integration new + rebate', V({reg:'new', os:800000, agri:200000}), ({gross:0})],
 // Non-resident: dividend 5L @20% + royalty 10L @20% = 3L x1.04
 ['non-resident s207', V({res:'nr', os:200000, nrd:500000, nrr:1000000}), ({gross:312000})],
 // VDA 5L + winnings 1L @30% = 1.8L x1.04 (no rebate / no basic exemption adjustment)
 ['VDA + winnings', V({vda:500000, win:100000}), ({gross:187200})],
 // Unexplained 10L @30% = 3L + 25% sc 75,000; firm normal 3L -> 6.75L x1.04
 ['unexplained income firm', V({ent:'firm', reg:'flat', bm:'reg', bnp:1e6, unx:1e6}), ({gross:702000})],
 // New regime 2.5 Cr: 70.8L + 25% sc 17.7L = 88.5L x1.04
 ['new regime 2.5 Cr surcharge cap 25%', V({os:2.5e7}), ({gross:9204000})],
 // Old regime 6 Cr: 1,78,12,500 + 37% = 2,44,03,125 x1.04 = 2,53,79,250
 ['old regime 6 Cr 37%', V({reg:'old', os:6e7}), ({gross:25379250})],
 // New 3 Cr normal + 1 Cr 111A: sc 25% on 85.8L, 15% on 20L = 24.45L -> 1,30,25,000 x1.04
 ['15% cap on 111A surcharge', V({os:3e7, s111:1e7}), ({gross:13546000})],
 // Firm AMT: regular 30% x 5L = 1.5L -> 1.56L; AMT 18.5% x 10L = 1.85L -> 1,92,400
 ['firm AMT', V({ent:'firm', reg:'flat', bm:'reg', bnp:1e6, ded:5e5, book:1e6}), ({gross:192400, useAlt:true})],
 // Co-op normal 50L: 1,000 + 2,000 + 30% x 49.8L = 14,97,000 x1.04
 ['co-op normal slab', V({ent:'coop', reg:'nor', bm:'reg', bnp:5e6}), ({gross:1556880})],
 // Co-op s.203 22% + 10% sc: 12.1L x1.04
 ['co-op s203', V({ent:'coop', reg:'bad', bm:'reg', bnp:5e6}), ({gross:1258400})],
 ['old rebate at 5L', V({reg:'old', os:500000}), ({gross:0})],
 ['old no rebate 5.1L', V({reg:'old', os:510000}), ({gross:15080})],
 // 44AD: 6% of 1.5 Cr + 8% of 10L = 9.8L; new regime rebate n/a (>12L? no: 9.8L <= 12L -> nil)
 ['44AD presumptive', V({bm:'ad', tdig:1.5e7, tcash:1e6}), ({gross:0, pres:true})],
 ['44ADA 50%', V({bm:'ada', grc:4e6}), ({gross:208000})],
 ['44AE vehicles', V({bm:'ae', hv:1200, ov:24}), ({TI:1380000})],
 ['foreign company 35%', V({ent:'fco', reg:'flat', bm:'reg', bnp:1e7}), ({gross:3640000})],
 ['senior exempt', V({age:'60', os:3e6}), ({gross:499200, liable:false})],
]

// Instalment / interest scenarios (today = 2026-12-04 per page clock; assume=False)
const SCHED = [
 // CG of 10L arising 16 Dec - 15 Mar: Jun/Sep/Dec instalments exclude its tax (2,08,000)
 ['CG timing excluded', V({os:3e6,s111:1e6,w4:1e6,p1:74880,p2:149760,p3:149760,p4:332800}), {net:707200,dues:[74880,224640,374400,707200],i425:0}],
 ['CG timing not entered', V({os:3e6,s111:1e6,p1:74880,p2:149760,p3:149760,p4:332800}), {net:707200,dues:[106080,318240,530400,707200],i425:936+2808+4680}],
 ['presumptive single instalment', V({bm:'ada',grc:4e6}), {net:208000,dues:[208000],i425:2080}],
 ['s424 interest', V({bm:'ada',grc:4e6}), {i424:8320}],
 ['CG after 15 March row', V({os:3e6,s111:1e6,w5:1e6}), {rows:5}],
];

for(const [n,v,e] of CASES){const o=Engine.calc(v,null,TODAY);const got={gross:o.gross,net:o.net,TI:o.TI,useAlt:o.useAlt,cfTot:o.cfTot,pres:o.v.pres,liable:o.liable};const bad=Object.keys(e).filter(k=>got[k]!==e[k]);if(bad.length){fails++;console.log('FAIL',n,bad.map(k=>k+' got '+got[k]+' exp '+e[k]).join('; '))}else console.log('PASS',n)}
for(const [n,v,e] of SCHED){const o=Engine.calc(v,null,TODAY);const got={net:o.net,dues:JSON.stringify(o.rows.map(r=>r.due)),i425:o.i425,i424:o.i424,rows:o.rows.length};const bad=Object.keys(e).filter(k=>(k==='dues'?got[k]!==JSON.stringify(e[k]):got[k]!==e[k]));if(bad.length){fails++;console.log('FAIL',n,bad.map(k=>k+' got '+got[k]+' exp '+JSON.stringify(e[k])).join('; '))}else console.log('PASS',n)}
{const o=Engine.calc(V({reg:'old',sal:1550000,hp:-300000,ded:150000}),null,TODAY);const ok=o.cmp.new.gross===105300&&o.cmp.old.gross===163800;fails+=!ok;console.log(ok?'PASS':'FAIL','regime comparison',o.cmp.new.gross,o.cmp.old.gross)}
// config override: change cess to 0 and new-regime std deduction
{const o=Engine.calc(V({sal:1800000,os:120000,s111:150000,l112a:300000}),{cess:0},TODAY);const ok=o.gross===220880;fails+=!ok;console.log(ok?'PASS':'FAIL','config override cess=0',o.gross)}
{const o=Engine.calc(V({os:3e6}),{year:2027},TODAY);const ok=o.rows[0].l.includes('2027')&&o.rows[3].l.includes('2028');fails+=!ok;console.log(ok?'PASS':'FAIL','tax year 2027-28 dates',o.rows.map(r=>r.l).join(', '))}
console.log('FAILURES',fails);process.exit(fails?1:0);
