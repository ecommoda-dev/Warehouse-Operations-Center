// فحص متصفح فعلي لصفحة الطباعة — `Order-Printer.html` مع Worker وهمي.
//
// ليه الملف ده موجود: عطلان في `bosta-awb-print` v1.0.0 (مودال الإعدادات
// بيفتح فوق شاشة الدخول · الفوكس بيتسحب جوّه الـ PDF) **ما اتمسكوش بمراجعة
// كود** — اتمسكوا بتشغيل الصفحة في متصفح حقيقي. ونفس الحكاية مع
// `direction:ltr` في `stats.html`.
//
// التشغيل:
//   npm i playwright --no-save
//   node docs/browser-check.mjs
//
// الفحص ده **مع** `docs/css-check.js` وفحص Step 9، مش بديل عنهم.
//
// ⚠️ **١١٦ بند من v1.18.0** (كان ١٠٤). الجداد: سؤال البوابة الواحد ·
//    غياب `bostaUpdated` من الإقرار · **ترتيب** تاب البوليصة (حجز ← قفل
//    عند البوابة ← حجز من ضغطة «اطبع» ← توجيه) · شارة «آخر طباعة:
//    فاتورة/بوليصة» في الجدول وفي البوابة وبتحذيرها المشروط · اسم مهمة
//    الطباعة جوّه ملف الـ PDF نفسه.
//
// ⚠️ فخّان في كتابة الاختبار نفسه، الاتنين كلّفوا وقت:
//   ① `frame.evaluate()` على frame فيه PDF **بتعلّق للأبد** في هيدلس —
//      التبليغ من جوّه الصفحة بـ `exposeFunction` بدلها.
//   ② `browser.close()` بتعلّق برضه لو فيه frame PDF مفتوح — سباق بمهلة.

import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';

const ROOT = '/home/user/Warehouse-Operations-Center';
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv = http.createServer((req,res)=>{
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain'});
  res.end(fs.readFileSync(f));
});
await new Promise(r=>srv.listen(0, r));
const PORT = srv.address().port;   // منفذ عشوائي — مفيش تصادم مع تشغيل قديم عالق

// 🔴 **PDF صالح فعلاً بجدول xref** — مش نص شبيه. `pdfWithTitle` بتلحق
//    خانة `/Title` في آخر الملف، وأي ملف مش مفهوم بترجّعه **زي ما هو**
//    (تدهور آمن). يعني ملف وهمي مكسور كان هيخلّي بند العنوان يعدّي
//    **وهو مش بيتنفّذ أصلاً** — نفس درس `includes()` في فحص الباركود.
const mkPdf = () => {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>',
                '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
                '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 288 96] >>'];
  let body = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(body.length); body += `${i+1} 0 obj\n${o}\nendobj\n`; });
  const xref = body.length;
  body += `xref\n0 ${objs.length+1}\n0000000000 65535 f \n` +
          offs.map(o => String(o).padStart(10,'0') + ' 00000 n \n').join('');
  body += `trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1').toString('base64');
};

// §LAST-DOC — سجل D1 الوهمي. الحالتان دول **هما** اللي البند اتكتب عشانهم:
// أوردر اتطبعتله فاتورة وبعدين اتحوّل لبوسطة، وأوردر اتطبعتله بوليصة
// وبعدين رجع لقناة الفاتورة.
// §LOG-CHAN — `machine` و`chan` بيرجعوا من Worker v2.7.0 (`json_extract` على
// `extra`). ⚠️ الصف الرابع **من غيرهم عن قصد**: ده شكل الصفوف القديمة اللي
// اتكتبت قبل v2.7.0، والواجهة لازم تقول `—` عليها **مش تخمّن**.
const LOGS = [
  { orderNumber:'53401', type:'S1',  timestamp:'2026-09-05T10:00:00Z', employee:'Ahmed_Ibraheem', machine:null,  chan:'invoice'  },
  { orderNumber:'53405', type:'AWB', timestamp:'2026-09-05T11:00:00Z', employee:'Ahmed_Ibraheem', machine:'S1',  chan:'awb'      },
  { orderNumber:'53400', type:'AWB', timestamp:'2026-09-05T12:00:00Z', employee:'Ahmed_Ibraheem', machine:'S1',  chan:'awb'      },
  // ⚠️ `#53390` **مش في الطابور** عن قصد — صف سجل لأوردر في الجدول بيدخله
  //    في `logCounts` و`printLastDocMap`، فبوابة المراجعة بتفتح عليه
  //    و**بتكسر بنود الطباعة في المجموعتين ② و③**. (حصل فعلاً وقت الكتابة.)
  { orderNumber:'53390', type:'S2',  timestamp:'2026-09-05T13:00:00Z', employee:'Abo_Selim',      machine:null,  chan:'showroom' },
  { orderNumber:'53399', type:'S1',  timestamp:'2026-09-04T09:00:00Z', employee:'Abo_Selim' },   // ← صف قديم بلا machine/chan
];

const ORDERS = [
  {id:'gid://shopify/Order/1', orderId:'1', name:'#53400', createdAt:'2026-09-06T08:00:00Z', customer:'أحمد', type:'S1', status:'Confirmed',        zone:'Other_Regions', zoneKnown:true,  channel:'awb',     total:1200, totalOriginal:1200, printingTimeS1:null, packingTimeS1:null, tags:['Bosta_Uploaded_S1'], isPrinted:false, itemsQty:1, printedAny:false},
  {id:'gid://shopify/Order/2', orderId:'2', name:'#53401', createdAt:'2026-09-06T09:00:00Z', customer:'منى',  type:'S1', status:'Confirmed + Edit', zone:'Other_Regions', zoneKnown:true,  channel:'awb',     total:800,  totalOriginal:800,  printingTimeS1:'2026-09-05T10:00:00Z', packingTimeS1:null, tags:['Bosta_Uploaded_S1','Printed(S1)'], isPrinted:true, itemsQty:3, printedAny:true, items:[{qty:2,sku:'AKS35 / Grey / 41',title:'حذاء'},{qty:1,sku:'C50 / Navy / 43',title:'حذاء'}]},
  {id:'gid://shopify/Order/3', orderId:'3', name:'#53402', createdAt:'2026-09-06T10:00:00Z', customer:'سيد',  type:'S1', status:'Confirmed',        zone:'Other_Regions', zoneKnown:true,  channel:'awb',     total:500,  totalOriginal:500,  printingTimeS1:null, packingTimeS1:null, tags:['Bosta_Uploaded_S1'], isPrinted:false, itemsQty:2, printedAny:false},
  // 🚚 §BOSTA-S2 — **الصفّان دول هما بند v1.24.0 بالكامل، والفرق بينهم تاج واحد:**
  //    · `#53403` عليه تاج رفع **S1 بس** وحالته S2 → شحنة الاستبدال/الاسترجاع
  //      لسه ما اترفعتش، فمستحيل تتطبع بوليصتها → **بره الجدول**. ودي مش حالة
  //      نظرية: `#54244` على المتجر الحقيقي بالظبط كده (13-09-2026).
  //    · `#53409` عليه `Bosta_Uploaded_S2` → **جوّه الجدول وبيتطبع**.
  //    ⛔ خلّي الأول يعدّي بتاج S1 = رجوع الباج اللي القاعدة اتكتبت ضده.
  {id:'gid://shopify/Order/4', orderId:'4', name:'#53403', createdAt:'2026-09-06T11:00:00Z', customer:'هدى',  type:'S2', status:'Confirmed + RETURN',zone:'Other_Regions', zoneKnown:true,  channel:'awb',     total:300,  totalOriginal:300,  printingTimeS1:null, packingTimeS1:null, tags:['Bosta_Uploaded_S1'], isPrinted:false, itemsQty:1, printedAny:false},
  {id:'gid://shopify/Order/11',orderId:'11',name:'#53409', createdAt:'2026-09-06T07:00:00Z', customer:'رشا',  type:'S2', status:'Confirmed + EXCHANGE',zone:'Other_Regions',zoneKnown:true, channel:'awb',   total:450,  totalOriginal:450,  printingTimeS1:null, packingTimeS1:null, tags:['Bosta_Uploaded_S1','Bosta_Uploaded_S2'], isPrinted:false, itemsQty:1, printedAny:false},
  {id:'gid://shopify/Order/5', orderId:'5', name:'#53404', createdAt:'2026-09-06T12:00:00Z', customer:'كريم', type:'S1', status:'Confirmed',        zone:'Cairo+Giza',    zoneKnown:true,  channel:'invoice', total:900,  totalOriginal:900,  printingTimeS1:null, packingTimeS1:null, tags:[], isPrinted:false, itemsQty:4, printedAny:false},
  {id:'gid://shopify/Order/6', orderId:'6', name:'#53405', createdAt:'2026-09-06T13:00:00Z', customer:'ندى',  type:'S1', status:'Confirmed',        zone:'Show_Room',     zoneKnown:true,  channel:'invoice', total:400,  totalOriginal:400,  printingTimeS1:null, packingTimeS1:null, tags:[], isPrinted:false, itemsQty:1, printedAny:false},
  {id:'gid://shopify/Order/7', orderId:'7', name:'#53406', createdAt:'2026-09-06T14:00:00Z', customer:'طارق', type:'S1', status:'Confirmed',        zone:null,            zoneKnown:false, channel:null,      total:700,  totalOriginal:700,  printingTimeS1:null, packingTimeS1:null, tags:[], isPrinted:false, itemsQty:1, printedAny:false},
  // 🚚 §BOSTA-GATE — أوردر بوسطة **من غير** تاج الرفع: لسه ما اترفعش على
  //    داشبورد بوسطة، فمستحيل تتطبع بوليصته. لازم يتشال من الجدول ويتعدّ.
  {id:'gid://shopify/Order/9', orderId:'9', name:'#53408', createdAt:'2026-09-06T16:00:00Z', customer:'ياسر', type:'S1', status:'Confirmed',        zone:'Other_Regions', zoneKnown:true,  channel:'awb',     total:550,  totalOriginal:550,  printingTimeS1:null, packingTimeS1:null, tags:[], isPrinted:false, itemsQty:1, printedAny:false},
  {id:'gid://shopify/Order/8', orderId:'8', name:'#53407', createdAt:'2026-09-06T15:00:00Z', customer:'سلمى', type:'S1', status:'Confirmed',        zone:'Cairo',         zoneKnown:false, channel:null,      total:650,  totalOriginal:650,  printingTimeS1:null, packingTimeS1:null, tags:[], isPrinted:false, itemsQty:2, printedAny:false},
];

const calls = [];
// §v2.15.0 — مفاتيح بيتحكم فيها قسم ⑪
const BUSY = new Set();                 // أرقام أوردرات محجوزة على جهاز تاني
const STATUS_OVERRIDE = {};             // id → حالة لحظة الطباعة
let INVOICE_OK = false;                 // `/invoice` بيرجّع فاتورة سليمة
const TODAY = new Date().toISOString();
const LOOKUP_ROWS = {
  '21': { id:'gid://shopify/Order/21', orderId:'21', name:'#60021', createdAt:TODAY, customer:'طابع', status:'Ready', zone:'Cairo+Giza', channel:'invoice', total:100, tags:['Printed(S1)'], itemsQty:1, printingTimeS1:TODAY, packingTimeS1:null },
  '22': { id:'gid://shopify/Order/22', orderId:'22', name:'#60022', createdAt:TODAY, customer:'متغلّف', status:'Ready', zone:'Cairo+Giza', channel:'invoice', total:100, tags:['Printed(S1)'], itemsQty:1, printingTimeS1:'2026-09-01T08:00:00Z', packingTimeS1:'2026-09-01T09:00:00Z' },
  '23': { id:'gid://shopify/Order/23', orderId:'23', name:'#60023', createdAt:TODAY, customer:'اتشحن', status:'Shipped', zone:'Cairo+Giza', channel:'invoice', total:100, tags:['Printed(S1)'], itemsQty:1, printingTimeS1:TODAY, packingTimeS1:null },
};
const TODAY_LOG = ['21','22','23'].map(id => ({ orderNumber:'600'+id, orderId:id, timestamp:TODAY, employee:'Abo_Selim', otype:'S1', chan:'invoice', count:1, result:'success' }))
  .map(e => e.orderId === '22' ? { ...e, employee:'Ahmed_Ibraheem', result:'warning', reason:'الحالة ما اتغيّرتش', timestamp:new Date(Date.parse(e.timestamp) - 3600e3).toISOString() } : e)
  .concat([{ orderNumber:'60099', orderId:'99', timestamp:TODAY, employee:'Abo_Selim', otype:'S1', chan:'awb', count:0, result:'not_found' }]);
// 🔴 بيحوّل الـ Worker الوهمي لنسخة **أقدم من v2.8.0** (مابترجّعش `machine`).
//    بند §AWB-MACHINE بيتفحص بيه — والقياس الوحيد الممكن، لأن الفشل في
//    الحقيقة **صامت**: الرد بيقول `ok` والبوليصة بتطلع، بس بتاعة الشحنة الغلط.
let MOCK_NO_MACHINE = false;
const RANGE_Q = [];   // §REPRINT-DAY — تواريخ `get_print_log_export` المطلوبة
// §WHEREABOUTS-GUARD (v1.65.0) — `POST /precheck-whereabouts` الوهمي.
//   WH_BLOCK : خريطة `"<id>|<machine>"` → قيمة الميتافيلد (غيابه = فاضي)
//   WH_OTHER : خريطة `"<id>|<machine>"` → قيمة الميتافيلد التاني (للعرض)
//   WH_MODE  : 'ok' · 'down' (502 برسالة) · 'old404' (Worker قديم) · 'missing' (أوردر ما رجعش)
const WH_BLOCK = new Map(); const WH_OTHER = new Map(); let WH_MODE = 'ok';
// ⚠️ `PW_CHROMIUM` بيسمح بتمرير مسار كروميوم مثبّت مسبقًا لو Playwright
//    ما نزّلش نسخته — نفس اللي في `docs/sku-barcode-check.mjs` بالظبط.
//    مسار مزروع في الكود بيخلّي الاختبار يقع على أي جهاز تاني.
const browser = await chromium.launch(
  process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: '+e.message));
// أخطاء تحميل موارد خارجية (خط جوجل محجوب بالبروكسي هنا) مش أخطاء كود.
page.on('console', m => { if (m.type()==='error' && !/Failed to load resource/.test(m.text())) errs.push('CONSOLE: '+m.text()); });
page.on('requestfailed', r => { if (!/fonts\.googleapis|fonts\.gstatic|jsdelivr|cdnjs\.cloudflare/.test(r.url())) errs.push('REQFAIL: '+r.url()+' '+r.failure()?.errorText); });

await page.route('**/cdn.jsdelivr.net/**jsbarcode**', r => r.fulfill({ contentType:'text/javascript',
  body: fs.readFileSync(path.join(ROOT, 'node_modules/jsbarcode/dist/JsBarcode.all.min.js')) }));
const printHits = [];
await page.exposeFunction('__hit', (k) => { printHits.push(k); });
await page.addInitScript(() => {
  localStorage.setItem('warehouse_ops_worker_secret','x'.repeat(40));
  sessionStorage.setItem('woc_session', JSON.stringify({v:1,username:'Ahmed_Ibraheem',displayName:'Ahmed Ibraheem',loginAt:new Date().toISOString()}));
  // من v1.12.0 البوليصة بتتفتح في **تاب جديد** مش في iframe. الستَب بيرجّع
  // نافذة وهمية عشان الكود يعدّي على المسار الطبيعي (حجز التاب ← توجيهه)،
  // والـ hits بتقول أنهي خطوة اتنفّذت.
  // ⚠️ `window.open` الحقيقية بترجّع `null` لما المتصفح يمنع الـ popup —
  //    والستَب هنا بيرجّع كائن، يعني الشريط الاحتياطي **مالوش أن يظهر**.
  window.print = () => { window.__hit && window.__hit('print'); };
  window.__awbNav = [];
  window.__tabDocs = [];
  window.open = (url) => {
    window.__hit && window.__hit(url ? 'open' : 'preopen');
    let html = '';
    const bar = {};
    const doc = {
      readyState: 'complete',
      open() { html = ''; }, write(h) { html += h; },
      close() { window.__tabDocs.push(html); },
      querySelectorAll(sel) {
        if (sel !== '[data-pc]') return [];
        return ['ok', 'again', 'cancel'].filter(k => html.includes(`data-pc="${k}"`)).map(k =>
          ({ dataset: { pc: k }, addEventListener: (_, fn) => { bar[k] = fn; } }));
      },
    };
    window.__bar = bar;
    return {
      closed: false,
      JsBarcode: () => {},
      focus() {},
      print() { window.__hit && window.__hit('tabprint'); },
      close() { this.closed = true; window.__hit && window.__hit('close'); },
      document: doc,
      location: { replace: (u) => { window.__hit && window.__hit('nav'); window.__awbNav.push(u); } },
    };
  };
});

const J = (o) => ({ status:200, contentType:'application/json', body: JSON.stringify(o) });

let LOGS_CALLS = 0;      // نداءات `/logs` القديمة — الصفحة مابقتش تناديها (v1.112.0)
let SUMMARY_CALLS = 0;   // نداءات `print_summary`
const LOG_QUERIES = [];  // باراميترات `get_print_log`

// §PRINT-LOG — محاكاة Worker v2.13.0 من نفس `LOGS` (المنطق الحقيقي بيتفحص في ريبو الـ Worker)
const logCounts = () => LOGS.reduce((m, e) => (m[e.orderNumber] = (m[e.orderNumber] || 0) + 1, m), {});
const logRows = () => { const c = logCounts(); return [...LOGS].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map((e, i) => ({
  id: i + 1, orderNumber: e.orderNumber, orderId: null, timestamp: e.timestamp, employee: e.employee,
  otype: e.machine === 'S1' || e.machine === 'S2' ? e.machine : (e.type === 'S1' || e.type === 'S2' ? e.type : null),
  chan: e.chan || null, count: c[e.orderNumber],
  // «النتيجة» (v2.14.0): 53401 تحذير بسبب فيه HTML (لازم يتهرّب) · 53390 صف قديم من غير نتيجة
  result: e.orderNumber === '53401' ? 'warning' : e.orderNumber === '53390' ? null : 'success',
  reason: e.orderNumber === '53401' ? 'الحالة: <b>boom</b>' : null })); };
await page.route('**order-printer-worker.ecommoda-dev.workers.dev/**', async (route) => {
  const req = route.request(); const url = new URL(req.url());
  const action = url.searchParams.get('action') || '';
  let body = {}; try { body = req.postData() ? JSON.parse(req.postData()) : {}; } catch {}
  calls.push({ path:url.pathname, action, body });

  if (action === 'get_config') return route.fulfill(J({ok:true, version:'2.15.0', tool:'order_printer'}));
  if (action === 'print_summary') {
    SUMMARY_CALLS++;
    const summary = {};
    const all = [...LOGS, ...TODAY_LOG.filter(e => e.result !== 'not_found').map(e => ({ ...e, type: e.otype }))];
    for (const e of all.sort((a, b) => b.timestamp.localeCompare(a.timestamp))) {
      if (!(body.orders || []).includes(e.orderNumber)) continue;
      const x = summary[e.orderNumber] ||= { count: 0, lastS1: null, lastDoc: null };
      x.count++;
      if (e.type === 'S1' && !x.lastS1) x.lastS1 = { timestamp: e.timestamp, employee: e.employee };
      if (!x.lastDoc) x.lastDoc = { doc: e.type, timestamp: e.timestamp, employee: e.employee };
    }
    return route.fulfill(J({ ok: true, summary }));
  }
  if (action === 'get_print_log') {
    const q = Object.fromEntries(url.searchParams); LOG_QUERIES.push(q);
    const chans = q.chans ? q.chans.split(',') : null;
    const rows = logRows().filter(r => !chans || chans.includes(r.chan || '—'));
    return route.fulfill(J({ ok: true, entries: rows, total: rows.length }));
  }
  if (action === 'get_print_log_meta') {
    const rows = logRows(), c = logCounts();
    return route.fulfill(J({ ok: true, kpis: { total: rows.length, today: 0, s1: rows.filter(r => r.otype === 'S1').length,
      s2: rows.filter(r => r.otype === 'S2').length, uniq: Object.keys(c).length, dup: Object.values(c).filter(n => n > 1).length },
      employees: [...new Set(rows.map(r => r.employee || '—'))] }));
  }
  // §v2.15.0 — جلب بالـ id، والحجز، ومطبوعات النهارده
  if (url.pathname === '/lookup-many') {
    const rows = (body.orders || []).map(b => {
      const o = ORDERS.find(x => x.orderId === b.id);
      const base = o || LOOKUP_ROWS[b.id] || (b.id === '10' ? { id:'gid://shopify/Order/10', orderId:'10', name:'#53410',
        createdAt:'2026-09-05T08:00:00Z', customer:'ريم', status:'Ready', zone:'Other_Regions', channel:'awb', total:1000,
        printingTimeS1:'2026-09-05T09:00:00Z', tags:['Bosta_Uploaded_S1','Printed(S1)'], itemsQty:2 } : null);
      return base ? { ...base, type: b.type, ...(STATUS_OVERRIDE[b.id] ? { status: STATUS_OVERRIDE[b.id] } : {}),
                      items: body.items ? [{ qty:1, sku:'SKU-'+b.id, title:'t' }] : undefined } : null;
    }).filter(Boolean);
    return route.fulfill(J({ ok:true, rows, missing:[] }));
  }
  if (action === 'hold_acquire') {
    const all = body.orders || [];
    return route.fulfill(J({ ok:true, held: all.filter(o => !BUSY.has(o.id)),
      busy: all.filter(o => BUSY.has(o.id)).map(o => ({ ...o, employee:'Abo_Selim' })) }));
  }
  if (action === 'hold_release') return route.fulfill(J({ ok:true }));
  if (action === 'hold_list') return route.fulfill(J({ ok:true, holds: [] }));
  if (action === 'get_print_log_export') {
    const q = Object.fromEntries(url.searchParams);
    RANGE_Q.push(q);
    return route.fulfill(J({ ok:true, entries: q.dateFrom ? TODAY_LOG : [], total: TODAY_LOG.length, truncated:false }));
  }
  if (url.pathname === '/invoice' && INVOICE_OK) {
    const o = ORDERS.find(x => x.id === body.orderId) || LOOKUP_ROWS[String(body.orderId).split('/').pop()];
    return route.fulfill(J({ ok:true, invoice:{ id:o.id, orderId:o.orderId, name:o.name, type: body.type || o.type,
      createdAt:o.createdAt, lineItems:[{ title:'حذاء', sku:'S1', currentQuantity:1, originalPrice:10, discountedPrice:10 }],
      discountApplications:[], shippingAddress:{ name:'x' }, totalPrice:10, shippingPrice:0, totalRefunded:0,
      exchangeItems:[], returnItems:[] } }));
  }
  if (url.pathname === '/orders')
    return route.fulfill(J({ok:true, orders:ORDERS, total:ORDERS.length, zoneExcluded:0, allZones:body.allZones===true, fetchedAt:new Date().toISOString()}));
  // مسار الفاتورة بيرجّع خطأ في المجموعة التانية — عشان نختبر **الفشل
  // الجزئي** من غير ما نحاكي فاتورة كاملة بكل حقولها.
  if (url.pathname === '/invoice')
    return route.fulfill({ status:500, contentType:'application/json',
                           body: JSON.stringify({ error:'اختبار: فشل تحضير الفاتورة' }) });
  // `/lookup` — أوردر بعينه مهما كانت حالته (Worker v2.4.0). هنا أوردر
  // **بوسطة** حالته Ready: بيوصل من كارت إعادة الطباعة بس.
  if (url.pathname === '/lookup')
    return route.fulfill(J({ ok:true, inPrintQueue:false, zoneExcluded:1, order:{
      id:'gid://shopify/Order/10', orderId:'10', name:'#53410', createdAt:'2026-09-05T08:00:00Z',
      customer:'ريم', type:'S1', status:'Ready', s1Status:'Ready', s2Status:null,
      printingTimeS1:'2026-09-05T09:00:00Z', packingTimeS1:null, printingTimeS2:null, packingTimeS2:null,
      zone:'Other_Regions', zoneKnown:true, channel:'awb',
      total:1000, totalOriginal:1000, itemsQty:2, tags:['Printed(S1)'], isPrinted:true, printedAny:true } }));
  if (url.pathname === '/logs') LOGS_CALLS++;
  if (url.pathname === '/logs') return route.fulfill(J({ok:true, entries:LOGS, count:LOGS.length, total:LOGS.length, cap:5000, truncated:false}));
  if (url.pathname === '/precheck-whereabouts') {
    if (WH_MODE === 'old404') return route.fulfill({ status:404, contentType:'application/json', body: JSON.stringify({ error:'Not found' }) });
    if (WH_MODE === 'down')   return route.fulfill({ status:502, contentType:'application/json', body: JSON.stringify({ ok:false, error:'تعذّر قراءة عهدة الطرد من شوبيفاي — اختبار' }) });
    const results = (body.orders||[]).map(b => {
      const k = `${b.id}|${b.type}`, key = 'custom.package_whereabouts_' + b.type.toLowerCase();
      const o = ORDERS.find(x => x.id === b.id);
      if (WH_MODE === 'missing' && o && o.name === '#53404')
        return { id:b.id, machine:b.type, key, verified:false, blocked:true, value:null, name:null, reason:'unverified' };
      const v = WH_BLOCK.get(k);
      return { id:b.id, name:o?.name || null, machine:b.type, key, verified:true, blocked: v != null && String(v).trim().toLowerCase() !== 'warehouse', value: v ?? null,
               reason: (v != null && String(v).trim().toLowerCase() !== 'warehouse') ? 'has_value' : null,
               other:{ key:'custom.package_whereabouts_' + (b.type === 'S2' ? 's1' : 's2'), value: WH_OTHER.get(k) ?? null } };
    });
    return route.fulfill(J({ ok:true, results, blockedCount: results.filter(r=>r.blocked).length, checkedAt:new Date().toISOString() }));
  }
  if (action === 'bosta_lookup') {
    // 🔴 الـ Worker الوهمي بيصنّف **بالماكينة** زي Worker v2.8.0 بالظبط:
    //    صف S1 بياخد شحنة `Send` وصف S2 بياخد شحنة `Exchange` — **معرّفان
    //    مختلفان**. من غير الفرق ده البند اللي بيقفل «صف S2 أخد بوليصته هو»
    //    كان هيعدّي على أي منطق، حتى الغلط (نفس درس `includes()` في فحص
    //    الباركود).
    // ⚠️ و`MOCK_NO_MACHINE` بيحاكي Worker **أقدم** — بيرجّع `ok:true` من غير
    //    `machine` خالص، وده اللي §AWB-MACHINE في الصفحة لازم يمسكه.
    const mk = (o, b) => {
      const machine = b?.machine === 'S2' ? 'S2' : 'S1';
      const stamp   = MOCK_NO_MACHINE ? {} : { machine };
      if (!o) return { ...stamp, id:'gid://shopify/Order/10', name:'#53410', found:true, ok:true, reason:null, codMismatch:null,
             selected:{ deliveryId:'dl10', trackingNumber:'TR10', stateCode:20, stateName:'Route Assigned', type:'Send', typeCode:10, cod:1000 }, deliveries:[] };
      if (o.name === '#53402') return { ...stamp, id:o.id, name:o.name, found:false, ok:false, reason:'not_found', selected:null, deliveries:[], codMismatch:null };
      const cod = o.name === '#53400' ? 1500 : o.total;   // #53400 عنده فرق تحصيل
      const ex  = machine === 'S2';
      return { ...stamp, id:o.id, name:o.name, found:true, ok:true, reason:null, codMismatch: cod!==o.total?{cod,total:o.total,diff:cod-o.total}:null,
               selected:{ deliveryId:(ex?'dlEX':'dl')+o.orderId, trackingNumber:(ex?'TREX':'TR')+o.orderId, stateCode:20, stateName:'Route Assigned',
                          type:ex?'Exchange':'Send', typeCode:ex?30:10, cod }, deliveries:[] };
    };
    return route.fulfill(J({ ok:true, results:(body.orders||[]).map(b => mk(ORDERS.find(o=>o.id===b.id), b)), truncated:false, searchLimit:50, logged:true }));
  }
  if (action === 'bosta_awb') {
    const n = (body.deliveryIds||[]).length;
    return route.fulfill(J({ ok:true, status:'success', mode:n>1?'mass':'single', requested:n, pages:n,
      pdfBase64: mkPdf(), pdfBytes: 1000*n, pdfLooksValid:true, latestAWBPrintDate:null, warnings:[] }));
  }
  // ⚠️ الـ Worker الوهمي **بيفضل يرجّع الأوردر المطبوع في `/orders`** —
  //    ده بالظبط سلوك فهرس بحث شوبيفاي بعد الطباعة على طول (مش فوري).
  //    §JUST-PRINTED هو اللي لازم يشيله من الجدول رغم كده.
  if (url.pathname === '/track')
    return route.fulfill(J({ ok:true, status:'success', actions:['تاج Printed(S1)','وقت الطباعة (printing_time_s1)','الحالة Confirmed → Ready'],
      warnings:[], errors:[], orderId:body.orderId, orderNumber:body.orderNumber, type:body.type, doc:body.doc,
      statusBefore:'Confirmed', statusAfter:'Ready', logged:true }));
  return route.fulfill(J({ ok:true }));
});

// نتيجة الطباعة: لو نافذة التأكيد طلعت بنضغط «طبعت تمام» الأول.
async function waitResult(timeout = 20000) {
  await page.waitForSelector('#confirmOverlay.open, #trackResultOverlay.open', { timeout });
  if (await page.isVisible('#confirmOverlay')) await page.click('#pcOkBtn');
  await page.waitForSelector('#trackResultOverlay.open', { timeout });
}

let fails = 0;
const check = (name, cond, extra='') => {
  if(!cond) fails++;
  console.log((cond?'✅ ':'❌ ')+name+(cond?'':'  << '+extra));
};

console.log('\n── ① مسار بوسطة ──────────────────────────────');
await page.goto(`http://localhost:${PORT}/Order-Printer.html`);
await page.waitForSelector('#printDashboard', { state:'visible', timeout:15000 });
await page.waitForTimeout(600);

// ① allZones اتبعت
const ordersCall = calls.find(c => c.path === '/orders');
check('allZones:true اتبعت للـ Worker', ordersCall?.body?.allZones === true, JSON.stringify(ordersCall?.body));

// 🔴 الفلاتر **مطوية افتراضيًا** من v1.12.0 (قرار أحمد 07-09-2026) —
//    الطابور هو الشغل، والفلاتر أداة مساعدة. والطي **مش إخفاء**: ضغطة
//    على الشريط بتفتحه، والفلاتر جوّاه بتفضل شغّالة زي ما هي.
// v1.120.0 — الطابور على `EcoTable`: قسم الفلاتر اللي فوق الجدول اتشال، والفلاتر بقت
//    في رأس العمود (عشر أقماع: كل الأعمدة غير التحديد والأصناف، و«تنبيهات» عمود لوحده من 29-12-2026).
//    والبحث القديم «بحث برقم الأوردر أو العميل» رجع مربع واحد في شريط الجدول (`search`).
check('🔴 قسم الفلاتر القديم اتشال (الطباعة)', (await page.$$('#fltBody-print, .flt-header')).length === 0);
check('🔴 الطابور على EcoTable', (await page.$$('[data-et-id="print-queue"] #printTableBody')).length === 1);
check('🔴 قمع في رأس ١٠ أعمدة', (await page.$$('[data-et-id="print-queue"] [data-flt]')).length === 10,
      String((await page.$$('[data-et-id="print-queue"] [data-flt]')).length));
check('🔴 مربع بحث واحد «بحث برقم الأوردر أو العميل» في شريط الطابور',
      (await page.$$('[data-et-id="print-queue"] [data-gsearch]')).length === 1
      && (await page.textContent('[data-et-id="print-queue"] .et-bar-search')).includes('بحث برقم الأوردر أو العميل'));

// ② عدّادات القنوات
const n = async (k) => (await page.textContent(`#chanN-${k}`)).trim();
check('عدّاد قاهرة+جيزة = 1', await n('invoice')==='1', await n('invoice'));
// 🔴 البادج بيعدّ **المعروض فعلاً** مش القناة كلها: ٦ أوردر بوسطة في الرد،
//    منهم واحد بلا تاج رفع وواحد S2 بتاج S1 بس — فالبادج ٤ زي الجدول بالظبط.
check('🔴 عدّاد بوسطة = 4 (= الجدول، مش القناة كلها)', await n('awb')==='4', await n('awb'));
check('عدّاد شو روم = 1',     await n('showroom')==='1',await n('showroom'));
check('عدّاد بلا قناة = 2',   await n('none')==='2',    await n('none'));
check('زرار «بلا قناة» ظاهر', await page.isVisible('#chanBtn-none'));

// ③ 🔴 مفيش قناة مختارة عند الفتح (v1.13.0) — والجدول بيعرض الكل
//    نفس مربعَي «بوسطة/مناديب» في `Orders-Packing-Checker.html`: مفيش حاجة مولّعة، والفلترة
//    بضغطة. الفرق الإلزامي الوحيد إن الطباعة **مقفولة** لحد ما تتختار قناة.
check('🔴 مفيش قناة مولّعة عند الفتح',
      (await page.$$('#chanBar .chan-btn.active')).length === 0,
      String((await page.$$('#chanBar .chan-btn.active')).length));
// 1 قاهرة+جيزة + 3 بوسطة + 1 شو روم + 2 بلا قناة = 7
check('🔴 الجدول بيعرض كل القنوات (8 صفوف)', (await page.$$('#printTableBody tr')).length === 8,
      String((await page.$$('#printTableBody tr')).length));
{
  const sum = Number(await n('invoice')) + Number(await n('awb')) + Number(await n('showroom')) + Number(await n('none'));
  check('🔴 مجموع البادجات == صفوف الجدول', sum === (await page.$$('#printTableBody tr')).length,
        `sum=${sum} rows=${(await page.$$('#printTableBody tr')).length}`);
}
// 🔴 الطباعة مقفولة بلا قناة — الورق والطابعة بيختلفوا، فالدفعة المختلطة
//    ممنوعة **من أصلها** زي ما كانت بالظبط قبل التغيير.
check('🔴 «طباعة الكل» مقفول بلا قناة', await page.isDisabled('#printAllBtn'));
check('🔴 البادج «—» مش رقم بلا قناة', (await page.textContent('#pbAllCount')).trim() === '—',
      await page.textContent('#pbAllCount'));
// ⚠️ سطر «اختر قناة» (`#chanHint`) **اتشال في v1.14.0** بقرار أحمد. اللي
//    بقى بيمنع الزرار الرمادي من إنه يتقري عطل هو البادج `—` فوق ومربعات
//    كلها مطفية — والبندين دول متغطّيين فوق. البند القديم اتشال من هنا
//    كمان عشان مايفضلش يفشل على تصميم مقصود.
check('🔴 سطر «اختر قناة» اتشال بالكامل', (await page.$$('#chanHint')).length === 0);

// ③-ج §COUNT-BOX — صندوق العدّ ولوحة «آخر تحديث» (v1.14.0)
// 🔴 الرقم الكبير وبادج زرار التحديث لازم يساووا **صفوف الجدول** بلا قناة —
//    نفس درس بادج ٦٦ فوق جدول فيه ٦ (v1.11.1): رقم على الشاشة وعد بشغل.
{
  const rows = (await page.$$('#printTableBody tr')).length;
  check('🔴 الرقم الكبير == صفوف الجدول', (await page.textContent('#prtCountTotal')).trim() === String(rows),
        `${await page.textContent('#prtCountTotal')} vs ${rows}`);
  check('⛔ بادج الرقم جوّه زرار التحديث اتشال (§FRESH-UNIT — مطابق لزرار الرئيسية)',
        (await page.$$('#prtFresh .eco-rbtn-badge')).length === 0 && (await page.$$('#prtRefreshBadge')).length === 0);
}
check('لوحة «آخر تحديث» ظاهرة', await page.isVisible('#prtFreshAgo'));
check('🔴 عدّاد القِدَم اتملّى بعد الجلب (مش «لسه ما اتحدّثش»)',
      !(await page.textContent('#prtFreshAgo')).includes('لسه ما اتحدّثش'),
      await page.textContent('#prtFreshAgo'));
check('ختم الساعة اتكتب (مش «—»)', (await page.textContent('#prtFreshStamp')).trim() !== '—',
      await page.textContent('#prtFreshStamp'));
check('زرار التحديث في الصندوق موجود وبشكل زرار الرئيسية (`.eco-qref`)', await page.isVisible('#prtFresh .eco-qref'));
check('⛔ زرار «↺ تحديث» المكرر في صف النتائج اتشال', (await page.$$('.tbl-bar-left [onclick*="loadOrders(true)"]')).length === 0);
// 🔴 مصدر واحد للختم — الهيدر مابقاش فيه نسخة تانية منه ولا زرار تحديث تاني.
check('🔴 ختم الهيدر القديم اتشال', (await page.$$('#lastUpdated')).length === 0);

// ③-د §COLUMNS — «تاريخ الأوردر» و«نوع الأوردر» زي جدول التغليف (بند ٤)
{
  // ⚠️ الاختيار لازم يكون **مقصور على جدول الطابور** — تاب السجل لسه عنده
  //    عمودا «التاريخ» و«الوقت» منفصلين بقرار، ومحدد عام كان بيلقطهم.
  const ths = await page.$eval('#printTableBody', b =>
    [...b.closest('table').querySelectorAll('thead th')].map(e => e.textContent.trim()));
  check('🔴 عمود «تاريخ الأوردر» موجود', ths.some(t => t.startsWith('تاريخ الأوردر')), ths.join(' | '));
  check('🔴 عمودا «التاريخ» و«الوقت» اتشالوا من الطابور',
        !ths.some(t => t === 'التاريخ' || t === 'الوقت'), ths.join(' | '));
  check('🔴 عمود «نوع الأوردر» موجود', ths.some(t => t.startsWith('نوع الأوردر')), ths.join(' | '));
  check('🔴 عمود «نوع الفاتورة» بدل «القناة»',
        ths.some(t => t.startsWith('نوع الفاتورة')) && !ths.some(t => t === 'القناة'), ths.join(' | '));
  // ⚠️ الرقم بقى ١١ في v1.20.0 (٨ + «عدد القطع» + «الإجمالي» + «الأصناف»). من v1.120.0 عمود التحديد
  //    من المحرّك، و«تنبيهات» عمود لوحده (29-12-2026) — فالعدد ١٢.
  //    البند بيقفل **عدد الخلايا مقابل عدد الأعمدة** — صف بخلايا أقل من
  //    الهيدر بيزحلق كل القيم عمود ورا التاني **من غير أي خطأ**.
  check('🔴 خلايا الصف = أعمدة الهيدر (١٢)',
        (await page.$$('#printTableBody tr:first-child td')).length === ths.length
        && ths.length === 12,
        `td=${(await page.$$('#printTableBody tr:first-child td')).length} th=${ths.length}`);
  check('🔴 بادج عمر الأوردر مرسوم في كل صف',
        (await page.$$('#printTableBody [data-prt-age]')).length === (await page.$$('#printTableBody tr')).length);
  check('🔴 نوع الأوردر نص مش بادج (صفر .type-badge في الطابور)',
        (await page.$$('#printTableBody .type-badge')).length === 0
        && (await page.$$('#printTableBody .type-text')).length > 0);

  // ── §COLS (v1.20.0) — «عدد القطع» · «الإجمالي» · «الأصناف» ──
  check('🔴 الأعمدة التلاتة الجديدة في الهيدر',
        ths.some(t => t.startsWith('عدد القطع')) && ths.some(t => t.startsWith('الإجمالي'))
        && ths.includes('الأصناف'), ths.join(' | '));
  // ⛔ عمود الأصناف **مش قابل للترتيب** — قيمته قايمة، وضغطة عليه كانت
  //    هتديّ ترتيب بلا معنى على نص مركّب.
  check('🔴 عمود «الأصناف» مش قابل للترتيب',
        await page.$eval('#printTableBody', b =>
          [...b.closest('table').querySelectorAll('thead th')]
            .filter(e => e.textContent.trim() === 'الأصناف')
            .every(e => !e.querySelector('[data-sort]') && !e.querySelector('[data-flt]'))));
  check('🔴 عدد القطع بيتعرض رقم', (await page.$$('#printTableBody .qty-num')).length ===
        (await page.$$('#printTableBody tr')).length,
        String((await page.$$('#printTableBody .qty-num')).length));
  check('🔴 الإجمالي بيتعرض رقم', (await page.$$('#printTableBody .total-num')).length ===
        (await page.$$('#printTableBody tr')).length);

  // 🔴 **البند الأهم في §ITEMS:** الأوردر اللي سبق طباعته بتتعرض أصنافه
  //    **تلقائيًا**، وباقي الصفوف بزرار «👁 عرض» — مش خانة فاضية. الفرق
  //    بين «مفيش أصناف» و«ما سألناش» هو كل قيمة العمود ده.
  const skuRow2 = await page.$eval('#printTableBody', b => {
    const tr = [...b.querySelectorAll('tr')].find(r => r.textContent.includes('#53401'));
    return tr ? [...tr.querySelectorAll('.item-sku')].map(e => e.textContent.trim()) : null;
  });
  check('🔴 أصناف الأوردر المطبوع اتعرضت تلقائيًا',
        Array.isArray(skuRow2) && skuRow2.length === 2 && skuRow2[0].includes('AKS35'),
        JSON.stringify(skuRow2));
  check('🔴 والكمية >1 ظاهرة على الصنف', (skuRow2 || []).some(t => t.includes('×2')),
        JSON.stringify(skuRow2));
  check('🔴 الصفوف اللي ما اتطبعتش فيها زرار «عرض» مش خانة فاضية',
        (await page.$$('#printTableBody .items-btn')).length ===
        (await page.$$('#printTableBody tr')).length - 1,
        String((await page.$$('#printTableBody .items-btn')).length));
  // ⚠️ الباراميتر ده هو اللي بيحصر التكلفة — من غيره التمريرة التانية
  //    بتتنفّذ على الطابور كله، أو مابتتنفّذش خالص.
  check('🔴 `/orders` اتنادى بـ items:"printed"',
        calls.filter(c => c.path === '/orders').every(c => c.body.items === 'printed'),
        JSON.stringify(calls.filter(c => c.path === '/orders').map(c => c.body.items)));
}

// ③-ب الاختيار ثم الإطفاء بنفس المربع (زي `.zchip` في التغليف)
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
check('اختيار قاهرة+جيزة بيفلتر لصف واحد', (await page.$$('#printTableBody tr')).length === 1);
check('«طباعة الكل» اتفعّل بعد اختيار القناة', !(await page.isDisabled('#printAllBtn')));
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
check('🔴 ضغطة تانية على نفس المربع بترجّع الكل', (await page.$$('#printTableBody tr')).length === 8,
      String((await page.$$('#printTableBody tr')).length));
check('🔴 والطباعة رجعت مقفولة', await page.isDisabled('#printAllBtn'));

// ④ قناة «بلا قناة» — الصفوف مقفولة
await page.click('#chanBtn-none');
await page.waitForTimeout(200);
const lockedRows = await page.$$('#printTableBody tr.row-locked');
check('صفوف «بلا قناة» ظاهرة ومعلّمة مقفولة', lockedRows.length === 2, String(lockedRows.length));
check('مربعات التحديد متعطّلة', (await page.$$('#printTableBody tr.row-locked input[disabled]')).length === 2);
check('سبب القفل مكتوب في الصف', (await page.textContent('#printTableBody')).includes('الزون لسه ما اتحددش'));
check('قيمة الزون غير المعروفة معروضة زي ما هي', (await page.textContent('#printTableBody')).includes('زون غير معروف: Cairo'));
// 🔴 الشريط الأصفر اتشال في v1.12.0 — فسبب القفل لازم يفضل **في الصف**،
//    وإلا الأوردر بيبان مقفول من غير أي تفسير في أي مكان.
check('🔴 الشريط الأصفر اتشال من الصفحة', (await page.$$('#chanNote')).length === 0);
check('🔴 سبب القفل لسه ظاهر في الصف نفسه', (await page.textContent('#printTableBody')).includes('⚠️'));
check('«طباعة الكل» متعطّل في قناة كلها مقفول', await page.isDisabled('#printAllBtn'));
check('بادج «طباعة الكل» = 0', (await page.textContent('#pbAllCount')).trim() === '0', await page.textContent('#pbAllCount'));
await page.click('#selectAllVisibleBtn'); await page.waitForTimeout(200);
check('«تحديد كل النتائج» مابيحددش المقفول', (await page.textContent('#pbSelCount')).trim() === '0', await page.textContent('#pbSelCount'));

// ⑤ قناة بوسطة — S1 و S2 مع بعض، والمستبعَد له سببه
await page.click('#chanBtn-awb');
await page.waitForTimeout(200);
check('صفوف بوسطة = 4 (S1 + S2)', (await page.$$('#printTableBody tr')).length === 4, String((await page.$$('#printTableBody tr')).length));
// 🚚 §BOSTA-GATE — الأوردر اللي لسه ما اترفعش مستحيل تتطبع بوليصته
check('🚚 الأوردر بلا تاج الرفع مش في الجدول', !(await page.textContent('#printTableBody')).includes('#53408'), '');
// 🔴 §BOSTA-S2 (v1.24.0) — البندان دول **الاتنين مع بعض** هما القاعدة:
//    الحضور لوحده بيعدّي لو الحارس اتشال بالكامل، والغياب لوحده بيعدّي لو
//    S2 رجعت مخفية. التاج هو الفرق الوحيد بين الصفّين.
check('🔴 صف S2 عليه تاج الرفع بتاعه **في** الجدول',
      (await page.textContent('#printTableBody')).includes('#53409'), '');
check('🔴 صف S2 بتاج S1 بس **بره** الجدول (شحنته ما اترفعتش)',
      !(await page.textContent('#printTableBody')).includes('#53403'), '');
check('عمود القناة بيقول بوسطة', (await page.textContent('#printTableBody')).includes('بوسطة'));
// 🔴 الشريط الأصفر اتشال، فالبادج بقى **المصدر الوحيد** اللي بيقول
//    كام أوردر ينفع يتطبع دلوقتي — والبنود التلاتة تحت بتقفل عليه.
check('🔴 بادج «طباعة الكل» == عدد صفوف الجدول',
      (await page.textContent('#pbAllCount')).trim() === String((await page.$$('#printTableBody tr')).length),
      await page.textContent('#pbAllCount'));
// 🔴 البند ده بيمسك رجوع الباج نفسه: بادج ٦٦ فوق جدول فيه ٦.
check('🔴 البادج == عدد صفوف الجدول', await n('awb') === String((await page.$$('#printTableBody tr')).length),
      `badge=${await n('awb')} rows=${(await page.$$('#printTableBody tr')).length}`);
check('🔴 البادج == عدّاد النتائج', await n('awb') === (await page.textContent('[data-et-id="print-queue"] .et-results-count')).trim(),
      `badge=${await n('awb')} results=${await page.textContent('[data-et-id="print-queue"] .et-results-count')}`);

// ⑤-ب §LAST-DOC — «آخر طباعة: فاتورة / بوليصة بوسطة» (v1.18.0)
// 🔴 الشارة **بتحذّر بس لما النوع يخالف** قناة الأوردر دلوقتي: #53401 آخر
//    طباعة له فاتورة وهو دلوقتي بوسطة (⚠️ كهرماني)، و#53400 آخر طباعة له
//    بوليصة وهو بوسطة برضه (رمادي بلا تحذير). تحذير على الاتنين = لون بلا
//    معنى، وغياب التحذير على الأول = الموظف بيفتكر إن الورقة اللي عنده
//    من نفس النوع.
{
  const rowOf = async (name) => await page.evaluate((nm) =>
    [...document.querySelectorAll('#printTableBody tr')].find(r => r.textContent.includes(nm))?.outerHTML || '', name);
  const r01 = await rowOf('#53401'), r00 = await rowOf('#53400'), r02 = await rowOf('#53402');
  check('🔴 #53401 عليه شارة «آخر طباعة: فاتورة» بتحذير',
        r01.includes('doc-mismatch') && r01.includes('آخر طباعة: فاتورة'), r01.slice(0,300));
  check('🔴 #53400 عليه «آخر طباعة: بوليصة بوسطة» **بلا** تحذير',
        r00.includes('آخر طباعة: بوليصة بوسطة') && !r00.includes('doc-mismatch'), r00.slice(0,300));
  check('🔴 #53402 (مالوش سجل طباعة) مفيهوش شارة خالص',
        !r02.includes('doc-chip'), r02.slice(0,300));
}

// ⑥ التبديل بيمسح التحديد
await page.click('#selectAllVisibleBtn'); await page.waitForTimeout(200);
check('اتحدد 4 أوردرات بوسطة', (await page.textContent('#pbSelCount')).trim() === '4', await page.textContent('#pbSelCount'));
check('«طباعة المحدد» اتفعّل', !(await page.isDisabled('#printSelectedBtn')));
check('«إلغاء التحديد» اتفعّل', !(await page.isDisabled('#clearSelBtn')));
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
check('تبديل القناة مسح التحديد', (await page.textContent('#pbSelCount')).trim() === '0', await page.textContent('#pbSelCount'));
check('«طباعة المحدد» رجع متعطّل بعد المسح', await page.isDisabled('#printSelectedBtn'));

// ⑥-ب 🔴 §AWB-MACHINE — Worker أقدم من v2.8.0 **بيمنع** طباعة S2، مش بيحذّر
// الفشل اللي البند ده اتكتب عشانه **صامت بالكامل**: Worker قديم بيصنّف
// بقاعدة «Send بس»، فبيرجّع `ok:true` لصف S2 وهو شايل **بوليصة شحنة الشحن**
// — والورق بيطلع، والكونسول نضيف. تحذير الهيدر مابيمنعش الدوسة، والثمن
// ملصق غلط على كرتونة. عشان كده الواجهة بترفض الصف نفسه.
// ⚠️ وصفوف الشحن (S1) **مش مفروض تتأثر** — تعطيلها كان هيوقّف قناة شغّالة.
await page.click('#chanBtn-awb'); await page.waitForTimeout(200);
// ⚠️ **مفيش مسح لـ`calls`** — بنود تانية بعدين مبنية على النداءات من أول
//    تحميل (زي «التحديث اتنادى تلقائيًا بعد الطباعة»). بناخد علامة ونقيس
//    **اللي بعدها** بس.
const callsBeforeStale = calls.length;
MOCK_NO_MACHINE = true;
await page.click('#printTableBody tr:has-text("#53409") input[type="checkbox"]');
await page.waitForTimeout(200);
check('اتحدد صف S2 لوحده', (await page.textContent('#pbSelCount')).trim() === '1', await page.textContent('#pbSelCount'));
await page.click('#printSelectedBtn');
await waitResult();
await page.waitForTimeout(300);
{
  const body = await page.textContent('#trackResultBody');
  check('🔴 صف S2 اتمنع على Worker قديم', body.includes('#53409'), body.slice(0,200));
  check('🔴 والسبب بيسمّي الـ Promote المطلوب', body.includes('v2.8.0'), body.slice(0,300));
  const since = calls.slice(callsBeforeStale);
  check('🔴 مفيش أي /track اتبعت (مفيش كتابة على شوبيفاي)',
        !since.some(c => c.path === '/track'), JSON.stringify(since.map(c=>c.path||c.action)));
  check('🔴 ومفيش نداء bosta_awb أصلاً (البوليصة ما اتجابتش)',
        !since.some(c => c.action === 'bosta_awb'), '');
}
await page.click('#trackResultOverlay .btn-primary'); await page.waitForTimeout(200);
MOCK_NO_MACHINE = false;
// ⚠️ الرجوع لقناة تانية **شرط** مش تنضيف: ⑦ بتضغط `#chanBtn-awb` عشان
//    تختارها، وضغطة تانية على القناة المختارة أصلاً **بتطفيها** — فالطباعة
//    بتفضل مقفولة و⑦ بتفشل لسبب مالوش علاقة بالكود. والتبديل بيمسح
//    التحديد لوحده (§CHANNEL-OFF).
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
// ⚠️ الحجز والقفل بتوع المحاولة الممنوعة بيتمسحوا — بند الترتيب في ⑧
//    بيقارن المصفوفة **بالتساوي التام**، فأي أثر من هنا بيفشّله لسبب
//    مالوش علاقة بالكود.
printHits.length = 0;

// ⑦ دفعة بوسطة كاملة
await page.click('#chanBtn-awb'); await page.waitForTimeout(200);
await page.click('#selectAllVisibleBtn'); await page.waitForTimeout(200);
await page.click('#printSelectedBtn');
await page.waitForSelector('#gateOverlay.open', { timeout:10000 });
const gate = await page.textContent('#pgBody');
check('البوابة اتفتحت', true);
check('#53400 في البوابة بفرق تحصيل', gate.includes('#53400') && gate.includes('فرق'), '');
check('#53401 في البوابة كفاتورة لاغية', gate.includes('#53401'));
check('#53402 (مش على بوسطة) مش في البوابة', !gate.includes('#53402'));
const boxes = await page.$$('#pgBody [data-gate-need]');
// 🔴 **سؤال واحد لكل أوردر** من v1.18.0 — «عدّلت الشحنة على بوسطة» اتشال
//    بقرار. البند بيقفل على العدد **والنص** مع بعض: عدد لوحده كان هيعدّي
//    لو السؤالين اتبدلوا بواحد تاني.
check('🔴 عدد مربعات الإقرار = 2 (أوردرين × سؤال واحد)', boxes.length === 2, String(boxes.length));
check('🔴 سؤال «قطعت الورقة القديمة» موجود', gate.includes('قطعت الورقة القديمة'));
check('🔴 سؤال «عدّلت الشحنة على بوسطة» اتشال', !gate.includes('عدّلت الشحنة على بوسطة'));
// §LAST-DOC — الشارة جوّه البوابة: #53401 آخر طباعة له **فاتورة** وهو
// دلوقتي في قناة بوسطة، يعني الورقة اللي في المخزن من نوع تاني خالص.
check('🔴 شارة «آخر طباعة: فاتورة» في البوابة', gate.includes('آخر طباعة: فاتورة'), '');
check('«اطبع الكل» متعطّل قبل الإقرار', await page.isDisabled('#pgPrintAllBtn'));
check('«إلغاء» شغّال دايمًا', !(await page.isDisabled('#pgCancelBtn')));

// علّم مربع واحد بس — لازم يفضل متعطّل (ده اللي بيمسك باج «كل صف» بدل «كل مربع»)
await boxes[0].check(); await page.waitForTimeout(100);
check('مربع واحد مش كفاية — الزرار لسه متعطّل', await page.isDisabled('#pgPrintAllBtn'));
for (const b of boxes) await b.check();
await page.waitForTimeout(150);
check('بعد كل المربعات — الزرار اتفعّل', !(await page.isDisabled('#pgPrintAllBtn')));

await page.click('#pgPrintAllBtn');
await waitResult();
await page.waitForTimeout(400);

// ⑧ نداءات الـ Worker
const awbCall = calls.filter(c => c.action === 'bosta_awb').pop();
check('bosta_awb اتنادى بـ 3 معرّفات', awbCall?.body?.deliveryIds?.length === 3, JSON.stringify(awbCall?.body));
// 🔴 §BOSTA-S2 — صف S2 لازم ياخد **معرّف شحنة الاستبدال** مش شحنة الشحن.
//    ده البند اللي بيمنع «ملصق غلط على كرتونة»، وهو السبب الوحيد اللي
//    خلّى S2 مخفية من 07-09-2026 لحد v1.24.0.
check('🔴 البوليصة المطلوبة لصف S2 هي شحنة الاستبدال',
      (awbCall?.body?.deliveryIds || []).includes('dlEX11'), JSON.stringify(awbCall?.body?.deliveryIds));
const look = calls.filter(c => c.action === 'bosta_lookup').pop();
check('🔴 الماكينة اتبعتت مع كل أوردر في bosta_lookup',
      (look?.body?.orders || []).every(o => o.machine === 'S1' || o.machine === 'S2') &&
      (look?.body?.orders || []).some(o => o.machine === 'S2'),
      JSON.stringify((look?.body?.orders || []).map(o => [o.name, o.machine])));
const tracks = calls.filter(c => c.path === '/track');
check('/track اتنادى 3 مرات', tracks.length === 3, String(tracks.length));
// 🔴 `type` = **الماكينة**، وبقت من الصف مش ثابتة على S1 (v1.24.0). تثبيتها
//    كان معناه إن طباعة بوليصة الاستبدال تكتب `Ready` على `manual_status`
//    بتاع أوردر اتشحن خلاص — كتابة صامتة على الماكينة الغلط.
check('🔴 /track بعت type=S1 لصفوف الشحن و type=S2 لصف الاستبدال',
      tracks.filter(t => t.body.type === 'S1').length === 2 &&
      tracks.filter(t => t.body.type === 'S2').length === 1,
      JSON.stringify(tracks.map(t => [t.body.orderNumber, t.body.type])));
check('/track بعت doc=AWB (المستند) على الاتنين',  tracks.every(t => t.body.doc  === 'AWB'), JSON.stringify(tracks.map(t=>t.body.doc)));
check('/track بعت بيانات الشحنة',      tracks.every(t => t.body.bosta?.trackingNumber), '');
// 🔴 السؤال اتشال ⇒ **الإقرار مايتبعتش**. إقرار مكتوب في D1 عن سؤال
//    محدش عرضه على الموظف = كذب في السجل، وده أسوأ من غياب المفتاح.
check('🔴 الإقرار مافيهوش bostaUpdated (السؤال اتشال)',
      tracks.every(t => t.body.guard?.bostaUpdated === undefined), JSON.stringify(tracks.map(t=>t.body.guard)));
// 🔴 الإقرار بيتبعت من **الصفوف اللي البوابة سألتها بس** (٢ من ٣). صف S2
//    هنا نضيف — ما اتسألش، فمابيبعتش `guard` خالص: إقرار مكتوب في D1 عن
//    سؤال محدش عرضه = كذب في السجل (نفس قاعدة `bostaUpdated`).
check('الإقرار فيه cutConfirmed في صفوف البوابة بس',
      tracks.filter(t => t.body.guard).length === 2 &&
      tracks.filter(t => t.body.guard).every(t => t.body.guard.cutConfirmed === true),
      JSON.stringify(tracks.map(t => [t.body.orderNumber, !!t.body.guard])));
check('مفيش أي نداء /invoice في مسار بوسطة', !calls.some(c => c.path === '/invoice'));

// ⑨ نافذة النتيجة
const res = await page.textContent('#trackResultBody');
check('#53402 اتعرض بسبب «ما اترفعش»', res.includes('#53402') && res.includes('ما اترفعش'), '');
check('شارة البوليصة ظاهرة', res.includes('بوليصة'));
// 🔴 §AWB — البوليصة بتتفتح في تاب جديد من v1.12.0. البنود دي بتقفل
//    على **ترتيب** الخطوات: التاب بيتحجز فاضي عند الضغطة (`preopen`)
//    وبيتوجّه للملف بعدين (`nav`). لو الحجز اتأخر لبعد نداءات بوسطة،
//    كروم بيمنع الـ popup في اليوم العادي.
check('🔴 لوحة المعاينة القديمة اتشالت', (await page.$$('#awbPanel')).length === 0);
check('🔴 التاب اتحجز عند الضغطة (قبل نداءات بوسطة)', printHits.includes('preopen'), JSON.stringify(printHits));
check('🔴 التاب اتوجّه للبوليصة', printHits.includes('nav'), JSON.stringify(printHits));
// 🔴 §AWB-TAB (v1.18.0) — **الترتيب هو البند**: التاب المحجوز بيتقفل
//    (`close`) قبل ما البوابة تظهر، وبيترجع يتحجز (`preopen`) من ضغطة
//    «اطبع» جوّاها، وبعدين بيتوجّه (`nav`). من غير القفل ده، شاشة
//    «🚚 جاري تحضير البوليصة…» بتقعد في تاب جنب الموظف **وهو لسه ما
//    أقرّش بقطع الورقة** — وبتفضل قاعدة طول ما النافذة مفتوحة.
check('🔴 الترتيب: حجز ← قفل عند البوابة ← حجز من ضغطة «اطبع» ← توجيه',
      JSON.stringify(printHits.filter(h => h !== 'print')) === JSON.stringify(['preopen','close','preopen','nav','close']),
      JSON.stringify(printHits));
check('🔴 التوجيه لملف blob مش لحاجة تانية',
      await page.evaluate(() => (window.__awbNav||[]).every(u => String(u).startsWith('blob:'))),
      await page.evaluate(() => JSON.stringify(window.__awbNav)));
check('🔴 الشريط الاحتياطي ما ظهرش (التاب اتفتح فعلاً)', !(await page.isVisible('#awbFallback')));
check('🔴 مفيش iframe معاينة للبوليصة', (await page.$$('#awbFrame')).length === 0);

// 🔴 §JOB-TITLE — اسم التاب جوّه ملف الـ PDF نفسه (`/Title` بإلحاق).
//    البند بيقرا **البلوب اللي اتوجّه له التاب فعلاً** — مش الدالة لوحدها.
{
  const info = await page.evaluate(async () => {
    const u = (window.__awbNav || []).pop();
    if (!u) return null;
    const b = new Uint8Array(await (await fetch(u)).arrayBuffer());
    let raw = ''; for (const c of b) raw += String.fromCharCode(c);
    const m = raw.match(/\/Title <([0-9A-F]+)>/);
    let title = null;
    if (m) { title = ''; for (let i = 4; i < m[1].length; i += 4) title += String.fromCharCode(parseInt(m[1].slice(i, i+4), 16)); }
    return { title, startsPdf: raw.startsWith('%PDF-'), eofs: (raw.match(/%%EOF/g) || []).length };
  });
  check('🔴 الملف لسه PDF سليم ومحتفظ بـ %%EOF الأصلي',
        !!info && info.startsPdf && info.eofs === 2, JSON.stringify(info));
  // الدفعة اتطبع فيها **٣** أوردرات — أوردرين S1 وصف S2 (#53402 مش على
  // بوسطة فاتشال قبل الطباعة).
  check('🔴 عنوان الملف = «يوم-شهر-سنة - ساعة.دقيقة - عدد 3 - بوسطة»',
        !!info && /^\d{2}-\d{2}-\d{4} - \d{2}\.\d{2} - عدد 3 - بوسطة$/.test(info.title || ''),
        JSON.stringify(info));
}
// نفس الصيغة بالحرف لقنوات الفاتورة — الاسم واحد للاتنين بقرار.
{
  const t = await page.evaluate(() => [printJobTitle(21,'invoice'), printJobTitle(4,'showroom'), printJobTitle(3,'awb')]);
  check('🔴 اسم مهمة الفاتورة بينتهي بـ «عدد 21 - مناديب»', /عدد 21 - مناديب$/.test(t[0]), t[0]);
  check('🔴 وشو روم بينتهي بـ «عدد 4 - شو روم»',           /عدد 4 - شو روم$/.test(t[1]),  t[1]);
  check('🔴 وبوسطة بينتهي بـ «عدد 3 - بوسطة»',             /عدد 3 - بوسطة$/.test(t[2]),   t[2]);
}


// ⑩ 🔴 §JUST-PRINTED — الأوردر المطبوع بيختفي من الطابور **فورًا**، رغم إن
//    الـ Worker الوهمي لسه بيرجّعه في `/orders` (زي فهرس شوبيفاي بالظبط).
const ordersAfter = calls.filter(c => c.path === '/orders').length;
check('🔴 التحديث اتنادى تلقائيًا بعد الطباعة', ordersAfter >= 2, String(ordersAfter));
await page.click('#trackResultOverlay .btn-primary');   // اقفل نافذة النتيجة
await page.waitForTimeout(400);
const afterBody = await page.textContent('#printTableBody');
check('🔴 #53400 المطبوع اتشال من الطابور', !afterBody.includes('#53400'), afterBody.slice(0,200));
check('🔴 #53401 المطبوع اتشال من الطابور', !afterBody.includes('#53401'), '');
check('🔴 #53402 (ما اتطبعش) لسه في الطابور', afterBody.includes('#53402'), '');
check('🔴 عدّاد بوسطة نزل لـ 1', await n('awb')==='1', await n('awb'));
check('🔴 بادج «طباعة الكل» نزل مع الجدول', (await page.textContent('#pbAllCount')).trim() === '1',
      await page.textContent('#pbAllCount'));

console.log('\n── ② انحدار: مسار الفاتورة (قاهرة+جيزة · شو روم) ──');
await page.reload();
await page.waitForSelector('#printDashboard', { state:'visible', timeout:15000 });
await page.waitForTimeout(400);
calls.length = 0;

// ── انحدار: مسار الفاتورة (قاهرة+جيزة) لسه شغّال زي ما هو ──
// ⚠️ الريلود بيرجّع الصفحة لـ **بلا قناة** (v1.13.0) — فالاختيار صريح هنا.
//    قبل كده كانت بتفتح على قاهرة+جيزة لوحدها.
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
check('القناة المختارة = فاتورة قاهرة+جيزة', (await page.getAttribute('#chanBtn-invoice','class')).includes('active'));
await page.click('#selectAllVisibleBtn'); await page.waitForTimeout(200);
check('اتحدد أوردر قاهرة+جيزة واحد', (await page.textContent('#pbSelCount')).trim() === '1', await page.textContent('#pbSelCount'));

await page.click('#printSelectedBtn');
await waitResult();
await page.waitForTimeout(300);

check('نادى /invoice (مسار الفاتورة) مش bosta_lookup', calls.some(c=>c.path==='/invoice') && !calls.some(c=>c.action==='bosta_lookup'),
      JSON.stringify(calls.map(c=>c.action||c.path)));
check('مفيش نداء bosta_awb في مسار الفاتورة', !calls.some(c=>c.action==='bosta_awb'));
const res2 = await page.textContent('#trackResultBody');
check('الأوردر الفاشل اتعرض بالاسم (فشل جزئي)', res2.includes('#53404'), res2.slice(0,200));
check('البوابة ما اتفتحتش لأوردر نضيف', !(await page.isVisible('#gateOverlay.open')));

// شو روم قناة منفصلة وبتطبع فاتورة برضه
await page.click('#trackResultOverlay .btn-primary'); await page.waitForTimeout(200);
await page.click('#chanBtn-showroom'); await page.waitForTimeout(250);
check('قناة شو روم فيها صف واحد', (await page.$$('#printTableBody tr')).length === 1);
check('عمود القناة بيقول شو روم', (await page.textContent('#printTableBody')).includes('شو روم'));
// §LAST-DOC — والاتجاه التاني: #53405 آخر طباعة له **بوليصة** وهو دلوقتي
// في قناة فاتورة. ⚠️ والمقارنة على **المستند** مش على اسم القناة — «شو
// روم» و«مناديب» الاتنين بيطبعوا فاتورة، فالانتقال بينهم مش تحذير.
{
  const html = await page.innerHTML('#printTableBody');
  check('🔴 #53405 عليه «آخر طباعة: بوليصة بوسطة» بتحذير',
        html.includes('doc-mismatch') && html.includes('آخر طباعة: بوليصة بوسطة'), html.slice(0,300));
}


console.log('\n── ③ إعادة طباعة أوردر بوسطة خرج من الطابور ──');
// 🔴 الفخ اللي البند ده اتكتب عشانه: صف `/lookup` بيعدّي على نفس البوابة
//    ونفس مسار الطباعة. لو `channel` غاب منه، الصف بيتقري «بلا قناة»
//    وأوردر بوسطة بيتطبعله **فاتورة شوبيفاي بدل البوليصة** — من غير أي خطأ.
calls.length = 0;
await page.evaluate(() => openReprintFor('53410', '10'));
await page.waitForSelector('#rpActions', { state:'visible', timeout:10000 });
check('كارت إعادة الطباعة اتفتح', await page.isVisible('#reprintCard.open'));
check('نادى /lookup', calls.some(c => c.path === '/lookup'));

await page.click('#rpPrintBtn');
await page.waitForSelector('#gateOverlay.open', { timeout:10000 });
// الأوردر ده حالته `Ready` وما اتعدّلش، فمفيش إقرار مطلوب — البوابة بتتفتح
// على تنبيه 🟡 «سبق طباعته» بس.
// 🔴 والبند ده بيحرس على حالة **بوابة بلا إقرارات**: زرار «اطبع الكل» لازم
//    يفضل **شغّال**. شرط `boxes.length > 0` في `gateSyncState` كان بيقفله
//    للأبد على كل دفعة سبق طباعتها — اتمسك هنا.
const rpBoxes = await page.$$('#pgBody [data-gate-need]');
check('البوابة فتحت على تنبيه بلا إقرارات', rpBoxes.length === 0, String(rpBoxes.length));
check('«سبق طباعته» ظاهر', (await page.textContent('#pgBody')).includes('سبق طباعتهم'));
check('🔴 «اطبع الكل» شغّال مع بوابة بلا إقرارات', !(await page.isDisabled('#pgPrintAllBtn')));
await page.click('#pgPrintAllBtn');
await waitResult();
await page.waitForTimeout(300);

check('🔴 نادى bosta_awb — مش /invoice', calls.some(c=>c.action==='bosta_awb') && !calls.some(c=>c.path==='/invoice'),
      JSON.stringify(calls.map(c=>c.action||c.path)));
const rpTrack = calls.filter(c => c.path === '/track');
check('/track بعت doc=AWB في إعادة الطباعة', rpTrack.length===1 && rpTrack[0].body.doc==='AWB',
      JSON.stringify(rpTrack.map(t=>({type:t.body.type,doc:t.body.doc}))));
check('مفيش إقرار متبعت (مفيش فعل مطلوب)', !rpTrack[0]?.body?.guard, JSON.stringify(rpTrack[0]?.body?.guard));

// ══════════════════════════════════════════════════════════════
// ④ §LOG-CHAN — تاب السجل: عمودان بدل عمود (v1.20.0)
// ══════════════════════════════════════════════════════════════
//
// 🔴 **البند اللي القسم ده اتكتب عشانه:** العمود القديم كان بيخلط
//    `AWB` (مستند) مع `عادي`/`استبدال-استرجاع` (نوع أوردر) في خانة واحدة.
//    الفحص بيقفل التلاتة مع بعض: العمودان موجودان · كل صف بياخد القيمة
//    الصح في العمود الصح · والصف القديم اللي مالوش زون بيقول `—` **مش
//    قيمة مخمّنة**.
console.log('\n── ④ §LOG-CHAN — عمودا تاب السجل ──');
// ⚠️ نافذة نتيجة الطباعة بتاعة المجموعة ③ لسه مفتوحة وبتعترض أي ضغطة —
//    لازم تتقفل الأول (اتمسك فعلاً وقت الكتابة: الضغطة بتفضل تعيد ٣٠ ثانية).
await page.evaluate(() => closeTrackResult());
await page.waitForSelector('#trackResultOverlay.open', { state:'hidden', timeout:5000 });
await page.click('#tabLog');
await page.waitForTimeout(400);

const logThs = await page.$$eval('#logTableMount thead th', ths => ths.map(e => e.textContent.replace(/[▲▼●]/g, '').trim()));
check('🔴 عمودا «نوع الأوردر» و«نوع الفاتورة» في السجل',
      logThs.some(t => t.startsWith('نوع الأوردر')) && logThs.some(t => t.startsWith('نوع الفاتورة')),
      logThs.join(' | '));
check('🔴 خلايا صف السجل = أعمدة الهيدر (٨)',
      (await page.$$('#logTableMount tbody tr:first-child td')).length === logThs.length && logThs.length === 8,
      `td=${(await page.$$('#logTableMount tbody tr:first-child td')).length} th=${logThs.length}`);

const resCells = await page.$eval('#logTableMount tbody', b => Object.fromEntries([...b.querySelectorAll('tr')].map(tr => {
  const td = [...tr.querySelectorAll('td')];
  return [td[2].textContent.trim().replace('#',''), { text: td[7].textContent.replace(/\s+/g,' ').trim(), bold: td[7].querySelectorAll('b').length }];
})));
check('«النتيجة»: تم / تم جزئيًا / — للصف القديم',
      resCells['53400']?.text === '✓ تم' && resCells['53401']?.text.startsWith('⚠ تم جزئيًا') && resCells['53390']?.text === '—',
      JSON.stringify(resCells));
check('🔴 سبب التحذير ظاهر تحت البادج ومتهرّب', resCells['53401']?.text.includes('<b>boom</b>') && resCells['53401']?.bold === 0, JSON.stringify(resCells['53401']));
await page.evaluate(() => logTable.setFilter('result', ['warning', 'not_found']));
await page.waitForTimeout(500);
check('فلتر «النتيجة» بيتبعت للـ Worker', LOG_QUERIES.at(-1)?.results === 'warning,not_found', JSON.stringify(LOG_QUERIES.at(-1)));
await page.evaluate(() => logTable.clear());
await page.waitForTimeout(500);

// صف بوسطة: عمود D1 بيقول `AWB` — والعمودان لازم يقولوا «عادي» + «بوسطة».
// ⛔ لو «عادي» طلعت `—` يبقى `machine` مش بيتقرا، ولو «بوسطة» طلعت `—`
//    يبقى الـ Worker مابيرجّعش `chan` — والاتنين عمود فاضي على الشاشة.
const logCells = await page.$eval('#logTableMount tbody', b =>
  Object.fromEntries([...b.querySelectorAll('tr')].map(tr => {
    const td = [...tr.querySelectorAll('td')];
    return [td[2].textContent.trim().replace('#',''),
            { otype: td[3].textContent.trim(), chan: td[4].textContent.trim() }];
  })));
check('🔴 صف بوسطة: «عادي» + «بوسطة» (مش AWB في خانة النوع)',
      logCells['53400']?.otype === 'عادي' && logCells['53400']?.chan === 'بوسطة',
      JSON.stringify(logCells['53400']));
check('🔴 صف فاتورة مناديب: «عادي» + «مناديب»',
      logCells['53401']?.otype === 'عادي' && logCells['53401']?.chan === 'مناديب',
      JSON.stringify(logCells['53401']));
check('🔴 صف شو روم: «استبدال/استرجاع» + «شو روم»',
      logCells['53390']?.otype === 'استبدال/استرجاع' && logCells['53390']?.chan === 'شو روم',
      JSON.stringify(logCells['53390']));
// 🔴 الصف القديم — «مش معروف» لازم تفضل فاضية. تعويضها بزون الأوردر الحالي
//    تخمين، والزون بيتغيّر بعد الطباعة.
check('🔴 الصف القديم بلا زون: «نوع الفاتورة» = —  والنوع لسه شغّال',
      logCells['53399']?.chan === '—' && logCells['53399']?.otype === 'عادي',
      JSON.stringify(logCells['53399']));
// ⛔ صفر ذكر لـ `AWB` في خانات الجدول — القيمة دي عمود D1 مش لغة الموظف.
check('🔴 صفر «AWB» في خلايا نوع الأوردر/الفاتورة',
      !Object.values(logCells).some(v => v.otype === 'AWB' || v.chan === 'AWB'),
      JSON.stringify(logCells));
// مربعا العدّ بيعدّوا **نوع الأوردر** — طباعة بوسطة طباعة S1 فعلاً.
check('🔴 مربع «عادي» بيعدّ صفوف بوسطة كمان (٤ مش ٢)',
      (await page.textContent('#logKpiS1')).trim() === '4',
      await page.textContent('#logKpiS1'));

// الفلترة على السيرفر — الفلتر بيروح باراميتر والجدول بيعرض اللي رجع
await page.evaluate(() => logTable.setFilter('chan', ['awb']));
await page.waitForTimeout(400);
check('🔴 فلتر «نوع الفاتورة» = بوسطة بيتبعت للـ Worker', LOG_QUERIES.at(-1)?.chans === 'awb', JSON.stringify(LOG_QUERIES.at(-1)));
check('وبيسيب صفّين', (await page.$$('#logTableMount tbody tr')).length === 2,
      String((await page.$$('#logTableMount tbody tr')).length));
await page.evaluate(() => logTable.clear());
await page.waitForTimeout(400);
check('مسح الفلاتر بيرجّع الكل من غير باراميتر', !LOG_QUERIES.at(-1)?.chans && (await page.$$('#logTableMount tbody tr')).length === 5);
check('🔴 قمع ▽ المشترك مش على جدول السجل', (await page.$$('#panelLog .eco-hf')).length === 0);
check('🔴 الصفحة مابتناديش `/logs` خالص (السجل من السيرفر)', LOGS_CALLS === 0, String(LOGS_CALLS));

// ③-هـ الطابور من الكاش: العدّادات بتتجاب بـ`print_summary` من غير جلب طابور جديد
{
  await page.reload(); await page.waitForTimeout(1800);
  const s0 = SUMMARY_CALLS, o0 = calls.filter(c => c.path === '/orders').length;
  await page.reload(); await page.waitForTimeout(1800);
  check('🔴 الفتح من الكاش = ملخّص طازة بلا `/orders`', SUMMARY_CALLS === s0 + 1 && calls.filter(c => c.path === '/orders').length === o0,
        `summary ${s0}→${SUMMARY_CALLS}`);
  check('وعدّاد «مرات الطباعة» متحسب', await page.evaluate(() => printCountsMap['53401'] === 1 && !!printLastDocMap['53401']));
}

// ⑩ §WHEREABOUTS-GUARD (v1.65.0 · قرار أحمد 26-10-2026) — عهدة الطرد لازم تكون فاضية
console.log('\n── ⑩ حارس عهدة الطرد ─────────────────────────');
const resetToQueue = async () => {
  await page.reload(); await page.waitForSelector('#printDashboard', { state:'visible', timeout:15000 });
  await page.waitForTimeout(600);
};
const closeResult = async () => { await page.evaluate(() => closeTrackResult()); await page.waitForTimeout(150); };
const clickGatePrintIfAny = async () => {
  await page.waitForTimeout(500);
  if (await page.isVisible('#gateOverlay.open')) {
    for (const b of await page.$$('#pgBody [data-gate-need]')) await b.check();
    await page.click('#pgPrintAllBtn');
  }
};

// ①-أ: أوردر واحد موقوف (S1 · Office) والباقي بيكمّل — مسار الفاتورة
await resetToQueue();
WH_BLOCK.clear(); WH_OTHER.clear(); WH_MODE = 'ok';
WH_BLOCK.set('gid://shopify/Order/5|S1', 'Office');
WH_OTHER.set('gid://shopify/Order/5|S1', null);
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
const before = calls.length;
await page.click('#printAllBtn');
await clickGatePrintIfAny();
await waitResult();
await page.waitForTimeout(400);
const whCalls = calls.slice(before);
const pre = whCalls.filter(c => c.path === '/precheck-whereabouts');
check('الفحص اتنادى مرة واحدة للدفعة', pre.length === 1, String(pre.length));
check('🔴 الماكينة اتبعتت مع كل أوردر (type)', (pre[0]?.body?.orders||[]).every(o => o.type === 'S1' || o.type === 'S2') && (pre[0]?.body?.orders||[]).length >= 1,
      JSON.stringify(pre[0]?.body));
const invIds = whCalls.filter(c => c.path === '/invoice').map(c => c.body.orderId);
check('🔴 الأوردر الموقوف ما اتجابش له /invoice', !invIds.includes('gid://shopify/Order/5'), JSON.stringify(invIds));
check('🔴 الدفعة كلها موقوفة (أوردر واحد) = صفر /invoice', invIds.length === 0, JSON.stringify(invIds));
check('🔴 مفيش /track للموقوف', !whCalls.filter(c => c.path === '/track').some(c => c.body.orderId === 'gid://shopify/Order/5'));
const modalTxt = await page.innerText('#trackResultBody');
check('النافذة بتقول إنه اتوقف قبل الطباعة', modalTxt.includes('اتوقف قبل الطباعة') && modalTxt.includes('#53404'), modalTxt.slice(0,300));
check('🔴 النافذة فيها اسم الميتافيلد (ماكينة S1)', modalTxt.includes('custom.package_whereabouts_s1'));
check('🔴 النافذة فيها القيمة Office', modalTxt.includes('Office'));
check('النافذة بتبيّن الميتافيلد التاني «للعلم» وإنه فاضي', modalTxt.includes('custom.package_whereabouts_s2') && modalTxt.includes('(فاضي)'));
check('النافذة فيها الحالة الحالية للأوردر', modalTxt.includes('الحالة الحالية'));
await closeResult();

// ①-ب: S2 — `_s2` فيه قيمة → موقوف، ومابيروحش bosta_lookup (مفيش `not_found` كدب)
await resetToQueue();
WH_BLOCK.clear(); WH_BLOCK.set('gid://shopify/Order/11|S2', 'Office');
await page.click('#chanBtn-awb'); await page.waitForTimeout(200);
{
  const b0 = calls.length;
  await page.click('#printAllBtn'); await clickGatePrintIfAny();
  await waitResult(); await page.waitForTimeout(400);
  const seg = calls.slice(b0);
  const look3 = seg.filter(c => c.action === 'bosta_lookup').pop();
  check('🔴 الأوردر الموقوف (S2) مش في bosta_lookup',
        !(look3?.body?.orders||[]).some(o => o.name === '#53409'), JSON.stringify((look3?.body?.orders||[]).map(o=>o.name)));
  check('🔴 ولا /track اتبعت للموقوف', !seg.filter(c => c.path === '/track').some(c => c.body.orderNumber === '#53409'));
  check('🔴 والباقي كمّل — /track اتبعت لأوردرات تانية في نفس الدفعة',
        seg.filter(c => c.path === '/track').length >= 1, JSON.stringify(seg.map(c=>c.path||c.action)));
  check('🔴 صف `not_found` ما اتكتبش للموقوف (مش في bosta_lookup أصلاً)', !(look3?.body?.orders||[]).some(o => o.name === '#53409'));
  const t = await page.innerText('#trackResultBody');
  check('🔴 النافذة فيها `_s2` والقيمة Office ووصفها', t.includes('custom.package_whereabouts_s2') && t.includes('Office') && t.includes('المكتب'), t.slice(0,300));
  await closeResult();
}

// ①-ج: S2 — الحقل `_s1` فيه قيمة بس مش بيتفحص (الماكينة S2) → مش موقوف (الأوردر لسه في الطابور لأنه اتوقف قبل كده)
await resetToQueue();
WH_BLOCK.clear(); WH_MODE = 'ok';
WH_BLOCK.set('gid://shopify/Order/11|S1', 'Courier');      // مش ماكينة الصف → مالوش أثر
WH_BLOCK.set('gid://shopify/Order/11|S2', ' Warehouse ');  // ماكينة الصف بس Warehouse → مسموح (v1.66.0)
await page.click('#chanBtn-awb'); await page.waitForTimeout(200);
{
  const b0 = calls.length;
  await page.click('#printAllBtn'); await clickGatePrintIfAny();
  await waitResult(); await page.waitForTimeout(400);
  const look2 = calls.slice(b0).filter(c => c.action === 'bosta_lookup').pop();
  check('🔴 S2 مع `_s1` عليه قيمة و`_s2` = Warehouse → مش موقوف (Warehouse مسموحة)',
        (look2?.body?.orders||[]).some(o => o.machine === 'S2'), JSON.stringify((look2?.body?.orders||[]).map(o=>[o.name,o.machine])));
  await closeResult();
}

// ①-د: الفحص نفسه فشل → كله موقوف (مش متأكدين) والسبب مكتوب، وصفر كتابة
for (const [mode, expect] of [['down', 'اختبار'], ['old404', 'v2.11.0']]) {
  await resetToQueue(); WH_MODE = mode; WH_BLOCK.clear();
  await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
  const b0 = calls.length;
  await page.click('#printAllBtn');
  await waitResult(); await page.waitForTimeout(400);
  const seg = calls.slice(b0);
  const t = await page.innerText('#trackResultBody');
  check(`🔴 فشل الفحص (${mode}) = صفر /invoice وصفر /track`, !seg.some(c => c.path === '/invoice' || c.path === '/track'));
  check(`🔴 فشل الفحص (${mode}) = السبب مكتوب والأوردرات موقوفة`, t.includes('اتوقف قبل الطباعة') && t.includes('مش متأكدين') && t.includes(expect), t.slice(0,300));
  await closeResult();
}

// ①-هـ: الأوردر ما رجعش من شوبيفاي → موقوف «مش متأكد»
await resetToQueue(); WH_MODE = 'missing'; WH_BLOCK.clear();
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
await page.click('#printAllBtn'); await clickGatePrintIfAny();
await waitResult(); await page.waitForTimeout(400);
{
  const t = await page.innerText('#trackResultBody');
  check('🔴 أوردر ما رجعش من شوبيفاي = موقوف «مش متأكد»', t.includes('#53404') && t.includes('ما رجعش من شوبيفاي') && t.includes('مش متأكد'), t.slice(0,300));
  await closeResult();
}
WH_MODE = 'ok'; WH_BLOCK.clear();

// ══════════════════════════════════════════════════════════════
// ⑪ §PENDING + §REPRINT-TAB (v1.114.0) — التسجيل بعد «طبعت تمام»
// ══════════════════════════════════════════════════════════════
console.log('\n── ⑪ «طبعت بنجاح؟» وتاب إعادة الطباعة ──');
const freshQueue = async () => { await page.evaluate(() => sessionStorage.removeItem('woc_queue_print')); await resetToQueue(); };
INVOICE_OK = true;
const tracksSince = b => calls.slice(b).filter(c => c.path === '/track');
const acts = (b, a) => calls.slice(b).filter(c => c.action === a);
const pendingLS = () => page.evaluate(() => localStorage.getItem('warehouse_ops_print_pending'));
const printInvoiceChan = async () => {
  await freshQueue();
  await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
  await page.click('#printAllBtn'); await clickGatePrintIfAny();
  await page.waitForSelector('#confirmOverlay.open', { timeout:15000 }); await page.waitForTimeout(700);
};

await page.evaluate(() => localStorage.removeItem('warehouse_ops_print_pending'));
printHits.length = 0;
let b0 = calls.length;
await printInvoiceChan();
check('🔴 الفاتورة اتكتبت في تاب خارجي واتطبعت منه', printHits.includes('tabprint'), JSON.stringify(printHits));
check('🔴 مفيش /track قبل «طبعت تمام»', tracksSince(b0).length === 0, String(tracksSince(b0).length));
check('الأوردر اتحجز على السيرفر', acts(b0, 'hold_acquire').length === 1);
check('العنوان «طبعت بنجاح؟»', (await page.textContent('#pcTitle')).trim() === 'طبعت بنجاح؟');
check('الأزرار: طبعت تمام · إعادة الطباعة · إلغاء الطباعة',
  (await page.$$eval('#confirmOverlay .pg-actions button', b => b.map(x => x.textContent.trim()).join('|'))) === 'طبعت تمام|إعادة الطباعة|إلغاء الطباعة');
check('نفس السؤال على تاب الفاتورة ومخفي في الطباعة',
  await page.evaluate(() => { const h = window.__tabDocs.at(-1); return h.includes('طبعت بنجاح؟') && h.includes('@media print { .pc-bar { display: none !important; } }'); }));
check('🔴 localStorage بأرقام الأوردرات بس (بلا اسم عميل)', (await pendingLS()).includes('#53404') && !(await pendingLS()).includes('كريم'));
// refresh → السؤال يرجع، وإعادة الطباعة بتجيب الفاتورة تاني من غير تسجيل
await page.reload(); await page.waitForSelector('#confirmOverlay.open', { timeout:15000 }); await page.waitForTimeout(500);
check('🔴 بعد refresh السؤال رجع', await page.isVisible('#confirmOverlay'));
b0 = calls.length; printHits.length = 0;
await page.click('#pcAgainBtn'); await page.waitForTimeout(1200);
check('🔴 «إعادة الطباعة» طبعت من غير أي تسجيل', printHits.includes('tabprint') && tracksSince(b0).length === 0 && calls.slice(b0).some(c => c.path === '/invoice'),
      JSON.stringify([printHits, calls.slice(b0).map(c=>c.path||c.action)]));
// إلغاء → لا تسجيل، فك الحجز، والأوردر يفضل في الطابور
b0 = calls.length;
await page.click('#pcCancelBtn'); await page.waitForTimeout(900);
check('🔴 «إلغاء الطباعة» = صفر /track وفك الحجز', tracksSince(b0).length === 0 && acts(b0, 'hold_release').length >= 1);
check('النافذة اتقفلت والدفعة اتمسحت', !(await page.isVisible('#confirmOverlay')) && (await pendingLS()) === null);
check('الأوردر لسه في الطابور', (await page.textContent('#printTableBody')).includes('#53404'));

// تمام من تاب الفاتورة → تسجيل بالحالة وقت الطباعة
b0 = calls.length;
await printInvoiceChan();
await page.evaluate(() => window.__bar.ok()); await page.waitForSelector('#trackResultOverlay.open', { timeout:15000 });
const okT = tracksSince(b0);
check('🔴 «طبعت تمام» من التاب سجّل بـ holdId و expectedStatus وقت الطباعة',
      okT.length === 1 && okT[0].body.expectedStatus === 'Confirmed' && !!okT[0].body.holdId && !okT[0].body.reprint, JSON.stringify(okT.map(t=>t.body)));
await closeResult();

// أوردر اتحجز على جهاز تاني → يتوقف قبل الطباعة
BUSY.add('5'); b0 = calls.length;
await freshQueue(); await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
await page.click('#printAllBtn'); await clickGatePrintIfAny(); await page.waitForSelector('#trackResultOverlay.open', { timeout:15000 });
check('🔴 المحجوز على جهاز تاني اتوقف بالنص المتفق عليه', (await page.textContent('#trackResultBody')).includes('جاري الطباعة على جهاز آخر')
      && !calls.slice(b0).some(c => c.path === '/invoice'));
BUSY.clear(); await closeResult();

// اتعدّل بين التحميل والطباعة → يتوقف
STATUS_OVERRIDE['5'] = 'Cancelled'; b0 = calls.length;
await freshQueue(); await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
await page.click('#printAllBtn'); await page.waitForSelector('#trackResultOverlay.open', { timeout:15000 });
check('🔴 اتغيّرت حالته قبل الطباعة → صفر ورق', !calls.slice(b0).some(c => c.path === '/invoice'));
delete STATUS_OVERRIDE['5']; await closeResult();

// ── تاب «إعادة طباعة» ──
await freshQueue(); b0 = calls.length;
// §REPRINT-DAY (v1.126.0)
const q0 = RANGE_Q.length;
await page.click('#tabReprint'); await page.waitForSelector('#dayOverlay.open'); await page.waitForTimeout(600);
const todayRow = await page.evaluate(() => ({ focused: document.activeElement?.dataset.day, today: cairoToday(), rows: document.querySelectorAll('#dayPickList [data-day]').length, first: document.querySelector('#dayPickList .rp-pick-n').textContent }));
check('🔴 فتح التاب بيفتح نافذة الأيام و«اليوم» متحدد', todayRow.focused === todayRow.today && todayRow.rows === 6, JSON.stringify(todayRow));
check('عدد المطبوع جنب اليوم (من غير `not_found`)', todayRow.first === '3 أوردر', todayRow.first);
check('الجلب بعد الاختيار — النافذة بتطلب العدد بس', RANGE_Q.length === q0 + 1);
await page.keyboard.press('Enter'); await page.waitForTimeout(900);
const rpBody = await page.textContent('#reprintTableBody');
check('🔴 مطبوعات النهارده بس، من غير `not_found`', rpBody.includes('#60021') && rpBody.includes('#60022') && rpBody.includes('#60023') && !rpBody.includes('#60099') && !rpBody.includes('#53404'), rpBody.slice(0,200));
check('🔴 سطر اليوم أول حاجة تحت التابات', await page.evaluate(() => document.getElementById('panelPrint').firstElementChild.id === 'rpDayBar' && document.getElementById('rpDayBar').offsetHeight > 0));
const dayDiff = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const qToday = RANGE_Q.at(-1);
check('«اليوم» = يوم واحد و«التالي» مقفول', qToday.dateFrom === qToday.dateTo && await page.isDisabled('#rpNextDay'), JSON.stringify(qToday));
await page.click('#rpPrevDay'); await page.waitForTimeout(900);
const qY = RANGE_Q.at(-1);
check('«اليوم السابق» = يوم قبله', qY.dateFrom === qY.dateTo && dayDiff(qY.dateTo, qToday.dateTo) === 1 && (await page.textContent('#rpCurDay')).includes('أمس'), JSON.stringify(qY));
await page.click('#rpNextDay'); await page.waitForTimeout(900);
check('«اليوم التالي» بيرجّع النهارده', RANGE_Q.at(-1).dateTo === qToday.dateTo);
await page.click('#rpCurDay'); await page.click('#dayPickOlder'); await page.waitForTimeout(400);
await page.click('#dayPickList [data-day] >> nth=0'); await page.waitForTimeout(900);
check('يوم من صفحة أقدم', dayDiff(RANGE_Q.at(-1).dateTo, qToday.dateTo) === 6, JSON.stringify(RANGE_Q.at(-1)));
await page.click('#rpCurDay');
await page.evaluate(() => { window.__picker = 0; HTMLInputElement.prototype.showPicker = () => { window.__picker++; }; });
await page.click('#dayPickDate', { position: { x: 40, y: 10 } });
check('🔴 الضغط في أي مكان في مربع التاريخ بيفتح التقويم', await page.evaluate(() => window.__picker) === 1);
await page.fill('#dayPickDate', '2026-05-10'); await page.click('.rp-pick-date button'); await page.waitForTimeout(900);
check('تاريخ محدد', RANGE_Q.at(-1).dateFrom === '2026-05-10' && RANGE_Q.at(-1).dateTo === '2026-05-10', JSON.stringify(RANGE_Q.at(-1)));
await page.click('#rpCurDay'); await page.click('#dayPickList [data-day] >> nth=0'); await page.waitForTimeout(900);
// §REPRINT-COLS (v1.115.0) — من v1.120.0 جدول لوحده (`reprintTable` · `#reprintTableBody`)، و١٤ عمود زي قبل كده
const heads = (b = '#reprintTableBody') => page.$eval(b, x => [...x.closest('table').querySelectorAll('thead th')].map(t => t.textContent.replace(/[▲▼]/g,'').trim()));
const rpCells = num => page.$eval(`#reprintTableBody tr:has-text("${num}")`, tr => [...tr.children].slice(2,5).map(td => td.textContent.replace(/\s+/g,' ').trim()));
const hRp = await heads();
check('🔴 أعمدة الإعادة بعد رقم الأوردر', hRp.length === 15 && hRp.slice(2,5).join('|') === 'تاريخ / وقت الطباعة|الموظف|نتيجة الطباعة', hRp.join('|'));
check('الصفوف ١٥ خلية زي العناوين', (await page.$$('#reprintTableBody tr:first-child td')).length === 15);
const c21 = await rpCells('60021'), c22 = await rpCells('60022');
check('🔴 وقت الطباعة والموظف والنتيجة', /\d/.test(c21[0]) && c21[0].includes(':') && c21[1] === 'Abo_Selim' && c21[2] === '✓ تم', JSON.stringify(c21));
check('🔴 «تم جزئيًا» ومعاه السبب', c22[1] === 'Ahmed_Ibraheem' && c22[2].includes('تم جزئيًا') && c22[2].includes('الحالة ما اتغيّرتش'), JSON.stringify(c22));
const firstRp = () => page.$eval('#reprintTableBody tr:first-child', tr => tr.textContent);
await page.click('[data-et-id="print-reprint"] [data-sort="rpAt"]'); await page.waitForTimeout(200);
check('الترتيب بوقت الطباعة (الأقدم الأول)', (await firstRp()).includes('#60022'));
check('فلتر العمود اتركّب على الأعمدة الجديدة', (await page.$$('[data-et-id="print-reprint"] :is([data-flt="rpAt"],[data-flt="rpEmp"],[data-flt="rpResult"])')).length === 3);
const rowState = num => page.$eval(`#reprintTableBody tr:has-text("${num}")`, tr => ({ off: tr.querySelector('input').disabled, txt: tr.textContent }));
const r21 = await rowState('60021'), r22 = await rowState('60022'), r23 = await rowState('60023');
check('🔴 `Ready` متاح ومكتوب مين طبعه', !r21.off && r21.txt.includes('Abo_Selim'), r21.txt);
check('🔴 المتغلّف مقفول', r22.off && r22.txt.includes('متغلّف'), r22.txt);
check('🔴 غير `Ready` مقفول', r23.off && r23.txt.includes('Shipped'), r23.txt);
await page.click('#chanBtn-invoice'); await page.waitForTimeout(200);
check('«طباعة الكل» بيعدّ المتاح بس', (await page.textContent('#pbAllCount')).trim() === '1', await page.textContent('#pbAllCount'));
b0 = calls.length;
await page.click('#printAllBtn'); await clickGatePrintIfAny(); await waitResult();
const rpT = tracksSince(b0);
check('🔴 تسجيل الإعادة فيه reprint و expectedStatus=Ready', rpT.length === 1 && rpT[0].body.reprint === true && rpT[0].body.expectedStatus === 'Ready' && rpT[0].body.orderNumber === '#60021', JSON.stringify(rpT.map(t=>t.body)));
await closeResult();
await page.click('#tabPrint'); await page.waitForTimeout(400);
await page.waitForTimeout(200);
check('🔴 تاب الطباعة من غير أعمدة الإعادة (١٢)', (await heads('#printTableBody')).length === 12 && (await page.$$('#printTableBody tr:first-child td')).length === 12, (await heads('#printTableBody')).join('|'));
check('الرجوع لتاب الطباعة بيرجّع الطابور', (await page.textContent('#printTableBody')).includes('#53404') && !(await page.textContent('#printTableBody')).includes('#60021'));
INVOICE_OK = false;

// v1.115.1 — تايمرات الصفحة المستخبية ممكن تتعلّق، فـ`print()` لازم تتنادى من غيرها.
check('🔴 طباعة تاب المستند مابتستناش تايمر', await page.evaluate(() => {
  const real = window.setTimeout; let printed = false;
  window.setTimeout = () => 0;
  writeDocTab({ focus() {}, print() { printed = true; },
    document: { open() {}, write() {}, close() {}, querySelectorAll: () => [] } }, '', 't');
  window.setTimeout = real;
  return printed;
}));

check('صفر أخطاء في الكونسول وصفر أخطاء صفحة', errs.length === 0, errs.join(' | '));

console.log(fails ? `\n❌ ${fails} فحص فشل` : `\n✅ كل الفحوص عدّت`);
// ⚠️ سباق بمهلة — `browser.close()` بتعلّق مع frame فيه PDF.
await Promise.race([browser.close().catch(()=>{}), new Promise(r=>setTimeout(r,4000))]);
srv.close();
process.exit(fails?1:0);
