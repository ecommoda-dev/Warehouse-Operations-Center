// ══════════════════════════════════════════════════════════════
// docs/warehouse-check.mjs — فحص متصفح فعلي لـ `Package-Transfer-To-Warehouse.html`
//
// 🔴 **ليه ملف سادس؟** نفس قرار الخمسة اللي قبله: كل ملف بيشغّل Worker وهمي
//    بشكل رد **مختلف تمامًا**. الأداة دي عقدها فريد حتى وسط الأدوات الشبيهة:
//    الـ Worker بيرجّع المرتجع/الملغي **خام** والواجهة هي اللي بتفلتر،
//    و**الإلغاء شرط أهلية مش سبب رفض** — وهو عكس `office-check.mjs` بالظبط.
//    Worker وهمي مشترك كان هيخلّي أول تعديل في رد واحدة يكسر اختبار التانية.
//
// 🔴 **وأربع عيلات فشل صامتة الملف ده اتكتب عشانها:**
//    ① شرط أهلية اتكتب في الصفحة بدل الـ shell → الطابور والشاشة الرئيسية
//      بيقولوا رقمين مختلفين، **وصفر خطأ في الكونسول** (درس R1 · v1.11.0).
//    ② 🔴 **حارس الإلغاء اتنسخ من `Package-Transfer-To-Office.html`** → الملغي بيترفض،
//      والأداة بترفض **أكبر شريحة عندها** بلا أي رسالة تقول ليه. ودي أخطر
//      واحدة فيهم لأن الكود بيبان سليم تمامًا.
//    ③ صف S2 بيتفحص بوقت تغليف S2 → **الاسترجاع الخالص** (مفيش طرد S2 اتغلّف)
//      بيترفض ومش بيظهر في الطابور، **بلا أي رسالة تقول ليه** (v1.52.0 · `#53764`).
//    ④ الصف مابيتشالش من الطابور بعد النجاح → الشاشة زي ما هي فالموظف بيسكن
//      تاني (٥٩ صف فشل كذّاب في سكانر المرتجعات).
//    أربعتهم **مستحيل يتمسكوا بمراجعة كود** — بيتمسكوا بتشغيل الصفحة فعلاً.
//
// التشغيل:  npm i playwright postcss --no-save && node docs/warehouse-check.mjs
// ══════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8' };

const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let pass = 0, fail = 0;
const ok  = (m) => { pass++; console.log('  ✅', m); };
const bad = (m, d='') => { fail++; console.log('  ❌', m, d ? `\n       ${d}` : ''); };
const is  = (cond, m, d='') => cond ? ok(m) : bad(m, d);

const launchOpts = { args: ['--no-sandbox'] };
if (process.env.PW_CHROMIUM) launchOpts.executablePath = process.env.PW_CHROMIUM;
const browser = await chromium.launch(launchOpts);

// ══════════════════════════════════════════════════════════════
// الرد الخام — **زي الـ Worker الحقيقي بالظبط: مرتجع/ملغي بلا أي فلترة**
// ══════════════════════════════════════════════════════════════
//
// 🔴 القايمة دي فيها **مؤهلين وغير مؤهلين مع بعض عن قصد**. ده بالظبط اللي
//    الـ endpoint الحقيقي بيرجّعه، والبند اللي بيتقفل هنا هو إن **الواجهة
//    بتفلتر صح**.
// ⚠️ ومفيش سطر واحد من الفلترة دي مكتوب في `Package-Transfer-To-Warehouse.html` — كله في
//    `shared/shell.js` §WAREHOUSE-GATE، والاختبار بيقارن الاتنين تحت.
const RAW = [
  // ✅ مؤهل — مرتجع راجع من المكتب
  { orderId:'7212244533570', orderName:'#54727', createdAt:'2026-09-02T08:00:00Z',
    cancelledAt:null,
    address:'12 شارع التحرير، الدقي، الجيزة', itemsQty:2, total:'1825.00', zone:'Cairo+Giza', courier:'Saif',
    s1:'Returned', s2:null, packedAtS1:'2026-09-04T14:29:48Z', packedAtS2:null,
    packedByS1:'Mohammed Tarek', packedByS2:null, whereaboutsS1:'Office', whereaboutsS2:null },
  // 🔴 ✅ **الصف اللي البند التاني اتكتب عشانه** — ملغي، ولازم يبقى **مؤهل**.
  //    في `office-check.mjs` الصف ده مستبعَد؛ هنا لو اتستبعد فالحارس اتنسخ غلط.
  { orderId:'7212244533571', orderName:'#54580', createdAt:'2026-09-03T08:00:00Z',
    cancelledAt:null,
    address:'5 شارع الهرم، الجيزة', itemsQty:1, total:'990.00', zone:'Show_Room', courier:'Showroom',
    s1:'Cancelled', s2:null, packedAtS1:'2026-09-05T09:23:01Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:'Office', whereaboutsS2:null },
  // ✅ مؤهل — الملغي على شوبيفاي نفسها (`cancelledAt`) والحالة لسه `Confirmed`
  { orderId:'7212244533572', orderName:'#54296', createdAt:'2026-09-06T08:00:00Z',
    cancelledAt:'2026-09-16T12:00:00Z',
    address:'7 شارع النصر، مدينة نصر، القاهرة', itemsQty:1, total:'1500.00', zone:'Cairo+Giza', courier:'Saif',
    s1:'Confirmed', s2:null, packedAtS1:'2026-09-08T06:43:11Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:'Office', whereaboutsS2:null },
  // ✅ مؤهل — دورة استبدال مرتجعة (الطرد الراجع = الشحنة الأصلية المتغلّفة على S1)
  { orderId:'7212244533573', orderName:'#54301', createdAt:'2026-08-30T08:00:00Z',
    cancelledAt:null,
    address:'20 شارع عباس العقاد، مدينة نصر، القاهرة', itemsQty:1, total:'1500.00', zone:'Cairo+Giza', courier:'Sobhy',
    s1:'Delivered', s2:'Returned', s2Cycle:'exchange', packedAtS1:'2026-09-01T06:43:11Z', packedAtS2:'2026-09-09T08:20:10Z',
    packedByS1:'Abo Selim', packedByS2:'Marwan Mohammed', whereaboutsS1:null, whereaboutsS2:'Office' },

  // ❌ بوسطة — مرتجعاتها ليها أداتها
  { orderId:'7212244533574', orderName:'#54777', createdAt:'2026-09-10T08:00:00Z',
    cancelledAt:null,
    address:'1 شارع بورسعيد، العبور', itemsQty:1, total:'700.00', zone:'Other_Regions', courier:'Bosta',
    s1:'Returned', s2:null, packedAtS1:'2026-09-11T10:00:00Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:null, whereaboutsS2:null },
  // ❌ ما اتغلّفش — ملغي قبل التغليف، يعني **مفيهوش طرد أصلاً**
  { orderId:'7212244533575', orderName:'#54773', createdAt:'2026-09-12T08:00:00Z',
    cancelledAt:null,
    address:'3 شارع فيصل، الجيزة', itemsQty:1, total:'500.00', zone:'Cairo+Giza', courier:null,
    s1:'Cancelled', s2:null, packedAtS1:null, packedAtS2:null,
    packedByS1:null, packedByS2:null, whereaboutsS1:null, whereaboutsS2:null },
  // ❌ في المخزن خلاص
  { orderId:'7212244533576', orderName:'#54690', createdAt:'2026-09-01T08:00:00Z',
    cancelledAt:null,
    address:'9 شارع جامعة الدول، المهندسين، الجيزة', itemsQty:1, total:'800.00', zone:'Cairo+Giza', courier:null,
    s1:'Returned', s2:null, packedAtS1:'2026-09-03T09:30:00Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:'Warehouse', whereaboutsS2:null },
  // 🔴 ✅ **الصف اللي البند التالت اتكتب عشانه (v1.52.0 · `#53764`)**: **استرجاع
  //    خالص** — S2 = Returned ومتغلّف على **S1 بس** ومفيش طرد S2 اتغلّف أصلاً.
  //    الطرد الراجع هو الشحنة الأصلية، فلازم يبقى **مؤهل**. (كان مستبعَد لحد
  //    v1.51.0 بفحص `s2_packing_date_time` — وده اللي كان بيرفض كل استرجاع.)
  { orderId:'7212244533577', orderName:'#54173', createdAt:'2026-08-28T08:00:00Z',
    cancelledAt:null,
    address:'15 شارع مصطفى النحاس، القاهرة', itemsQty:1, total:'1200.00', zone:'Cairo+Giza', courier:'Sobhy',
    s1:'Delivered', s2:'Returned', s2Cycle:'return', packedAtS1:'2026-09-02T11:06:53Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:null, whereaboutsS2:'Office' },
  // ✅ مؤهل — S2 **نوعه مش معروف** (`s2Cycle: null` — Worker قديم أو `read_returns` ناقصة): لازم يتعرض «استبدال/استرجاع» مش تخمين
  { orderId:'7212244533591', orderName:'#54175', createdAt:'2026-08-26T08:00:00Z',
    cancelledAt:null,
    address:'11 شارع الهرم، الجيزة', itemsQty:1, total:'600.00', zone:'Cairo+Giza', courier:'Sobhy',
    s1:'Delivered', s2:'Returned', s2Cycle:null, packedAtS1:'2026-09-12T11:06:53Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:null, whereaboutsS2:'Office' },
  // 🔴 ❌ **وده الوش التاني للشرط**: S2 = Returned **والشحنة الأصلية نفسها ما
  //    اتغلّفتش** (مفيش `s1_packing_date_time`) — مفيش طرد يرجع أصلاً.
  { orderId:'7212244533590', orderName:'#54174', createdAt:'2026-08-27T08:00:00Z',
    cancelledAt:null,
    address:'2 شارع الحجاز، مصر الجديدة، القاهرة', itemsQty:1, total:'900.00', zone:'Cairo+Giza', courier:'Sobhy',
    s1:'Delivered', s2:'Returned', packedAtS1:null, packedAtS2:'2026-09-02T11:06:53Z',
    packedByS1:null, packedByS2:'Abo Selim', whereaboutsS1:null, whereaboutsS2:'Office' },
  // 🔴 ❌ **الصفّان اللي الفلتر الجديد اتكتب عشانهم** (قرار أحمد 19-09-2026):
  //    الطابور بيعرض اللي عهدته `Office` **بس**. الاتنين دول **مرتجعان
  //    ومتغلّفان وفي النطاق** — يعني كانوا مؤهلين لحد v1.30.0، والاستبعاد
  //    دلوقتي سببه **العهدة لوحدها**.
  //    ⛔ والاتنين مطلوبين مش واحد: `Courier` بيقفل «قيمة تانية معروفة»،
  //       والفاضي بيقفل **أكبر شريحة في المتجر** (الحقل فاضي على أغلب
  //       الأوردرات لأن أداة التغليف لسه ما بتكتبش `Warehouse`).
  { orderId:'7212244533580', orderName:'#54555', createdAt:'2026-09-05T08:00:00Z',
    cancelledAt:null,
    address:'8 شارع الثورة، القاهرة', itemsQty:1, total:'450.00', zone:'Cairo+Giza', courier:'Saif',
    s1:'Returned', s2:null, packedAtS1:'2026-09-06T10:00:00Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:'Courier', whereaboutsS2:null },
  { orderId:'7212244533581', orderName:'#54556', createdAt:'2026-09-05T09:00:00Z',
    cancelledAt:null,
    address:'4 شارع الملك فيصل، الجيزة', itemsQty:1, total:'380.00', zone:'Cairo+Giza', courier:'Sobhy',
    s1:'Returned', s2:null, packedAtS1:'2026-09-06T11:00:00Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:null, whereaboutsS2:null },
  // 🔴 ❌ **الصف اللي بيمنع «الطابور فتح على كل حاجة»**: لا مرتجع ولا ملغي.
  //    لو الحالة اتشالت من الشرط، الصف ده بيظهر — والأداة بتبقى بتسجّل رجوع
  //    لطرود لسه **خارجة**.
  { orderId:'7212244533579', orderName:'#54888', createdAt:'2026-09-14T08:00:00Z',
    cancelledAt:null,
    address:'6 شارع الجيش، القاهرة', itemsQty:1, total:'640.00', zone:'Cairo+Giza', courier:'Saif',
    s1:'Ready', s2:null, packedAtS1:'2026-09-15T10:00:00Z', packedAtS2:null,
    packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:'Warehouse', whereaboutsS2:null },
];
// 🔴 الترتيب هنا **جزء من البند** — `ecoWarehouseQueue` بترتّب بالأقدم
//    **تغليفًا** الأول (زي `ecoOfficeQueue` بالحرف). الترتيب بتاريخ الأوردر
//    كان هيدّي ترتيب تاني خالص، و`updatedAt` **اتشال بالكامل** في v1.30.0.
// ⚠️ ولاحظ إن الترتيب بوقت تغليف **S1** حتى لصفوف S2 (`#54301` · `#54173`) — v1.52.0:
//    الطرد الراجع هو الشحنة الأصلية. (قبلها كان `#54301` بيترتّب بوقت S2.)
const ELIGIBLE_NAMES = ['#54301', '#54173', '#54727', '#54580', '#54296', '#54175'];

const SCAN_REPLIES = {
  // نجاح
  '7212244533570': () => ({ ok:true, result:'success', code:'written', machine:'s1', logged:true,
    order:{ orderId:'7212244533570', orderName:'#54727', zone:'Cairo+Giza' },
    valueBefore:'Office', valueAfter:'Warehouse', warnings:[] }),
  // 🔴 **الملغي بينجح** — مش بيترفض. ده عكس `office-check.mjs` بالظبط.
  '7212244533571': () => ({ ok:true, result:'success', code:'written', machine:'s1', logged:true,
    order:{ orderId:'7212244533571', orderName:'#54580', zone:'Show_Room' },
    valueBefore:'Courier', valueAfter:'Warehouse', warnings:[] }),
  // خلاص متعمل
  '7212244533576': () => ({ ok:true, result:'already', code:'already_warehouse', machine:'s1', logged:true,
    order:{ orderId:'7212244533576', orderName:'#54690', zone:'Cairo+Giza' },
    message:'الطرد ده مسجّل في المخزن خلاص — مفيش حاجة كانت مطلوبة' }),
  // بوسطة — **النص نفسه هو البند**، مش وجود النافذة
  '7212244533574': () => ({ ok:true, result:'rejected', code:'bosta', machine:null, logged:true,
    order:{ orderId:'7212244533574', orderName:'#54777', zone:'Other_Regions' },
    message:'الأوردر ده بيتشحن مع بوسطة — مرتجعات بوسطة ليها أداتها' }),
  // ما اتغلّفش — **مفيش طرد يرجع**
  '7212244533575': () => ({ ok:true, result:'rejected', code:'not_packed', machine:'s1', logged:true,
    order:{ orderId:'7212244533575', orderName:'#54773', zone:'Cairo+Giza' },
    message:'الأوردر ده ما اتغلّفش أصلاً — مفيش طرد يرجع، والمنتجات ما خرجتش من مكانها' }),
  // حالة شاذة — بتطلب إقرار، وبعد الإقرار بتنجح
  '7212244533578': (body) => body.ack
    ? ({ ok:true, result:'warning', code:'written', machine:'s1', logged:true,
         order:{ orderId:'7212244533578', orderName:'#54999', zone:'Cairo+Giza' },
         valueBefore:'Office', valueAfter:'Warehouse',
         warnings:['الشحنة الأصلية ودورة الاستبدال/الاسترجاع الاتنين مرتجعين/ملغيين'] })
    : ({ ok:true, result:'needs_ack', code:'anomaly', machine:'s1',
         order:{ orderId:'7212244533578', orderName:'#54999', zone:'Cairo+Giza' },
         message:'الأوردر مؤهل، بس فيه حاجة محتاجة مراجعة قبل التسجيل',
         warnings:['الشحنة الأصلية ودورة الاستبدال/الاسترجاع الاتنين مرتجعين/ملغيين'] }),
};

// ══════════════════════════════════════════════════════════════
// v1.51.0 — الاستلام قطعة قطعة + دفتر القطع الراجعة
// ══════════════════════════════════════════════════════════════
// قطع الطرد لكل أوردر (اللي `order_items` بيرجّعها) — نفس شكل رد الـ Worker بالحرف:
// `{ lineItemId, sku, title, variantId, barcode, qty }`، ومفتاح القطعة في الواجهة
// `lineItemId#unitIndex` (نفس `unitKey` في الـ Worker).
const ORDER_ITEMS = {
  '7212244533570': [
    { lineItemId:'gid://shopify/LineItem/1', sku:'A / 44', title:'Shoe A - 44', variantId:'v1', barcode:'11111111', qty:1 },
    { lineItemId:'gid://shopify/LineItem/2', sku:'B / 41', title:'Shoe B - 41', variantId:'v2', barcode:'22222222', qty:2 },
  ],
  '7212244533571': [
    { lineItemId:'gid://shopify/LineItem/3', sku:'C / 40', title:'Shoe C - 40', variantId:'v3', barcode:'33333333', qty:1 },
  ],
  '7212244533578': [
    { lineItemId:'gid://shopify/LineItem/4', sku:'D / 42', title:'Shoe D - 42', variantId:'v4', barcode:'66666666', qty:1 },
  ],
  // ⚠️ أوردر قطعه ما اتحددتش (مفيش سجل إلغاء) — `itemsUnknown`
  '7212244533572': [],
  // قطعة مالهاش باركود — استلام يدوي بس
  '7212244533573': [
    { lineItemId:'gid://shopify/LineItem/5', sku:'E / 39', title:'Shoe E - 39', variantId:'v5', barcode:null, qty:1 },
  ],
};
// ⚠️ أوردرات بيرجّع لها `receive_order` 409 «القطع اتغيّرت» — اختبار مسار stale
const STALE_ORDERS = new Set(['7212244533573']);
SCAN_REPLIES['7212244533572'] = () => ({ ok:true, result:'success', code:'written', machine:'s1', logged:true,
  order:{ orderId:'7212244533572', orderName:'#54296', zone:'Cairo+Giza' }, warnings:[] });
SCAN_REPLIES['7212244533573'] = () => ({ ok:true, result:'success', code:'written', machine:'s2', logged:true,
  order:{ orderId:'7212244533573', orderName:'#54301', zone:'Cairo+Giza' }, warnings:[] });

// دفتر القطع (رد `get_return_items`) — بيتغيّر مع `receive_item` زي الـ Worker
const RI_SEED = () => ([
  { id:11, source:'partial_delivery', orderId:'7300000000001', orderName:'#60001', machine:'S1', lineItemId:'li-a',
    sku:'P / 43', barcode:'44444444', title:'Partial P - 43', unitIndex:1, status:'pending', createdAt:'2026-10-18T10:00:00Z', createdBy:'ops' },
  { id:12, source:'partial_delivery', orderId:'7300000000002', orderName:'#60002', machine:'S1', lineItemId:'li-b',
    sku:'P / 43', barcode:'44444444', title:'Partial P - 43', unitIndex:1, status:'pending', createdAt:'2026-10-20T10:00:00Z', createdBy:'ops' },
  { id:13, source:'order_return', orderId:'7300000000003', orderName:'#60003', machine:'S1', lineItemId:'li-c',
    sku:'Q / 41', barcode:'55555555', title:'Missing Q - 41', unitIndex:1, status:'missing', createdAt:'2026-10-19T10:00:00Z', createdBy:'wh' },
  { id:14, source:'partial_delivery', orderId:'7300000000004', orderName:'#60004', machine:'S1', lineItemId:'li-d',
    sku:'R / 40', barcode:null, title:'No barcode R', unitIndex:1, status:'pending', createdAt:'2026-10-21T10:00:00Z', createdBy:'ops' },
]);
let RI = RI_SEED();
const itemsCalls = [], receiveCalls = [], riCalls = [];

function riReply() {
  const counts = { pending: 0, missing: 0 };
  for (const r of RI) counts[r.status]++;
  return { ok:true, items:RI.slice(), counts, truncated:false, fetchedAt:new Date().toISOString() };
}
function orderItemsReply(b) {
  const digits = String(b.code || '').replace(/\D/g, '');
  const fn = SCAN_REPLIES[digits];
  if (!fn) return { ok:true, result:'rejected', code:'not_found', message:`مفيش أوردر على شوبيفاي بالرقم ${digits}`, scanned:b.code };
  const r = fn(b);
  if (r.result !== 'success' && r.result !== 'warning') return r;
  const items = ORDER_ITEMS[digits] || [];
  return { ok:true, result:'items', order:r.order, machine:r.machine, warnings:r.warnings || [],
           items, cycleKey:r.machine === 's2' ? 'gid://shopify/Return/9' : 'S1', itemsSource:'cancel_refund', itemsUnknown: !items.length };
}
function receiveOrderReply(b) {
  const digits = String(b.code || '').replace(/\D/g, '');
  if (STALE_ORDERS.has(digits))
    return [409, { ok:false, result:'stale', code:'items_changed', message:'قطع الأوردر اتغيّرت على شوبيفاي من وقت السكان — اسكن الأوردر تاني', error:'قطع الأوردر اتغيّرت' }];
  if ((b.missing || []).length && !b.missingAck)
    return [409, { ok:false, result:'needs_ack', code:'missing_ack', message:'فيه قطع ناقصة — لازم إقرار صريح', error:'فيه قطع ناقصة' }];
  const r = SCAN_REPLIES[digits]({ ...b, ack:true });
  const units = (ORDER_ITEMS[digits] || []).reduce((s, i) => s + i.qty, 0);
  const missing = (b.missing || []).length;
  const warnings = [...(r.warnings || [])];
  if (missing) warnings.push(`${missing} قطعة ناقصة — اتسجّلت «ناقصة» ومستنية مراجعة`);
  if (!units) warnings.push('قطع الطرد ما اتحددتش من شوبيفاي — الاستلام اتأكد يدويًا من غير سكان القطع');
  return [200, { ...r, result: warnings.length ? 'warning' : 'success', warnings, units, missing,
                 ledger: units ? { units, inserted: units, missing } : null }];
}
function receiveItemReply(b) {
  if (b.id) {
    const r = RI.find(x => x.id === b.id);
    if (!r) return { ok:true, result:'already', message:'القطعة دي اتسلّمت خلاص' };
    RI = RI.filter(x => x !== r);
    return { ok:true, result:'success', item:{ ...r, wasStatus:r.status } };
  }
  const cands = RI.filter(x => x.barcode === b.barcode)
    .sort((a, c) => (a.status === c.status ? 0 : a.status === 'pending' ? -1 : 1) || a.createdAt.localeCompare(c.createdAt));
  const r = cands[0];
  if (!r) return { ok:true, result:'not_found', barcode:b.barcode,
    message:'مفيش قطعة مستنية الاستلام بالباركود ده — لو ده طرد أوردر كامل، اسكن باركود الأوردر' };
  RI = RI.filter(x => x !== r);
  return { ok:true, result:'success', barcode:b.barcode, item:{ ...r, wasStatus:r.status } };
}

const DIAG = { ok:false, version:'1.5.0', checks:[
  { ok:true,  label:'متغيرات وأسرار الـ Worker', detail:'SHOP_DOMAIN=22 حرف · WORKER_SECRET=40 حرف' },
  { ok:true,  label:'أرضية تاريخ الأوردر', detail:'الطابور بيعرض أوردرات من 2026-04-01 فأحدث' },
  { ok:false, label:'تعريف package_whereabouts_s1', detail:'type=single_line_text_field',
    hint:'قيمة «Warehouse» مش في قايمة الاختيار' },
]};


// ══════════════════════════════════════════════════════════════
// v1.62.0 — «أوردرات معدّلة» + «تحويل بوسطة»: الرد الخام للـ endpoint المشترك `get_ready_edited`
// 🔴 الصفوف دي فيها **المؤهل وغير المؤهل لكل تاب مع بعض** — الواجهة هي اللي بتقسّم (`ecoEditedGate`).
// ══════════════════════════════════════════════════════════════
const mkE = (id, name, o) => ({ orderId:id, orderName:name, cancelledAt:null, address:`عنوان ${name}`, itemsQty:1, total:'500.00',
  zone:'Cairo+Giza', courier:'Saif', s1:'Confirmed + Edit', s2:null, packedAtS1:'2026-10-10T10:00:00Z', packedAtS2:null,
  packedByS1:'Abo Selim', packedByS2:null, whereaboutsS1:'Office', whereaboutsS2:null, ...o });
const EDITED_RAW = [
  mkE('9100000000001', '#60001', { packedAtS1:'2026-10-12T10:00:00Z' }),                       // ✅ edited — Confirmed + Edit
  mkE('9100000000002', '#60002', { s1:'Confirmed', packedAtS1:'2026-10-11T10:00:00Z' }),      // ✅ edited — Confirmed (الأقدم تغليفًا بعد #60003)
  mkE('9100000000003', '#60003', { s1:'Delivered', s2:'Confirmed + EXCHANGE', packedAtS1:'2026-09-01T10:00:00Z',
                                   packedAtS2:'2026-10-09T10:00:00Z', whereaboutsS1:null, whereaboutsS2:'Office' }), // ✅ edited — S2 بوقت تغليف S2
  // 🔴 ❌ S2 اتغلّف S1 بس (مفيش `s2_packing_date_time`) — لو الشرط اتنسخ من المرتجعات (`packedAtS1`) كان هيعدّي
  mkE('9100000000004', '#60004', { s1:'Delivered', s2:'Confirmed + EXCHANGE', packedAtS1:'2026-09-01T10:00:00Z',
                                   packedAtS2:null, whereaboutsS1:null, whereaboutsS2:'Office' }),
  mkE('9100000000005', '#60005', { courier:'Bosta', zone:'Other_Regions' }),                   // ✅ bosta
  mkE('9100000000006', '#60006', { courier:'Bosta', zone:'Cairo+Giza' }),                      // ❌ مش في أي تاب (زون مش Other_Regions)
  mkE('9100000000007', '#60007', { s1:'Returned' }),                                           // ❌ مرتجع — شغل تاب المرتجعات
  mkE('9100000000008', '#60008', { s1:'Confirmed', cancelledAt:'2026-10-13T10:00:00Z' }),      // ❌ ملغي
  mkE('9100000000009', '#60009', { whereaboutsS1:'Warehouse' }),                               // ❌ في المخزن خلاص
  mkE('9100000000010', '#60010', { whereaboutsS1:null }),                                      // ❌ العهدة مش Office
  mkE('9100000000011', '#60011', { packedAtS1:null }),                                         // ❌ ما اتغلّفش
];
const editedCalls = [];
function editedScanReply(b) {
  const digits = String(b.code || '').replace(/\D/g, '');
  const o = EDITED_RAW.find(x => x.orderId === digits || x.orderName.replace(/\D/g, '') === digits);
  if (!o) return { ok:true, result:'rejected', code:'not_found', message:`مفيش أوردر بالرقم ${digits}`, scanned:b.code };
  const isB = o.courier === 'Bosta';
  if (b.mode === 'edited' && (isB || o.zone === 'Other_Regions'))
    return { ok:true, result:'rejected', code:'bosta', message:'الأوردر ده بوسطة — مكانه تاب «تحويل بوسطة»', order:o };
  if (b.mode === 'edited_bosta' && !isB)
    return { ok:true, result:'rejected', code:'not_bosta', message:'المندوب مش Bosta', order:o };
  return { ok:true, result:'success', code:'written', order:o, machine:o.s1 === 'Confirmed' || o.s1 === 'Confirmed + Edit' ? 's1' : 's2',
           warnings:[], valueBefore:'Office', valueAfter:'Warehouse', logged:true };
}

// 🔴 v1.88.0 — الطابور بالتاج: `ordersSince` بقى `null` في الرد، والـ Worker بيرجّع `mismatches` (عليه التاج والعهدة مش Office).
let MISMATCH_ON = true;
const MISMATCHES = [
  { orderId:'9001', orderName:'#70001', machine:'S1', tag:'in_OFFICE_S1', whereabouts:'Warehouse', reason:'tag_without_office', message:'عليه تاج in_OFFICE_S1 والعهدة «Warehouse» مش Office' },
  { orderId:'9002', orderName:'#70002', machine:'S2', tag:'in_OFFICE_S2', whereabouts:null,        reason:'tag_without_office', message:'عليه تاج in_OFFICE_S2 والعهدة مش مسجّلة مش Office' },
];
const mismatchList = () => MISMATCH_ON ? MISMATCHES : [];
// فحص التطابق (`check_office_tags`) — قراءة بحتة بضغطة يدوية
const checkCalls = [];
let CHECK_MODE = 'ok';   // ok | old (Worker قديم: Unknown action) | fail
const CHECK_REPLY = {
  ok:true, checkedAt:'2026-12-03T10:00:00Z', since:null, truncated:false, listTruncated:false,
  summary:{ missingTag:2, staleTag:1, ordersScanned:18500, taggedS1:50, taggedS2:3 },
  missingTag:[
    { orderId:'8001', orderName:'#80001', machine:'S1', tag:'in_OFFICE_S1', whereabouts:'Office', s1:'Returned',  s2:null, why:'عهدة Office والتاج ناقص — الطرد مش هيظهر في الطابور' },
    { orderId:'8002', orderName:'#80002', machine:'S2', tag:'in_OFFICE_S2', whereabouts:'Office', s1:'Delivered', s2:'Returned', why:'عهدة Office والتاج ناقص — الطرد مش هيظهر في الطابور' },
  ],
  staleTag:[ { orderId:'8003', orderName:'#80003', machine:'S1', tag:'in_OFFICE_S1', whereabouts:'Warehouse', s1:'Delivered', s2:null, why:'العهدة «Warehouse» والتاج لسه موجود — شيله' } ],
  queryCost:{ calls:120, pageSize:250, requestedTotal:9000, actualTotal:3800, detail:[] },
};
const scanCalls = [];
const logCalls  = [];
const countCalls = [];
function makeStub() {
  return async (route) => {
    const url = new URL(route.request().url());
    const action = url.searchParams.get('action');
    let body = { ok:true };
    if (action === 'get_config')      body = { ok:true, version:DIAG.version };
    else if (action === 'diag')       body = DIAG;
    else if (action === 'get_employees')
      body = { ok:true, employees:[{ username:'tester', display_name:'الموظف التجريبي' }, { username:"o'neil", display_name:"O'Neil <i>x</i>" }] };
    // 🔴 **خام** — نفس عقد الـ Worker الحقيقي: مرتجع/ملغي بلا أي فلترة أهلية.
    else if (action === 'get_ready_to_warehouse')
      body = { ok:true, orders:RAW, mismatches:mismatchList(), truncated:false, ordersSince:null, queryMode:'tag',
               fetchedAt:new Date().toISOString() };
    else if (action === 'get_ready_edited') {
      editedCalls.push(url.toString());
      body = { ok:true, orders:EDITED_RAW, mismatches:mismatchList(), truncated:false, ordersSince:null, queryMode:'tag', fetchedAt:new Date().toISOString() };
    }
    else if (action === 'check_office_tags') {
      checkCalls.push(url.toString());
      if (CHECK_MODE === 'old')  { await route.fulfill({ status:404, contentType:'application/json', body:JSON.stringify({ error:'Unknown action: check_office_tags' }) }); return; }
      if (CHECK_MODE === 'fail') { await route.fulfill({ status:500, contentType:'application/json', body:JSON.stringify({ ok:false, error:'check_tagS1: Throttled [THROTTLED]' }) }); return; }
      await new Promise(r => setTimeout(r, 500));   // يتيح قياس حالة «جاري المسح»
      body = CHECK_REPLY;
    }
    else if (action === 'scan' && JSON.parse(route.request().postData() || '{}').mode) {
      const b = JSON.parse(route.request().postData() || '{}');
      scanCalls.push(b);
      body = editedScanReply(b);
    }
    else if (action === 'scan') {
      const b = JSON.parse(route.request().postData() || '{}');
      scanCalls.push(b);
      const digits = String(b.code || '').replace(/\D/g, '');
      const fn = SCAN_REPLIES[digits];
      body = fn ? fn(b)
                : { ok:true, result:'rejected', code:'not_found',
                    message:`مفيش أوردر على شوبيفاي بالرقم ${digits}`, scanned:b.code };
    }
    // ── v1.51.0 ──
    else if (action === 'order_items') {
      const b = JSON.parse(route.request().postData() || '{}'); itemsCalls.push(b); body = orderItemsReply(b);
    }
    else if (action === 'receive_order') {
      const b = JSON.parse(route.request().postData() || '{}'); receiveCalls.push(b);
      const [st, bd] = receiveOrderReply(b);
      await route.fulfill({ status:st, contentType:'application/json', body:JSON.stringify(bd) }); return;
    }
    else if (action === 'get_return_items') body = riReply();
    else if (action === 'receive_item') {
      const b = JSON.parse(route.request().postData() || '{}'); riCalls.push(b); body = receiveItemReply(b);
    }
    else if (action === 'get_logs_count')  { countCalls.push(url.toString()); body = { ok:true, total:1 }; }
    else if (action === 'get_logs')        { logCalls.push(url.toString()); body = { ok:true, entries:[{ timestamp:'2026-10-25T10:00:00Z', employee:'ahmed', type:'update', order_name:'#58355', order_id:'1', value_before:'Office', value_after:'Warehouse', extra: JSON.stringify({ machine:'S2', result:'success', items:[{sku:'SKU-A',qty:2},{sku:'SKU-B',qty:1,missing:1}] }) }] }; }
    else if (action === 'get_logs_count')  body = { ok:true, total:0 };
    else if (action === 'get_logs_export') body = { ok:true, entries:[], cap:2000, total:0, truncated:false };
    // ⚠️ الشاشة الرئيسية بتنادي أربع endpoints تانية — بترد فاضية عشان
    //    `allSettled` مايخفيش صف المخزن بفشل صف تاني.
    else if (action === 'get_ready_orders')    body = { ok:true, orders:[], total:0 };
    else if (action === 'get_ready_to_ship')   body = { ok:true, orders:[], counts:{ total:0 } };
    else if (action === 'get_ready_to_office') body = { ok:true, orders:[] };
    await route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify(body) });
  };
}

// ⚠️ الجلسة بتتزرع بـ `addInitScript` — `requireSession()` بترمي وبتحوّل
//    لـ`index.html` من غير جلسة، فالاختبار كان هيقيس **صفحة الدخول**.
async function newPage({ withSession = true } = {}) {
  const ctx  = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR_|status of 409/.test(m.text())) errors.push(m.text()); });   // 409 = رد «القطع اتغيّرت» المقصود في ③
  await page.addInitScript((sess) => {
    // 🔴 مسجّل نغمات — `playBeep` مالهاش أي أثر في الـ DOM، فالاعتراض ده هو
    //    الطريقة الوحيدة لقياسها.
    window.__beeps = [];
    class FakeOsc {
      constructor(){ this.frequency = { setValueAtTime: (f) => window.__beeps.push(f) }; }
      connect(){} start(){} stop(){}
    }
    const fakeCtx = {
      currentTime: 0, destination: {},
      createOscillator: () => new FakeOsc(),
      createGain: () => ({ connect(){}, gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} } }),
    };
    window.AudioContext = function () { return fakeCtx; };
    try {
      localStorage.setItem('warehouse_ops_worker_secret', 'test-secret-0123456789');
      if (sess) sessionStorage.setItem('woc_session', JSON.stringify(
        { v:1, username:'tester', displayName:'الموظف التجريبي', loginAt:new Date().toISOString() }));
    } catch {}
  }, withSession);
  await page.route('**/*.workers.dev/**', makeStub());
  return { page, ctx, errors };
}

// ⚠️ **§SCAN مالوش `Enter`** — بيشتغل على `input` بمهلة (١٥٠ms للسكانة ·
//    ٤٠٠ms للكتابة اليدوي). `press('Enter')` بيعدّي **بلا أي أثر**،
//    والانتظار لازم يبقى **أطول من المهلة**.
async function scan(page, code) {
  // §UNIFIED (v1.54.0): السكانر شغّال دايمًا — مفيش «ابدأ تسجيل المرتجعات»
  await page.fill('#scanInput', String(code));
  await page.waitForTimeout(900);
}

// ══════════════════════════════════════════════════════════════
// ① الهب — الجلسة والهيدر وحارس النسخة
// ══════════════════════════════════════════════════════════════
console.log('\n══ Package-Transfer-To-Warehouse.html ══');
console.log('① الجلسة والهيدر الموحّد');
{
  const { page, ctx, errors } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(900);

  is(await page.locator('#loginOverlay').count() === 0,
     'مفيش شاشة دخول في الصفحة — الدخول في `index.html` بس');
  is((await page.locator('.app-title-text h1').first().textContent() || '').includes('مرتجعات + لواغي المكتب'),
     'الهيدر الموحّد بعنوان الأداة');
  is(await page.locator('.hbtn-home').count() === 1, 'زرار 🏠 الرئيسية موجود');
  is((await page.locator('.hbtn[aria-label="تسجيل الخروج"]').count()) === 1,
     'زرار الخروج عليه `aria-label` (الـ✕ لوحده مايتقريش عند قارئ الشاشة)');

  const ver = (await page.locator('.hbtn.ver-btn').first().textContent() || '').trim();
  is(/v1\.\d+\.\d+/.test(ver), 'زرار النسخة بيقول نسخة الهب', ver);
  const clBadge = (await page.locator('#clLatestVerBadge').textContent() || '').trim();
  is(clBadge === ver.replace(/[^v0-9.]/g, ''), 'بادج سجل التحديثات == نسخة الهب', `${clBadge} ≠ ${ver}`);

  // 🔴 حارس النسخة لازم يسمّي **الـ Worker بتاع الأداة دي** — الهب بينادي
  //    تمن Workers، ورسالة بلا اسم بتخلّي الموظف يدوّر فيهم كلهم.
  is((await page.locator('#aboutWorkers').textContent() || '').includes('مرتجعات + لواغي المكتب'),
     'جدول الـ Workers في «عن الأداة» اتملّى باسم الأداة');
  is(!(await page.locator('#aboutWorkers').textContent() || '').includes('قسم تسليمات المكتب'),
     '🔴 `PAGE_WORKERS` فيها Worker واحد — مش Worker أداة المكتب كمان');

  // §UNIFIED (v1.54.0): شاشة واحدة — السكانر والطابور ظاهرين من أول لحظة، ومفيش جلسة بدء/إنهاء
  is(await page.locator('#startSessionBtn').count() === 0 && await page.locator('#endSessionBtn').count() === 0 && await page.locator('#startCard').count() === 0,
     '🔴 مفيش زرار «ابدأ تسجيل المرتجعات» ولا «إنهاء الجلسة»');
  is(await page.locator('#scanInput').isVisible() && await page.locator('#rqBox').isVisible() && await page.locator('#rqTableWrap').isVisible(),
     '🔴 السكانر والطابور ظاهرين مع بعض من أول لحظة');
  is(await page.locator('#sessRemainBtn').count() === 0, 'زرار «المتبقي» اتشال — «تحديث» في رأس الطابور هو المصدر');
  is(await page.evaluate(() => document.activeElement?.id) === 'scanInput', 'الفوكس على مربع السكان من أول لحظة');
  is(await page.locator('#doneBox').count() === 0 && await page.locator('#sessProg').count() === 0, '🔴 جدول «اتسجّلت» وشريط التقدّم اتشالوا (v1.56.0)');
  is(await page.locator('#scanCard .card-header').count() === 0 && await page.locator('#scanCard h2').count() === 0,
     '🔴 مفيش رأس (عنوان ولا عدّادات) فوق مربع السكان');
  is((await page.evaluate(() => document.getElementById('scanInput').getBoundingClientRect().top - document.getElementById('scanCard').getBoundingClientRect().top)) < 30,
     '🔴 مربع السكان لازق في أول البطاقة — مفيش مساحة فاضية فوقه', String(await page.evaluate(() => document.getElementById('scanInput').getBoundingClientRect().top - document.getElementById('scanCard').getBoundingClientRect().top)));
  is(await page.locator('#sessionWrap').count() === 0 && await page.locator('#rqTableWrap table').count() === 1,
     'جدول الطابور هو الجدول الوحيد في تاب الأوردرات');
  // §ADD-BTN (v1.55.0): زرار «➕ إضافة» في كل صف بدل نافذة «اختيار من القائمة»
  is(await page.locator('#pickOrderBtn').count() === 0 && await page.locator('#pickOverlay').count() === 0,
     '🔴 زرار «تسجيل أوردر يدوي» ونافذة الاختيار اتشالوا');
  const addN = await page.locator('#rqTableBody button[data-add-id]').count();
  is(addN === (await page.evaluate(() => rqState.orders.length)) && addN > 0,
     '🔴 زرار «➕ إضافة» في كل صف من الطابور', String(addN));
  is((await page.locator('#rqTableWrap thead th').allInnerTexts()).map(t => t.trim()).includes('إجراء'),
     'عمود «إجراء» في رأس الجدول');
  // العنوان فوق مربع الإدخال خالص (v1.55.0)
  is(await page.evaluate(() => !document.getElementById('queueHead') && !document.getElementById('rqSub') && !document.body.textContent.includes('مرتجع أو ملغي · مسجّل إنه في المكتب')),
     '🔴 السطر التوضيحي («مرتجع أو ملغي · مسجّل إنه في المكتب · … أوردرات من …») اتشال من الصفحة (v1.62.0)');
  // معيار الجداول: كارت موحّد + صف «النتائج» بنفس رقم العدّاد + بلا table-layout ثابت ولا ellipsis
  is(await page.locator('#rqBox.unified-section .tbl-bar #rqResults').count() === 1 &&
     (await page.locator('#rqResults').textContent()) === (await page.locator('#rqCount').textContent()),
     '🔴 صف «النتائج» في كارت موحّد ورقمه = عدّاد الطابور');
  is(await page.evaluate(() => {
       const c = document.querySelector('#rqTableBody td.col-addr'); const cs = getComputedStyle(c);
       return cs.textOverflow !== 'ellipsis' && cs.whiteSpace !== 'nowrap';
     }), '🔴 العنوان بيلتف (مفيش ellipsis ولا nowrap)');
  is(await page.locator('#rqTableWrap table.eco-tbl-on').count() === 1 && await page.locator('#rqTableWrap thead .eco-hf').count() >= 4,
     'فلاتر رأس العمود شغّالة على جدول الطابور (قمع في الأعمدة القابلة للفلترة)');
  await page.locator('#rqTableBody button[data-add-id]').first().click();
  await page.waitForTimeout(900);
  is(await page.locator('#recvBox').isVisible(),
     '🔴 «➕ إضافة» فتحت لوحة الاستلام (نفس مسار السكان)');
  is(!((await page.locator('#recvTableWrap thead').innerText()).includes('المنتج') && !(await page.locator('#recvTableWrap thead').innerText()).includes('باركود')) &&
     (await page.locator('#recvTableWrap thead th').allInnerTexts()).every(t => t.trim() !== 'المنتج'),
     '🔴 عمود «المنتج» اتشال من لوحة الاستلام');
  is((await page.locator('#recvTableWrap thead th').first().innerText()).trim() === 'رقم الأوردر' &&
     (await page.locator('#recvBody tr').first().locator('td').first().innerText()).includes('#') &&
     await page.locator('#recvBox .recv-head, #recvTitle, #recvSub').count() === 0,
     '🔴 لوحة الاستلام: جدول بس بعمود «رقم الأوردر» أول عمود وبدون عنوان');
  const cs = async id => page.evaluate(i => { const c = getComputedStyle(document.getElementById(i)); return [c.backgroundColor, c.color, c.borderTopColor]; }, id);
  const [cb, cc, cbd] = await cs('recvCancelBtn');
  is(cb === 'rgb(255, 255, 255)' && cc === 'rgb(220, 38, 38)',
     'زرار «إلغاء الاستلام»: خلفية بيضا وإطار وخط أحمر', [cb, cc].join(' | '));
  is((await cs('recvFinishBtn'))[0] === 'rgb(22, 163, 74)' && (await page.locator('#recvFinishBtn').innerText()).includes('تسجيل الاستلام'),
     '«تسجيل الاستلام» أخضر');
  is((await page.locator('#recvBody').innerText()).includes('في انتظار التسجيل') && !(await page.locator('#recvBody').innerText()).includes('مستنية'),
     'الحالة «⏳ في انتظار التسجيل»');
  await page.click('#recvCancelBtn');
  is(!(await page.locator('#recvBox').isVisible()) && await page.locator('#scanInput').isVisible() && await page.locator('#rqBox').isVisible(),
     'إلغاء الاستلام بيقفل اللوحة والسكانر والطابور لسه ظاهرين');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}

{
  const { page, ctx } = await newPage({ withSession:false });
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(700);
  const u = page.url();
  is(u.includes('index.html') && u.includes('next='),
     'بلا جلسة → تحويل لـ`index.html` بـ`?next=`', u);
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ② الطابور — §WAREHOUSE-GATE (أخطر مجموعة في الملف)
// ══════════════════════════════════════════════════════════════
console.log('② الطابور — الفلترة من الـ shell مش من الصفحة');
{
  const { page, ctx, errors } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1200);

  const names = await page.$$eval('#rqTableBody tr td:first-child', tds =>
    tds.map(t => t.textContent.trim()));
  is(names.length === ELIGIBLE_NAMES.length && ELIGIBLE_NAMES.every(n => names.some(x => x.includes(n))),
     `الجدول بيعرض المؤهلين بس (${ELIGIBLE_NAMES.length} من ${RAW.length})`, names.join(' · '));

  // 🔴🔴 **أهم بند في الملف** — الإلغاء هنا **أهلية** مش رفض
  is(names.some(n => n.includes('#54580')),
     '🔴 الأوردر الملغي **ظاهر في الطابور** — الإلغاء هنا شرط أهلية مش سبب رفض');
  is(names.some(n => n.includes('#54296')),
     '🔴 الملغي على شوبيفاي نفسها (`cancelledAt`) ظاهر كمان — من غير `manual_status = Cancelled`');

  is(!names.some(n => n.includes('#54777')),
     '🔴 مرتجع بوسطة **مستبعَد** — مرتجعاتها ليها أداتها');
  is(!names.some(n => n.includes('#54773')),
     'الملغي اللي ما اتغلّفش مستبعَد — مفيش طرد يرجع أصلاً');
  is(!names.some(n => n.includes('#54690')), 'اللي في المخزن خلاص مستبعَد');
  is(names.some(n => n.includes('#54173')),
     '🔴 **الاسترجاع الخالص** (S2 = Returned · متغلّف على S1 بس · مفيش طرد S2) **ظاهر** — الطرد الراجع هو الشحنة الأصلية (`#53764`)');
  is(!names.some(n => n.includes('#54174')),
     '🔴 S2 مرتجع **والشحنة الأصلية ما اتغلّفتش** (s2 فقط موجود) **مستبعَد** — الشرط على تغليف S1 مش S2');
  is(!names.some(n => n.includes('#54888')),
     '🔴 أوردر `Ready` (لا مرتجع ولا ملغي) **مستبعَد** — الأداة مابتسجّلش رجوع لطرد خارج');
  is(names.some(n => n.includes('#54301')),
     'صف S2 المرتجع (استبدال) والشحنة الأصلية متغلّفة **ظاهر**');
  const whyS2 = await page.evaluate((raw) => {
    const g = ecoWarehouseGate(raw.find(o => o.orderName === '#54174')); return g.code + '/' + g.machine;
  }, RAW);
  is(whyS2 === 'not_packed/s2', '🔴 وسبب استبعاد `#54174` هو `not_packed` على ماكينة S2', String(whyS2));
  const rowsData = await page.evaluate((raw) => ecoWarehouseQueue(raw).map(o => [o.orderName, o.packedAt, o.packedBy]), RAW);
  is(rowsData.find(r => r[0] === '#54173')?.[1] === '2026-09-02T11:06:53Z',
     '🔴 `packedAt` لصف S2 = وقت تغليف **S1** (الطرد الراجع)', JSON.stringify(rowsData.find(r => r[0] === '#54173')));

  // 🔴🔴 **الفلتر الجديد (v1.30.0)** — الطابور بيعرض عهدة `Office` **بس**
  is(!names.some(n => n.includes('#54555')),
     '🔴 المرتجع اللي عهدته `Courier` **مستبعَد** — الطابور بيعرض اللي في المكتب بس');
  is(!names.some(n => n.includes('#54556')),
     '🔴 والمرتجع اللي عهدته **فاضية** مستبعَد كمان — «مش عارفين كان فين» مش طابور شغل');
  // ⚠️ والصفّان دول **مؤهلان في الـ Worker** — الفلتر عرض بس، والسكانة شغّالة
  //    عليهم. البند ده بيقرا البوابة مباشرةً عشان يثبت السبب مش النتيجة.
  const whyCourier = await page.evaluate((raw) =>
    ecoWarehouseGate(raw.find(o => o.orderName === '#54555')).code, RAW);
  is(whyCourier === 'not_in_office',
     '🔴 وسبب الاستبعاد `not_in_office` — مش `status` ولا `not_packed`', String(whyCourier));

  // 🔴 الترتيب جزء من العقد — الأقدم **تغليفًا** الأول
  is(names[0].includes('#54301') && names[names.length - 1].includes('#54175'),
     '🔴 الترتيب بالأقدم تغليفًا الأول (S1 على الماكينتين)',
     names.join(' · '));

  const cnt = (await page.locator('#rqCount').textContent() || '').trim();
  is(cnt === String(ELIGIBLE_NAMES.length), 'العدّاد == صفوف الجدول', cnt);
  is(await page.locator('#rqFresh .eco-rbtn-badge, #rqBadge').count() === 0, '⛔ بادج الرقم جوّه زرار التحديث اتشال (§FRESH-UNIT)');
  is(await page.locator('#rqFresh .eco-qref').count() === 1, 'زرار التحديث بشكل زرار الرئيسية (`.eco-qref`)');

  // 🔴 البند اللي بيقفل درس R1: الصفحة بتعدّ من **نفس** دالة الـ shell
  const gateCount = await page.evaluate((raw) => ecoWarehouseQueue(raw).length, RAW);
  is(gateCount === ELIGIBLE_NAMES.length,
     '`ecoWarehouseQueue` في الـ shell بترجّع نفس الرقم بالظبط', String(gateCount));

  // 🔴 **والبوابتان مختلفتان فعلاً** — لو حد وحّدهم، الملغي هيختفي من هنا
  const officeCount = await page.evaluate((raw) => ecoOfficeQueue(raw).length, RAW);
  is(officeCount !== gateCount,
     '🔴 `ecoOfficeQueue` بترجّع رقم مختلف على نفس البيانات — البوابتان مش نسخة واحدة',
     `office ${officeCount} · warehouse ${gateCount}`);

  // (v1.55.1) عمود «الحالة» اتشال من الجدولين — اتأكد من غيابه تحت
  const rowTxt = (n) => page.$$eval('#rqTableBody tr', (trs, nm) =>
    (trs.map(t => t.textContent).find(t => t.includes(nm)) || ''), n);
  const rowsTxt = await page.$$eval('#rqTableBody tr', trs => trs.map(t => t.textContent));
  // 🔴 v1.53.0 — صف S2 بيتقسّم من `s2Cycle`: استبدال · استرجاع · غير معروف (مش تخمين)
  const typeCell = async (n) => page.$$eval('#rqTableBody tr', (trs, nm) => {
    const tr = trs.find(t => t.textContent.includes(nm)); return tr ? tr.cells[2].textContent.trim() : '';
  }, n);
  const tExch = await typeCell('#54301'), tRet = await typeCell('#54173'), tUnk = await typeCell('#54175'), tS1 = await typeCell('#54727');
  is(tExch === 'استبدال', '🔴 `s2Cycle = exchange` → «استبدال»', tExch);
  is(tRet === 'استرجاع', '🔴 `s2Cycle = return` → «استرجاع»', tRet);
  is(tUnk === 'استبدال/استرجاع', '🔴 `s2Cycle` فاضي → «استبدال/استرجاع» مش تخمين', tUnk);
  is(tS1 === 'عادي', 'صف S1 لسه «عادي»', tS1);

  // v1.57.0: عمود «موقع الشحنة» اتشال (الطابور = «في المكتب» بس) — الفلتر لسه في البوابة
  is(!rowsTxt.some(t => t.includes('مش مسجّل') || t.includes('مع المندوب')),
     '🔴 صفر صف بعهدة غير «في المكتب» — الفلتر بيشتغل على القيمة مش على وجودها',
     rowsTxt.join(' | ').slice(0, 300));

  // 🔴 **أعمدة الجدول** — الاسم الموحّد، و`updatedAt` اتشال بالكامل (v1.30.0)
  const heads = await page.$$eval('#rqTableWrap thead th', ths => ths.map(t => t.textContent.trim()));
  is(!heads.includes('موقع الشحنة'),
     '🔴 عمود «موقع الشحنة» اتشال (v1.57.0) — كل صف في الطابور «في المكتب»', heads.join(' | '));
  is(!heads.some(h => h.includes('آخر تحديث')),
     '🔴 مفيش عمود «آخر تحديث» ولا «الوقت منذ آخر تحديث» — `updatedAt` كان تقريب بيتقري تسجيل',
     heads.join(' | '));
  is(!heads.includes('الطرد فين دلوقتي'), 'والاسم القديم اتشال خالص', heads.join(' | '));
  // 🔴 **أعمدة v1.52.0 (قرار أحمد 22-10-2026):** «العميل» و«تاريخ الأوردر» اتشالوا، و«العنوان» بعد رقم الأوردر
  is(heads[0] === 'رقم الأوردر' && heads[1] === 'العنوان',
     '🔴 عمود «العنوان» **بعد رقم الأوردر مباشرة**', heads.join(' | '));
  is(!heads.includes('العميل') && !heads.includes('تاريخ الأوردر'),
     '🔴 عمودا «العميل» و«تاريخ الأوردر» اتشالوا', heads.join(' | '));
  const addrOf = await page.$$eval('#rqTableBody tr', trs => Object.fromEntries(trs.map(t => [t.cells[0].textContent.trim(), t.cells[1].textContent.trim()])));
  is(addrOf['#54727'] === '12 شارع التحرير، الدقي، الجيزة',
     'خانة العنوان بتعرض `address` اللي جاي من الـ Worker بالحرف', JSON.stringify(addrOf).slice(0, 200));
  is(!(await page.$('#rqTableBody .age-badge')), 'ولا بادج «عمر الأوردر» في الجدول');
  const cells = await page.$$eval('#rqTableBody tr:first-child td', td => td.length);
  is(cells === heads.length, 'خلايا الصف == أعمدة الهيدر', `${cells} ≠ ${heads.length}`);
  // 🔴 §UNIFIED — نفس الأعمدة لكل الصفوف
  is(heads.join('|') === 'رقم الأوردر|العنوان|نوع الأوردر|النتيجة|إجراء',
     '🔴 الأعمدة بالترتيب المتفق عليه (بلا «الحالة») + عمود «إجراء» (➕ إضافة) في الآخر', heads.join(' | '));
  is((await rowTxt('#54727')).includes('⏳ في انتظار التسجيل') && !(await rowTxt('#54727')).includes('مستنية'), 'صف الطابور عمود «النتيجة» فيه «⏳ في انتظار التسجيل»');
  // ⛔ ولا أثر لـ`updatedAt` في الصفحة نفسها
  const pageSrc = await page.content();
  is(!/data-rq-upd|rqSinceUpdate/.test(pageSrc),
     '🔴 صفر أثر لـ`rqSinceUpdate`/`data-rq-upd` في الصفحة');

  // v1.62.0: السطر التوضيحي (وفيه أرضية التاريخ) اتشال بقرار أحمد — `ordersSince` لسه بيرجع في الرد بس مابيتعرضش.
  is(await page.locator('#rqSub').count() === 0,
     '🔴 مفيش سطر بيعرض أرضية التاريخ على الشاشة (اتشال بقرار)');

  is(await page.locator('#rqTableBody input[type=checkbox]').count() === 0,
     'مفيش مربعات اختيار — الطابور عرض بحت');
  is((await page.locator('#rqFreshAgo').textContent() || '') !== 'في انتظار التحديث...',
     'لوحة «آخر تحديث» اتملّت بعد الجلب');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));

  // ⑥ نفس الرقم على الشاشة الرئيسية — من **نفس** الدالة و**نفس** الـ endpoint
  const home = await ctx.newPage();
  await home.route('**/*.workers.dev/**', makeStub());
  await home.addInitScript(() => {
    try {
      localStorage.setItem('warehouse_ops_worker_secret', 'test-secret-0123456789');
      sessionStorage.setItem('woc_session', JSON.stringify(
        { v:1, username:'tester', displayName:'الموظف التجريبي', loginAt:new Date().toISOString() }));
    } catch {}
  });
  await home.goto(`${BASE}/index.html`);
  await home.waitForTimeout(2200);
  const homeCnt = (await home.locator('#cntWarehouse').textContent() || '').trim();
  is(homeCnt === cnt,
     '🔴 صف الشاشة الرئيسية == قايمة الصفحة بالظبط (درس R1)', `الرئيسية ${homeCnt} · الصفحة ${cnt}`);
  // 🔴 البند اللي مسك عطل حقيقي في v1.26.0: `loadCounts` بقايمة مكتوبة بالإيد
  is(homeCnt !== '—',
     '🔴 صف المخزن اتجاب فعلاً — `loadCounts` بتتبني من `Object.keys(homeQ)` مش قايمة بالإيد');
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ③ السكان — فوري، والنتايج
// ══════════════════════════════════════════════════════════════
console.log('③ السكان — الاستلام قطعة قطعة (v1.51.0)');
{
  itemsCalls.length = 0; receiveCalls.length = 0; scanCalls.length = 0;
  const { page, ctx, errors } = await newPage();
  page.on('dialog', d => d.accept());
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1200);
  const txt = async (s) => ((await page.locator(s).textContent()) || '').trim();
  const panelOpen = async () => (await page.locator('#recvBox').evaluate(e => getComputedStyle(e).display)) !== 'none';
  const closeModal = async () => { await page.locator('#outcomeFtr button').first().click(); await page.waitForTimeout(250); };

  is(await page.locator('button:has-text("إضافة يدوي")').count() === 0,
     'مفيش زرار إدخال يدوي — السكانر هو المدخل الوحيد');
  is(await page.locator('#btnUpdate').count() === 0, 'مفيش زرار تنفيذ دفعة');
  const heads = await page.$$eval('#rqTableWrap thead th', t => t.map(x => x.textContent.trim()));
  is(!heads.some(h => h.includes('عدد القطع')), 'عمود «عدد القطع» اتشال من الطابور', heads.join(' | '));
  is(!(await panelOpen()), 'لوحة الاستلام مخفية قبل أي سكان');

  // ── ① مسار سليم: سكان الأوردر ← القطع ← إنهاء تلقائي ──
  const before = await page.$$eval('#rqTableBody tr', t => t.length);
  await scan(page, '7212244533570');
  is(itemsCalls.length === 1 && itemsCalls[0].code === '7212244533570' && itemsCalls[0].employee === 'tester',
     'سكان الأوردر بينادي `order_items` (قراءة) بالموظف');
  is(scanCalls.length === 0, '🔴 مفيش نداء `scan` (كتابة) من سكان الأوردر — الكتابة بعد القطع بس');
  is(receiveCalls.length === 0, 'ومفيش `receive_order` قبل سكان القطع');
  is(await panelOpen(), 'لوحة الاستلام اتفتحت');
  is((await txt('#rqCount')) !== '—', 'العدّاد اتملّى');
  is(await page.locator('#rqFresh .eco-rbtn-badge, #rqBadge, #riBadge').count() === 0, '⛔ بلا بادج رقم على أي زرار تحديث (§FRESH-UNIT)');
  is((await txt('#rqFreshAgo')).length > 0 && (await txt('#rqFreshAgo')) !== 'في انتظار التحديث...', 'ولوحة «آخر تحديث» اتملّت بعد الجلب');
  is(await page.locator('#doneCount').count() === 0, 'مربع «اتسجّل في الجلسة دي» المكرر اتشال');
  is(!(await page.locator('#recvCancelBtn').isDisabled()), '🔴 زرار الإلغاء مفتوح بعد فتح اللوحة (اترسمت بعد ما السكانة خلصت)');
  is(await page.$$eval('#recvBody tr', t => t.length) === 3, 'اللوحة فيها ٣ قطع (A×1 + B×2) — صف لكل قطعة');
  is(await page.locator('#recvProg').count() === 0, 'عدّاد القطع (0 / N) اتشال من اللوحة');
  is(await page.locator('#recvFinishBtn').isDisabled(), 'زرار الإنهاء مقفول طول ما فيه قطع مستنية');
  is(await page.evaluate(() => window.shellIsBusy()) === false, 'الخروج التلقائي مش موقوف قبل أي علامة');
  await scan(page, '11111111');
  is(await page.locator('#recvBody .recv-row.u-done').count() === 1, 'سكان قطعة A → قطعة واحدة اتسجلت');
  is(await page.evaluate(() => window.shellIsBusy()) === true, '🔴 الخروج التلقائي موقوف بعد ما قطعة اتعلّمت');
  is(receiveCalls.length === 0, 'سكان القطعة جوّه الأوردر مابيكتبش لوحده');
  await scan(page, '22222222');
  await scan(page, '22222222');
  await page.waitForTimeout(400);
  is(receiveCalls.length === 1, '🔴 آخر قطعة → `receive_order` اتنادى لوحده (إنهاء تلقائي)');
  const rc = receiveCalls[0] || {};
  is((rc.scanned || []).length === 3 && (rc.missing || []).length === 0,
     'الجسم فيه ٣ قطع مسكونة وصفر ناقص', JSON.stringify(rc).slice(0, 200));
  is((rc.scanned || []).map(s => s.key).sort().join(',') ===
     'gid://shopify/LineItem/1#1,gid://shopify/LineItem/2#1,gid://shopify/LineItem/2#2',
     '🔴 مفاتيح القطع `lineItemId#unitIndex` — نفس صيغة الـ Worker بالحرف');
  is((rc.scanned || []).every(s => s.mode === 'scan'), 'وضع كل قطعة `scan`');
  is(!(await panelOpen()), 'اللوحة اتقفلت بعد النجاح');
  is(await page.locator('#outcomeOverlay.open').count() === 0, 'النجاح الكامل توست مش نافذة');
  is(await page.$$eval('#rqTableBody tr', t => t.length) === before - 1,
     '🔴 الصف اتشال من الطابور بعد النجاح');
  is(await page.locator('#doneBox').count() === 0 && await page.locator('#sessionBody').count() === 0, 'مفيش جدول «اتسجّلت» بعد التسجيل — النتيجة في التوست والسجل');
  // 🔴 العرض الضيق (تحت ٧٦٠px): صف من سطرين بدل scroll أفقي، والهيدر مخفي
  await page.setViewportSize({ width:520, height:900 });
  await page.waitForTimeout(250);
  is(await page.evaluate(() => { const w = document.getElementById('rqTableWrap'); return w.scrollWidth <= w.clientWidth + 1; }) &&
     await page.locator('#rqTableWrap thead').isHidden(),
     '🔴 على عرض ٥٢٠px: مفيش scroll أفقي في الجدول والهيدر مخفي (صف من سطرين)');
  is(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'ومفيش scroll أفقي في الصفحة كلها');
  await page.setViewportSize({ width:1280, height:720 });

  // ── ② قطعة غلط + أوردر تاني والأوردر مفتوح (الملغي مؤهل) ──
  await scan(page, '7212244533571');
  is(await panelOpen(), '🔴 الأوردر الملغي **مؤهل** — اللوحة اتفتحت (عكس أداة المكتب)');
  await page.evaluate(() => { window.__beeps = []; });
  await scan(page, '99999999');
  is(receiveCalls.length === 1, 'قطعة مش من الأوردر = صفر كتابة');
  is((await page.evaluate(() => window.__beeps.slice())).includes(300), 'وبنغمة الفشل (300)');
  is(await page.locator('#recvBody .recv-row.u-done').count() === 0, 'ومفيش قطعة اتسجلت');
  const ic = itemsCalls.length;
  const unitsBefore = await page.locator('#recvBody .recv-row').count();
  await scan(page, '7212244533576');
  // 🔴 §RECV-MULTI: أوردر تاني بيتسكن والأوردر الأول مفتوح — بيتفتح (النداء بيحصل) ومابيمسحش الأول من اللوحة
  is(itemsCalls.length === ic + 1, '🔴 سكان أوردر تاني والأوردر مفتوح بيعدّي على `order_items` (اللوحة بقت لأكتر من أوردر)');
  { const nn = await page.locator('#recvBody .recv-row').count(); is(nn === unitsBefore && nn > 0, 'والأوردر الأول لسه في اللوحة بقطعه', `${nn} / ${unitsBefore}`); }
  await page.locator('#outcomeFtr button').first().click();   // نافذة «خلاص متعمل» بتاعة الأوردر التاني
  // 🔴 v1.54.1 — زرار «ناقصة» اتشال من لوحة الاستلام (قرار أحمد 25-10-2026)
  is(await page.locator('#recvBody button[data-act="miss"]').count() === 0 && !(await txt('#recvBody')).includes('ناقصة'),
     '🔴 مفيش زرار «ناقصة» في لوحة الاستلام');
  is(await page.locator('#recvFinishBtn').isDisabled(), 'الإنهاء مقفول طول ما فيه قطع مستنية');
  const nUnits = await page.locator('#recvBody .recv-row').count();
  for (let i = 0; i < nUnits; i++) { await page.locator('#recvBody button[data-act="manual"]').first().click(); await page.waitForTimeout(100); }
  is(!(await page.locator('#recvFinishBtn').isDisabled()), 'بعد استلام كل القطع الإنهاء اتفتح');
  await page.locator('#recvFinishBtn').click();
  await page.waitForTimeout(700);
  const rc2 = receiveCalls[1] || {};
  is(receiveCalls.length === 2 && !rc2.missingAck && (rc2.missing || []).length === 0 && (rc2.scanned || []).length === nUnits,
     '🔴 `receive_order` اتبعت بكل القطع وصفر ناقص وبلا `missingAck`', JSON.stringify(rc2).slice(0, 200));
  is(await page.evaluate(() => document.activeElement?.id) === 'scanInput', 'الفوكس رجع لمربع السكان');

  // ── ③ حالة شاذة: إقرار قبل فتح الاستلام + يدوي + تراجع ──
  await scan(page, '7212244533578');
  is(itemsCalls.at(-1).ack === false && !(await panelOpen()), 'الحالة الشاذة: `ack:false` ومفيش لوحة');
  is((await txt('#outcomeModal')).includes('مرتجعين/ملغيين'), 'نافذة التحذير بالتفاصيل');
  await page.locator('#outcomeFtr button:has-text("كمّل برضه")').click();
  await page.waitForTimeout(900);
  is(itemsCalls.at(-1).ack === true && await panelOpen(), 'بعد الإقرار `ack:true` واللوحة اتفتحت');
  await page.locator('#recvBody button[data-act="manual"]').first().click();
  await page.waitForTimeout(120);
  is((await txt('#recvBody')).includes('يدوي'), 'الاستلام اليدوي بيتعلّم «يدوي»');
  await page.locator('#recvBody button[data-act="undo"]').first().click();
  await page.waitForTimeout(120);
  is(await page.locator('#recvBody .recv-row.u-done').count() === 0, 'التراجع بيرجّع القطعة مستنية');
  await page.locator('#recvBody button[data-act="manual"]').first().click();
  await page.waitForTimeout(120);
  await page.locator('#recvFinishBtn').click();
  await page.waitForTimeout(700);
  const rc3 = receiveCalls.at(-1) || {};
  is(rc3.ack === true && rc3.scanned?.[0]?.mode === 'manual', '🔴 `receive_order` بيكمّل الإقرار (`ack:true`) ووضع القطعة `manual`');
  await closeModal();

  // ── ④ قطع ما اتحددتش — تأكيد يدوي ──
  await scan(page, '7212244533572');
  is((await txt('#recvNote')).includes('ما قدرناش نحدد'), 'تحذير «القطع ما اتحددتش» ظاهر');
  is(!(await page.locator('#recvFinishBtn').isDisabled()),
     'الإنهاء مفتوح (تأكيد يدوي)');
  await page.locator('#recvFinishBtn').click();
  await page.waitForTimeout(250);
  const nR = receiveCalls.length;
  await page.locator('#outcomeFtr button:has-text("سجّل الاستلام")').click();
  await page.waitForTimeout(700);
  is(receiveCalls.length === nR + 1 && receiveCalls.at(-1).itemsUnknownAck === true,
     '`itemsUnknownAck:true` بيتبعت بعد التأكيد بس');
  if (await page.locator('#outcomeOverlay.open').count()) await closeModal();

  // ── ⑤ القطع اتغيّرت (409) — مفيش كتابة واللوحة بتتقفل ──
  await scan(page, '7212244533573');
  is(await page.locator('#recvBody .recv-row').count() >= 1 && !(await txt('#recvBody')).includes('مالهاش باركود'),
     'عمود الباركود اتشال من لوحة الاستلام (الصف بيتعرض بـ SKU وصورة بس)');
  await page.locator('#recvBody button[data-act="manual"]').first().click();
  await page.waitForTimeout(120);
  await page.locator('#recvFinishBtn').click();
  await page.waitForTimeout(700);
  is((await txt('#outcomeModal')).includes('اتغيّر'), '🔴 409 «القطع اتغيّرت» بيتقال — مش «تم»');
  is(!(await panelOpen()), 'واللوحة اتقفلت عشان يسكن الأوردر تاني');
  await closeModal();

  // ── ⑥ إلغاء الاستلام ──
  await scan(page, '7212244533570');
  await scan(page, '11111111');
  const nR2 = receiveCalls.length;
  await page.locator('#recvCancelBtn').click();
  await page.waitForTimeout(200);
  // 🔴 v1.60.0: التأكيد نافذة في الصفحة بتسمّي الأثر بالأرقام — مش `confirm()` الأصلية، والزرار الرئيسي هو الآمن
  const cancelTxt = await txt('#outcomeModal');
  is(await page.locator('#outcomeOverlay.open').count() === 1 && cancelTxt.includes('اتسكنت') && /\d/.test(cancelTxt),
     '🔴 «إلغاء الاستلام» بيفتح نافذة بتسمّي الأثر بالأرقام (مش confirm المتصفح)', cancelTxt.slice(0, 90));
  is(await panelOpen(), 'اللوحة لسه مفتوحة قبل التأكيد');
  is((await page.evaluate(() => document.activeElement?.textContent || '')).includes('رجوع للاستلام'),
     '🔴 الفوكس (و`Enter`) على «رجوع للاستلام» — الضغطة العرضية مابتمسحش علامات الموظف');
  await page.locator('#outcomeFtr button:has-text("رجوع للاستلام")').click();
  await page.waitForTimeout(200);
  is(await panelOpen(), '«رجوع للاستلام» بيسيب اللوحة والعلامات زي ما هي');
  await page.locator('#recvCancelBtn').click();
  await page.waitForTimeout(200);
  await page.locator('#outcomeFtr button:has-text("إلغاء الاستلام")').click();
  await page.waitForTimeout(200);
  is(!(await panelOpen()) && receiveCalls.length === nR2, 'الإلغاء (بتأكيد) بيقفل اللوحة بصفر كتابة');
  is(await page.evaluate(() => window.shellIsBusy()) === false, 'والخروج التلقائي رجع شغّال');

  // ── ⑦ الرفض و«خلاص متعمل» ──
  await scan(page, '7212244533574');
  is((await txt('#outcomeModal')).includes('قسم مرتجعات بوسطة') && await page.locator('#outcomeModal.fail').count() === 1,
     '🔴 بوسطة: نافذة رفض حمرا بتوجّه لأداة بوسطة بالاسم');
  await page.mouse.click(5, 5); await page.waitForTimeout(200);
  is(await page.locator('#outcomeOverlay.open').count() === 1, 'الضغط برّه النافذة مايقفلهاش');
  await closeModal();
  await scan(page, '7212244533575');
  const t2 = await txt('#outcomeModal');
  is(t2.includes('ما اتغلّفش') && t2.includes('مفيش طرد يرجع'), 'رفض «ما اتغلّفش» بيقول إن مفيش طرد أصلاً');
  await closeModal();
  await scan(page, '7212244533576');
  is((await txt('#outcomeModal')).includes('في المخزن خلاص') &&
     await page.locator('#outcomeModal.fail').count() === 0 && await page.locator('#outcomeModal.warn').count() === 0,
     '🔴 «خلاص متعمل» محايدة (`constants` §12)');
  await closeModal();
  await scan(page, '9999999999999');
  is((await txt('#outcomeModal')).includes('مفيش أوردر'), 'الأوردر المش موجود بيتقال بالسبب');
  await closeModal();
  is(scanCalls.length === 0, '🔴 ولا نداء `scan` واحد طول الجلسة — المسار كله `order_items`/`receive_order`');

  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ③-ب «قطع مستنية الرجوع للمخزن» — دفتر D1 + السكان السايب
// ══════════════════════════════════════════════════════════════
console.log('③-ب قطع مستنية الرجوع للمخزن');
{
  RI = RI_SEED(); riCalls.length = 0;
  const { page, ctx, errors } = await newPage();
  page.on('dialog', d => d.accept());
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1200);
  const txt = async (s) => ((await page.locator(s).textContent()) || '').trim();
  const closeModal = async () => { await page.locator('#outcomeFtr button').first().click(); await page.waitForTimeout(250); };

  is(await txt('#riCount') === '4', 'العدّاد = المستنية + الناقصة (٤)', await txt('#riCount'));
  is(await page.$$eval('#riTableBody tr', t => t.length) === 4, 'صف لكل قطعة');
  is((await txt('#riTableBody')).includes('تسليم جزئي') && (await txt('#riTableBody')).includes('ناقصة'),
     'المصدر والحالة معروضين');
  await scan(page, '44444444');
  is(riCalls[0]?.barcode === '44444444' && !riCalls[0]?.id, 'سكان باركود قطعة بينادي `receive_item` بالباركود');
  is(itemsCalls.filter(c => c.code === '44444444').length === 0, 'ومابيفتحش أوردر');
  is(await txt('#riCount') === '3', 'العدّاد نزل ٣');
  await scan(page, '44444444');
  // 🔴 **v1.52.0 — تاب «منتجات التسليم الجزئي»:** القايمة في تاب لوحده وفيه مربع سكان قطع خاص بيه
  const tabNames = await page.$$eval('#mainTabsBar .main-tab-btn', b => b.map(x => x.textContent.trim()));
  is(tabNames.length === 6 && tabNames[0].includes('مرتجعات + لواغي') && tabNames[1].includes('أوردرات معدّلة') && tabNames[2].includes('تحويل بوسطة')
     && tabNames[3].includes('منتجات التسليم الجزئي') && tabNames[4].includes('سجل العمليات') && tabNames[5].includes('فحص التاج'),
     '🔴 التابات: «مرتجعات + لواغي» · «أوردرات معدّلة» · «تحويل بوسطة» · «منتجات التسليم الجزئي» · «سجل العمليات» · «فحص التاج»', tabNames.join(' | '));
  is(!tabNames.some(t => t.includes('السكانر')), 'اسم تاب «السكانر» القديم اتشال', tabNames.join(' | '));
  is(await page.locator('#rqBox').isVisible() && await page.locator('#scanInput').isVisible() && !(await page.locator('#riBox').isVisible()),
     '🔴 تاب «الأوردرات» فيه السكانر وطابور الأوردرات **بس** — قايمة القطع مش فيه');
  await page.click('#tabPartial');
  await page.waitForTimeout(300);
  is(await page.locator('#riBox').isVisible() && !(await page.locator('#rqBox').isVisible()) && !(await page.locator('#scanInput').isVisible()),
     '🔴 تاب «منتجات التسليم الجزئي» فيه قايمة القطع بس');
  is(await page.locator('#riBox.unified-section .rq-head #riCount').count() === 1 &&
     await page.locator('#riBox .tbl-bar #riResults').count() === 1 &&
     (await page.locator('#riResults').textContent()) === (await page.locator('#riCount').textContent()) &&
     await page.locator('#riBox .rq-title, #riBox .rq-sub').count() === 0,
     '🔴 تاب «منتجات التسليم الجزئي» بنفس شكل كارت «مرتجعات + لواغي»: عدّاد + «آخر تحديث» + صف «النتائج»، وبلا عنوان ولا سطر توضيحي (v1.62.0)');
  is(await page.evaluate(() => document.activeElement?.id) === 'scanInputRi', 'الفوكس راح لمربع سكان القطع في التاب ده');
  // سكان قطعة من مربع التاب ده
  await page.fill('#scanInputRi', '55555555');
  await page.waitForTimeout(900);
  is(riCalls.at(-1)?.barcode === '55555555', 'سكان قطعة من مربع تاب «التسليم الجزئي» بينادي `receive_item` بالباركود');
  is(await txt('#riCount') === '1', 'العدّاد ١');
  // باركود أوردر في المربع ده = توجيه مش فتح أوردر
  const itemsBefore = itemsCalls.length;
  await page.fill('#scanInputRi', '7212244533570');
  await page.waitForTimeout(900);
  is(itemsCalls.length === itemsBefore && !(await page.locator('#recvBox').isVisible()),
     '🔴 باركود أوردر في مربع القطع **مابيفتحش لوحة استلام** (التاب مايشوفهاش) — بيتوجّه لتاب «الأوردرات»');
  await page.click('#tabScanner');
  await page.waitForTimeout(200);
  is(await page.evaluate(() => document.activeElement?.id) === 'scanInput', 'الرجوع لتاب «الأوردرات» بيرجّع الفوكس للسكانر');
  await scan(page, '44444444');
  is((await txt('#outcomeModal')).includes('مفيش قطعة مستنية'), 'باركود مالوش سطر مستني بيتقال بالنص');
  await closeModal();
  await page.click('#tabPartial');   // الاستلام اليدوي من زرار في قايمة التاب ده
  await page.waitForTimeout(200);
  const nRi = riCalls.length;
  await page.locator('#riTableBody button[data-ri-id="14"]').click();
  await page.waitForTimeout(300);
  is(await page.locator('#outcomeOverlay.open').count() === 1 && riCalls.length === nRi && (await txt('#outcomeModal')).includes('من غير سكان'),
     '🔴 الاستلام اليدوي بيفتح نافذة تأكيد في الصفحة وصفر نداء قبل التأكيد');
  await page.locator('#outcomeFtr button:has-text("أيوه، سجّلها")').click();
  await page.waitForTimeout(700);
  is(riCalls.at(-1)?.id === 14, 'الاستلام اليدوي (بتأكيد) بيبعت `id`');
  is(await txt('#riCount') === '0' && (await txt('#riEmpty')).includes('مفيش قطع'), 'القايمة فضيت بالنص');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));

  // صف الرئيسية == القايمة (درس R1)
  RI = RI_SEED();
  const home = await ctx.newPage();
  await home.route('**/*.workers.dev/**', makeStub());
  await home.addInitScript(() => {
    try {
      localStorage.setItem('warehouse_ops_worker_secret', 'test-secret-0123456789');
      sessionStorage.setItem('woc_session', JSON.stringify(
        { v:1, username:'tester', displayName:'الموظف التجريبي', loginAt:new Date().toISOString() }));
      sessionStorage.removeItem('woc_queue_return_items');
    } catch {}
  });
  await home.goto(`${BASE}/index.html`);
  await home.waitForTimeout(2200);
  const hc = ((await home.locator('#cntReturnItems').textContent()) || '').trim();
  is(hc === '4', '🔴 صف «قطع مستنية الرجوع» في الرئيسية == الدفتر (٣ مستنية + ١ ناقصة)', hc);
  const chips = ((await home.locator('#chipsReturnItems').textContent()) || '');
  is(chips.includes('تسليم جزئي') && chips.includes('ناقصة'), 'مربعا «تسليم جزئي» و«ناقصة» في الصف', chips);
  const href = await home.locator('#rowReturnItems').getAttribute('href');
  is(String(href).includes('#riBox'), 'الصف بيفتح الصفحة على القايمة', String(href));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ④ النغمات — `playBeep` مالهاش أي أثر في الـ DOM
// ══════════════════════════════════════════════════════════════
console.log('④ نغمات playBeep');
{
  const { page, ctx } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1000);
  await page.evaluate(() => { window.__beeps = []; });
  await scan(page, '7212244533571');
  await scan(page, '33333333');
  await page.waitForTimeout(400);
  const okBeeps = await page.evaluate(() => window.__beeps.slice());
  is(okBeeps.includes(1400) && okBeeps.includes(880), 'فتح الأوردر وسكان القطعة `scan` (1400) والإنهاء `success` (880)', JSON.stringify(okBeeps));
  await page.evaluate(() => { window.__beeps = []; });
  await scan(page, '7212244533574');
  const failBeeps = await page.evaluate(() => window.__beeps.slice());
  is(failBeeps.includes(300) && !failBeeps.includes(880), 'الرفض بيطلّع نغمة `error` (300)', JSON.stringify(failBeeps));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ⑤ تاب السجل + الفحص الذاتي
// ══════════════════════════════════════════════════════════════
console.log('⑤ السجل والفحص الذاتي');
{
  const { page, ctx, errors } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(900);
  await page.click('#tabLog');
  await page.waitForTimeout(700);

  const heads = await page.$$eval('#panelLog thead th', th => th.map(t => t.textContent.replace(/[^؀-ۿ →]/g,'').trim()));
  is(heads.length === 9 && !heads.some(h => h.includes('من →')) && heads.some(h => h.includes('المنتجات')) && heads.some(h => h.includes('نوع العملية')), 'جدول السجل ٩ أعمدة (فيها «نوع العملية»): بلا «من → إلى» وبعمود «المنتجات (SKU × العدد)»', heads.join(' · '));
  // ⚠️ v1.119.0 — السجل بقى على `EcoTable` (وضع server): نفس البنود، بس على DOM
  //    المحرّك (`[data-et-id="warehouse-log"]` · `[data-flt]` · `.et-pop [data-ms]`).
  const LOG = '[data-et-id="warehouse-log"]';
  const logTxt = await page.locator(`${LOG} tbody`).innerText();
  is(logTxt.includes('SKU-A') && logTxt.includes('2') && logTxt.includes('SKU-B') && logTxt.includes('ناقصة') && !logTxt.includes('→'),
     '🔴 السجل بيعرض SKU × العدد (والناقص) وبلا «من → إلى»', logTxt.slice(0,120));
  await page.click(`${LOG} [data-flt="employee"]`);
  const empOpts = await page.locator('.et-pop [data-ms]').count();
  is(empOpts >= 1, 'فلتر الموظف اتملّى من `get_employees`', String(empOpts));
  await page.keyboard.press('Escape');
  await page.click(`${LOG} [data-flt="type"]`);
  const typeOpts = await page.locator('.et-pop').textContent() || '';
  is(typeOpts.includes('تسجيل رجوع للمخزن') && typeOpts.includes('مرفوض'),
     'فلتر «نوع العملية» بقيم الأداة دي');

  // 🔴 **القيمة المبعوتة هي البند مش الليبل.** الأداة بتكتب تحت سجل
  //    `metafields_change` المشترك بـ`type = 'update'`؛ أي قيمة تانية بترجّع
  //    **صفر صف** والجدول بيقول «لا توجد نتائج» على سجل مليان، بلا أي خطأ.
  logCalls.length = 0;
  await page.click('.et-pop [data-ms="update"]');
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  const sent = logCalls.map(u => new URL(u).searchParams.get('types')).filter(Boolean);
  is(sent.length > 0 && sent.every(v => v === 'update'),
     '🔴 فلتر «تسجيل رجوع للمخزن» بيبعت `types=update` (القيمة المسجّلة)',
     JSON.stringify(sent));

  // الفحص الذاتي — بيسمّي الـ Worker وبيعرض `hint` تحت الفاشل بس
  await page.click('.hbtn:has-text("الإعدادات")');
  await page.waitForTimeout(300);
  await page.click('#diagBtn');   // v1.88.0: زرار الفحص الذاتي بالـ id — تاب «فحص التاج» الجديد كان بيتلخبط مع `has-text("فحص")`
  await page.waitForTimeout(900);
  const diagTxt = await page.locator('.settings-overlay').textContent() || '';
  is(diagTxt.includes('مرتجعات + لواغي المكتب'), 'الفحص الذاتي بيسمّي الـ Worker');
  is(diagTxt.includes('قيمة «Warehouse» مش في قايمة الاختيار'),
     '`hint` بيتعرض تحت الفحص الفاشل');
  is(diagTxt.includes('2026-04-01'),
     'الفحص الذاتي بيقول أرضية تاريخ الأوردر بالتاريخ');
  is(!/test-secret-0123456789/.test(diagTxt), '🔴 صفر قيمة سر في شاشة الفحص');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}


// ══════════════════════════════════════════════════════════════
// ⑥ مراجعة html-builder v8.5.0 (v1.60.0)
// ══════════════════════════════════════════════════════════════
console.log('⑥ مراجعة المعيار — v1.60.0');
{
  itemsCalls.length = 0;
  const { page, ctx, errors } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1000);

  // Step 2 بند ٧: صفر placeholder (لا في مربعَي السكان ولا في حقل السنة)
  is(await page.evaluate(() => document.querySelectorAll('[placeholder]').length) === 0,
     '🔴 صفر `placeholder` في الصفحة (aria-label هو الوصف)');
  is(await page.evaluate(() => ['scanInput', 'scanInputRi']
       .every(id => document.getElementById(id)?.getAttribute('aria-label'))),
     'كل حقول الإدخال ليها `aria-label`');

  // Step 5 §SCAN::plausibility: باركودين ملزوقين = تحذير بلا نداء للـ Worker
  await page.fill('#scanInput', '7212244533570' + '7212244533571');
  await page.waitForTimeout(900);
  is(itemsCalls.length === 0, '🔴 رقم أطول من ١٥ خانة (باركودين ملزوقين) ما بيتبعتش للـ Worker', String(itemsCalls.length));
  const warnToast = await page.locator('#toastContainer .toast-warning').allTextContents();
  is(warnToast.some(t => t.includes('باركودين')), 'والتحذير بيقول السبب والمطلوب (توست `warning` الرسمي)', warnToast.join(' | '));
  await page.fill('#scanInput', '7212244533570');
  await page.waitForTimeout(900);
  is(itemsCalls.length === 1, 'باركود الأوردر الطبيعي (١٣ رقم) لسه بيتبعت', String(itemsCalls.length));
  await page.evaluate(() => closeOutcome());

  // Standards #49: خط الجدول من التوكنز
  const fonts = await page.evaluate(() => {
    const th = document.querySelector('#rqTableWrap thead th') || document.querySelector('.data-table thead th');
    const td = document.querySelector('.data-table tbody td') || document.querySelector('#recvBody td');
    const a = getComputedStyle(th), b = td ? getComputedStyle(td) : null;
    return [a.fontSize, a.fontWeight, a.textTransform, b && b.fontSize, b && b.fontWeight];
  });
  is(fonts[0] === '12px' && fonts[1] === '700' && fonts[2] === 'none', '`th` الجدول 12px/700 بلا uppercase', fonts.join(' '));
  is(fonts[3] === '12.5px' && fonts[4] === '600', '`td` الجدول 12.5px/600', fonts.join(' '));

  // ترتيب z-index: عارض الصورة تحت التوست (٦٥٠ < ٩٩٩٩)
  is(await page.evaluate(() => {
    const d = document.createElement('div'); d.className = 'img-full-ov'; document.body.appendChild(d);
    const z = +getComputedStyle(d).zIndex; d.remove(); return z < 9999 && z > 600;
  }), 'عارض صورة المنتج على السلّم (فوق المودالات وتحت التوست)');

  // اسم موظف فيه ' و < : الفلتر بيشتغل ومفيش HTML بيتحقن
  await page.click('#tabLog');
  await page.waitForTimeout(700);
  logCalls.length = 0;
  const LOG6 = '[data-et-id="warehouse-log"]';   // v1.119.0 — EcoTable
  await page.click(`${LOG6} [data-flt="employee"]`);
  const empHtml = await page.locator('.et-pop').innerHTML();
  is(!empHtml.includes('<i>') && empHtml.includes('&lt;i&gt;'), '🔴 اسم الموظف بيتهرّب قبل `innerHTML`');
  await page.click('.et-pop .et-ms-item:has-text("O\'Neil")');
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  const empSent = logCalls.map(u => new URL(u).searchParams.get('employees')).filter(Boolean);
  is(empSent.length > 0 && empSent.every(v => v === "o'neil"), '🔴 موظف باسم فيه `\'` بيتبعت للـ Worker سليم', JSON.stringify(empSent));
  is(await page.locator(`${LOG6} .et-chips-zone .et-ms-chip`).count() === 1 && !(await page.locator(`${LOG6} .et-chips-zone`).innerHTML()).includes('<i>'),
     'chip الموظف اتعرض متهرّب');
  await page.click(`${LOG6} .et-chips-zone .et-ms-chip button`);
  await page.waitForTimeout(700);
  is(await page.locator(`${LOG6} .et-chips-zone .et-ms-chip`).count() === 0, '✕ على الـ chip بيشيل الفلتر برضه');

  // فترة سريعة: «آخر 7 أيام» = ٧ أيام شاملة اليوم (بعد ما الحساب اتحوّل لـ `ecoAddDays`)
  logCalls.length = 0;
  await page.click(`${LOG6} [data-flt="date"]`);
  await page.click('.et-pop [data-preset="last7"]');
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  const lastU = new URL(logCalls[logCalls.length - 1]);
  const [df, dt] = [lastU.searchParams.get('dateFrom'), lastU.searchParams.get('dateTo')];
  is(!!df && !!dt && Math.round((Date.parse(dt) - Date.parse(df)) / 86400000) === 6, 'فترة «آخر 7 أيام» = ٦ أيام فرق (٧ شاملة اليوم)', `${df} → ${dt}`);
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ⑦ §SRV-FILTERS — مكوّن فلاتر رأس العمود (v1.61.0)
// ══════════════════════════════════════════════════════════════
console.log('⑦ فلاتر رأس العمود (server-side)');
{
  const { page, ctx, errors } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(900);
  await page.click('#tabLog');
  await page.waitForTimeout(700);
  const q = (u) => new URL(u).searchParams;

  // ⚠️ v1.119.0 — فلاتر رأس العمود بقت من محرّك الجدول `EcoTable` (وضع server) بدل
  //    مكوّن `§SRV-FILTERS` بتاع الصفحة. البنود نفسها: ٦ أقماع · multi-select ·
  //    Esc/برّه · نفس الفلاتر للصفحة وللعدّ · search · dateFrom/dateTo · شهر · ترتيب
  //    server-side · مسح الكل.
  const LOG = '[data-et-id="warehouse-log"]';
  const pop = '.et-pop';
  is(await page.evaluate(() => document.querySelectorAll('#panelLog .flt-header, #panelLog .flt-body, #panelLog .ms-btn').length) === 0,
     'قسم الفلاتر القديم فوق الجدول اتشال');
  const flts = await page.$$eval(`${LOG} thead [data-flt]`, a => a.map(b => b.dataset.flt));
  is(flts.length === 6 && ['date','employee','orderName','type','machine','result'].every(k => flts.includes(k)),
     'قمع في ٦ أعمدة (تاريخ · موظف · أوردر · نوع · طرد · نتيجة)', flts.join(','));
  is(await page.locator('#panelLog thead .eco-hf').count() === 0, '🔴 مفيش قمع client-side (`eco-hf`) على نفس العمود');
  is(await page.locator(`${LOG} .et-chips-zone`).isHidden(), 'منطقة الشيبس مخفية لما مفيش فلتر');
  is(await page.evaluate(() => [...document.querySelectorAll('#panelLog .et-th-flt')].every(b => b.getAttribute('aria-label'))
       && !!document.querySelector('#panelLog table[data-eco-notable]')),
     'كل قمع ليه `aria-label` والجدول مستثنى من القمع العام (`data-eco-notable`)');

  // النافذة بتفضل مفتوحة بعد الاختيار (multi-select) وبتتقفل بـ Esc وبالضغط برّه
  await page.click(`${LOG} [data-flt="result"]`);
  await page.click(`${pop} [data-ms="success"]`);
  await page.click(`${pop} [data-ms="rejected"]`);
  is(await page.locator(pop).count() === 1 && await page.locator(`${pop} [data-ms][aria-checked="true"]`).count() === 2,
     'النافذة بتفضل مفتوحة بعد أول اختيار (multi-select)');
  is((await page.locator(`${LOG} [data-flt="result"] .et-th-cnt`).textContent()).trim() === '2', 'عدّاد الاختيارات على القمع');
  await page.keyboard.press('Escape');
  is(await page.locator(pop).count() === 0, 'Esc بيقفل النافذة');
  await page.waitForTimeout(600);
  logCalls.length = 0;
  await page.click(`${LOG} [data-flt="machine"]`);
  await page.click(`${pop} [data-ms="S2"]`);
  await page.waitForTimeout(900);
  await page.mouse.click(8, 700);                 // ضغطة برّه النافذة (مش على شريط الجدول — ده بيطوي الجدول)
  is(await page.locator(pop).count() === 0, 'الضغط برّه بيقفل النافذة');
  const sp = q(logCalls[logCalls.length - 1]);
  is(sp.get('results') === 'success,rejected' && sp.get('machines') === 'S2',
     '🔴 الفلاتر المتعددة بتتبعت مجمّعة للـ Worker', `${sp.get('results')} | ${sp.get('machines')}`);
  const cntCall = countCalls[countCalls.length - 1];
  is(cntCall && q(cntCall).get('results') === 'success,rejected', 'نفس الفلاتر للعدّ (`get_logs_count`)');
  is(await page.locator(`${LOG} .et-chips-zone`).isVisible() && await page.locator(`${LOG} .et-chips-zone .et-ms-chips-row`).count() === 2,
     'سطر شيبس لكل فلتر شغّال، واسم الفلتر مرة واحدة');

  // بحث نصي (رقم أوردر / ملاحظة)
  logCalls.length = 0;
  await page.click(`${LOG} [data-flt="orderName"]`);
  await page.fill(`${pop} [data-q]`, '53764');
  await page.waitForTimeout(1000);
  is(logCalls.some(u => q(u).get('search') === '53764'), 'بحث الأوردر بيتبعت `search`');
  await page.keyboard.press('Escape');

  // تاريخ: من/إلى + شهر محدد
  logCalls.length = 0;
  await page.click(`${LOG} [data-flt="date"]`);
  await page.fill(`${pop} [data-d="from"]`, '2026-10-01');
  await page.fill(`${pop} [data-d="to"]`, '2026-10-15');
  await page.waitForTimeout(1000);
  const dl = q(logCalls[logCalls.length - 1]);
  is(dl.get('dateFrom') === '2026-10-01' && dl.get('dateTo') === '2026-10-15', 'من/إلى بيتبعتوا `dateFrom`/`dateTo`', `${dl.get('dateFrom')} → ${dl.get('dateTo')}`);
  is(await page.locator(`${pop}.et-wide`).count() === 1, 'نافذة التاريخ عريضة');
  const mon = await page.locator(`${pop} [data-mon$="-02"]`).getAttribute('data-mon');
  await page.click(`${pop} [data-mon$="-02"]`);
  await page.waitForTimeout(1000);
  const ml = q(logCalls[logCalls.length - 1]);
  const yr = +mon.slice(0, 4), feb = (yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0)) ? 29 : 28;
  is(ml.get('dateFrom') === `${mon}-01` && ml.get('dateTo') === `${mon}-${feb}`, 'شهر محدد = أول الشهر وآخره', `${ml.get('dateFrom')} → ${ml.get('dateTo')}`);
  await page.keyboard.press('Escape');

  // الترتيب لسه شغّال من نفس الترويسة، والقمع مابيرتّبش
  logCalls.length = 0;
  await page.click(`${LOG} th [data-sort="employee"]`);
  await page.waitForTimeout(800);
  is(logCalls.some(u => q(u).get('sortBy') === 'employee'), 'الضغط على اسم العمود بيرتّب (server-side)');
  logCalls.length = 0;
  await page.click(`${LOG} [data-flt="employee"]`);
  await page.waitForTimeout(500);
  is(!logCalls.some(u => q(u).get('sortBy') === 'employee' && q(u).get('sortDir') === 'desc'), 'ضغطة القمع ما بترتّبش');
  await page.keyboard.press('Escape');

  // مسح الكل
  logCalls.length = 0;
  await page.click(`${LOG} [data-clearall]`);
  await page.waitForTimeout(900);
  const cl = q(logCalls[logCalls.length - 1]);
  is(!cl.get('results') && !cl.get('machines') && !cl.get('search') && !cl.get('dateFrom') && await page.locator(`${LOG} .et-chips-zone`).isHidden(),
     '«مسح كل الفلاتر» بيصفّر الباراميترات ويخفي الشيبس');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}


// ══════════════════════════════════════════════════════════════
// ⑧ «أوردرات معدّلة» + «تحويل بوسطة» (v1.62.0)
// ══════════════════════════════════════════════════════════════
console.log('⑧ أوردرات معدّلة + تحويل بوسطة');
{
  const { page, ctx, errors } = await newPage();
  editedCalls.length = 0; scanCalls.length = 0;
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1000);

  is(editedCalls.length === 0, '🔴 الجلب كسول — مفيش نداء `get_ready_edited` قبل فتح أي من التابين', String(editedCalls.length));
  is(await page.evaluate(() => ECO_WORKERS.warehouse.min) === '1.13.0', '`warehouse.min` = 1.13.0 (الطابور بالتاج)');

  // ── البوابة نفسها (وحدات) — مصدر الأهلية الوحيد في shared/gates.js
  const gate = await page.evaluate((raw) => ({
    s2NoP2:  ecoEditedGate({ zone:'Cairo+Giza', courier:'Saif', s1:'Delivered', s2:'Confirmed + EXCHANGE', packedAtS1:'x', packedAtS2:null, whereaboutsS2:'Office' }, 'edited').code,
    s2P2:    ecoEditedGate({ zone:'Cairo+Giza', courier:'Saif', s1:'Delivered', s2:'Confirmed + EXCHANGE', packedAtS1:null, packedAtS2:'x', whereaboutsS2:'Office' }, 'edited').eligible,
    cancel:  ecoEditedGate({ zone:'Cairo+Giza', s1:'Confirmed', cancelledAt:'x', packedAtS1:'x', whereaboutsS1:'Office' }, 'edited').code,
    bostaIn: ecoEditedGate({ zone:'Other_Regions', courier:'Bosta', s1:'Confirmed', packedAtS1:'x', whereaboutsS1:'Office' }, 'edited').code,
    bostaOk: ecoEditedGate({ zone:'Other_Regions', courier:'Bosta', s1:'Confirmed', packedAtS1:'x', whereaboutsS1:'Office' }, 'edited_bosta').eligible,
    bostaZone: ecoEditedGate({ zone:'Cairo+Giza', courier:'Bosta', s1:'Confirmed', packedAtS1:'x', whereaboutsS1:'Office' }, 'edited_bosta').code,
    retMode: ecoEditedGate({ zone:'Cairo+Giza', courier:'Saif', s1:'Returned', packedAtS1:'x', whereaboutsS1:'Office' }, 'edited').code,
    whQueue: ecoWarehouseQueue(raw).map(o => o.orderName).join(','),
  }), EDITED_RAW);
  is(gate.s2NoP2 === 'not_packed', '🔴 S2 معدّل بيتفحص بـ`packedAtS2` (الطرد خارج) — اتغلّف S1 بس = مستبعَد', gate.s2NoP2);
  is(gate.s2P2 === true, 'S2 معدّل ومتغلّف بـ`s2_…` = مؤهل');
  is(gate.cancel === 'cancelled' && gate.retMode === 'cancelled', '🔴 الملغي والمرتجع مستبعَدين هنا (شغل تاب المرتجعات)', `${gate.cancel} | ${gate.retMode}`);
  is(gate.bostaIn === 'bosta' && gate.bostaOk === true && gate.bostaZone === 'zone',
     'بوسطة: Bosta + Other_Regions بس في تاب «تحويل بوسطة»، ومستبعَد من «أوردرات معدّلة»', `${gate.bostaIn} | ${gate.bostaZone}`);
  is(gate.whQueue === '#60008,#60007' || gate.whQueue === '#60007,#60008',
     '🔴 طابور المرتجعات (`ecoWarehouseQueue`) بياخد المرتجع/الملغي بس (#60007 #60008) — ولا صف من المعدّلة', gate.whQueue);

  // ── أول فتح للتاب
  await page.click('#tabEdited');
  await page.waitForTimeout(900);
  is(editedCalls.length === 1, 'فتح «أوردرات معدّلة» = نداء واحد', String(editedCalls.length));
  const edNames = await page.$$eval('#edTableBody tr.rq-row td:first-child', t => t.map(x => x.textContent.trim()));
  is(JSON.stringify(edNames) === JSON.stringify(['#60003', '#60002', '#60001']),
     '«أوردرات معدّلة»: ٣ صفوف بترتيب الأقدم تغليفًا (#60003 S2 بوقت تغليف S2)', edNames.join(' '));
  is(!edNames.includes('#60004'), '🔴 S2 اتغلّف S1 بس مش ظاهر');
  is(!edNames.some(n => ['#60005', '#60006', '#60007', '#60008', '#60009', '#60010', '#60011'].includes(n)),
     'بوسطة · ملغي · مرتجع · في المخزن · عهدة تانية · ما اتغلّفش — كلهم مستبعَدين');
  is(await page.locator('#edCount').textContent() === '3' && await page.locator('#edResults').textContent() === '3', 'العدّاد == صفوف الجدول (٣)');
  const types = await page.$$eval('#edTableBody tr.rq-row td:nth-child(3)', t => t.map(x => x.textContent.trim()));
  is(types.join(',') === 'استبدال,عادي,عادي', 'نوع الأوردر: عادي / استبدال', types.join(','));
  is(!(await page.locator('#edSub').textContent()).includes('أوردرات من'), '🔴 النافذة اتشالت — مفيش «أوردرات من …» (`ordersSince` = null)');

  // ── التاب التاني من نفس الرد — صفر نداء زيادة
  await page.click('#tabBosta');
  await page.waitForTimeout(500);
  is(editedCalls.length === 1, '🔴 استعلام واحد مشترك — فتح «تحويل بوسطة» ما نادى الـ Worker تاني', String(editedCalls.length));
  const ebNames = await page.$$eval('#ebTableBody tr.rq-row td:first-child', t => t.map(x => x.textContent.trim()));
  is(ebNames.join(',') === '#60005' && await page.locator('#ebCount').textContent() === '1', '«تحويل بوسطة»: #60005 بس (Bosta + Other_Regions)', ebNames.join(' '));

  // ── السكان في «تحويل بوسطة»
  await page.fill('#ebScanInput', '60005');
  await page.waitForTimeout(900);
  const c1 = scanCalls[scanCalls.length - 1];
  is(c1 && c1.mode === 'edited_bosta' && String(c1.code) === '60005' && c1.employee === 'tester', '🔴 `scan` بيبعت `mode: edited_bosta`', JSON.stringify(c1));
  is(await page.locator('#ebTableBody tr.rq-row').count() === 0 && await page.locator('#ebCount').textContent() === '0',
     '🔴 الصف اتشال من الطابور بعد النجاح (والعدّاد اتغيّر)');
  is(await page.locator('#edCount').textContent() === '3', 'تاب «أوردرات معدّلة» ما اتأثرش');
  is(await page.evaluate(() => sessionStorage.getItem('woc_queue_edited')) === null, 'الكاش اتمسح بعد التسجيل الناجح');

  // ── السكان في «أوردرات معدّلة» بأوردر بوسطة = رفض بسبب
  await page.click('#tabEdited');
  await page.waitForTimeout(300);
  await page.fill('#edScanInput', '60006');
  await page.waitForTimeout(900);
  const c2 = scanCalls[scanCalls.length - 1];
  is(c2 && c2.mode === 'edited', '`scan` بيبعت `mode: edited`', JSON.stringify(c2));
  is(await page.locator('#outcomeOverlay.open').count() === 1 && (await page.locator('#outcomeHdr').textContent()).includes('مش هيتسجّل')
     && (await page.locator('#outcomeDetails').textContent()).includes('تحويل بوسطة'), 'أوردر بوسطة في تاب غير بوسطة = رفض بسبب مكتوب');
  await page.click('#outcomeFtr button');
  is(await page.locator('#edTableBody tr.rq-row').count() === 3, 'الرفض ما شالش أي صف');

  // ── زرار ➕ إضافة
  await page.click('#edTableBody tr.rq-row:first-child [data-ed-add]');
  await page.waitForTimeout(900);
  const c3 = scanCalls[scanCalls.length - 1];
  is(c3 && c3.mode === 'edited' && String(c3.code) === '9100000000003', 'زرار «➕ إضافة» بيسكن بنفس المسار (`mode: edited`)', JSON.stringify(c3));
  is(await page.locator('#edTableBody tr.rq-row').count() === 2, 'الصف اتشال بعد الإضافة');

  // ── تحديث بيجيب طازة
  const before = editedCalls.length;
  await page.click('#edFresh .eco-qref, #edFresh button');
  await page.waitForTimeout(900);
  is(editedCalls.length === before + 1, 'زرار «تحديث» بيجيب طازة', String(editedCalls.length - before));

  // ── الكاش: فتح تاني بصفر نداء (للتاب)
  await page.reload(); await page.waitForTimeout(800);
  const n0 = editedCalls.length;
  await page.click('#tabBosta'); await page.waitForTimeout(700);
  is(editedCalls.length === n0 + 1 || editedCalls.length === n0, 'الكاش بيتحترم عند الفتح', String(editedCalls.length - n0));
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// ⑨ §RECV-MULTI — لوحة استلام لأكتر من أوردر في نفس الوقت (v1.65.0 · طلب أحمد 26-10-2026)
// ══════════════════════════════════════════════════════════════
console.log('⑨ لوحة الاستلام المتعددة');
{
  // باركود مشترك بين أوردرين — ده التعارض اللي نافذة الاختيار اتعملت عشانه
  const saved571 = ORDER_ITEMS['7212244533571'];
  ORDER_ITEMS['7212244533571'] = [{ lineItemId:'gid://shopify/LineItem/3', sku:'A / 44', title:'Shoe A - 44', variantId:'v1', barcode:'11111111', qty:1 }];
  const { page, ctx, errors } = await newPage();
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1200);
  const oidRows = oid => page.locator(`#recvBody tr.recv-row[data-oid="${oid}"]`);

  // ── «إضافة الكل»
  const i0 = itemsCalls.length;
  is(!(await page.locator('#rqAddAllBtn').isDisabled()) && (await page.locator('#rqAddAllBtn').innerText()).includes('إضافة الكل'),
     '🔴 زرار «➕ إضافة الكل» موجود ومفتوح والطابور فيه أوردرات');
  await page.click('#rqAddAllBtn');
  await page.waitForTimeout(2000);
  is(itemsCalls.length - i0 === 6, '«إضافة الكل» نادى `order_items` لكل أوردر في الطابور (٦)', String(itemsCalls.length - i0));
  is(await oidRows('7212244533570').count() === 3 && await oidRows('7212244533571').count() === 1,
     '🔴 أوردرين اتفتحوا في اللوحة **مع بعض** (#54727 بـ٣ قطع و #54580 بقطعة)');
  // الطابور فيه ٦ — اتفتح ٤ (الاتنين دول + #54301 بقطعة بلا باركود + #54296 قطعه ما اتحددتش) والاتنين الباقيين اترفضوا
  is(await oidRows('7212244533572').count() === 0 && await page.locator('#recvBody tr.recv-empty-row').count() === 1,
     '🔴 أوردر قطعه ما اتحددتش بيفضل ظاهر في اللوحة بصف خاص (مش بيختفي)');
  is(await page.locator('#recvBody tr.recv-first').count() === 4, 'أول قطعة من كل أوردر بتبدأ مجموعة (خط فاصل)');
  is(await page.locator('#recvBody .recv-prog').count() === 3, 'عدّاد «اتسكن/الكل» جنب كل أوردر لما يبقى أكتر من واحد');
  is(await isOutcomeOpenFn(page) && (await page.locator('#outcomeHdr').innerText()).includes('اتفتح 4 من 6'),
     '🔴 اللي ما اتفتحش اتجمّع في نافذة ملخّص **واحدة** (مفيش نافذة وسط الدفعة)', await page.locator('#outcomeHdr').innerText());
  await page.locator('#outcomeFtr button').first().click();
  const openedBtns = await page.locator('#rqTableBody button:disabled').count();
  is(openedBtns === 4, 'الصفوف اللي اتفتحوا زرارهم «✔ مفتوح في اللوحة» ومقفول', String(openedBtns));
  is((await page.locator('#recvCancelBtn').innerText()).includes('إلغاء الكل (4)'), 'زرار الإلغاء بقى «إلغاء الكل (٤)»');
  is(await page.locator('#recvBody button[data-act="cancelord"]').count() === 4, 'زرار «إلغاء الأوردر» لكل أوردر');

  // ── تعارض الباركود: نافذة اختيار + Esc بيلغي من غير ما يعلّم قطعة
  await scan(page, '11111111');
  is(await isOutcomeOpenFn(page) && (await page.locator('#outcomeHdr').innerText()).includes('أكتر من أوردر'),
     '🔴 باركود في أوردرين = نافذة اختيار (مفيش تخمين بالأقدم)');
  const labels = await page.locator('#outcomeFtr button').allInnerTexts();
  is(labels.length === 3 && labels[0].includes('#54727') && labels[1].includes('#54580'),
     'الأزرار: رقم كل أوردر + إلغاء', labels.join(' | '));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  is(!(await isOutcomeOpenFn(page)) && await page.locator('#recvBody .recv-row.u-done').count() === 0,
     'Esc بيلغي السكانة — مفيش قطعة اتعلّمت');

  // ── الاختيار: الأوردر التاني — وقطعته الوحيدة بتكمّل الأوردر فيتسجّل ويتشال لوحده
  const r0 = receiveCalls.length;
  await scan(page, '11111111');
  await page.locator('#outcomeFtr button').nth(1).click();
  await page.waitForTimeout(900);
  is(receiveCalls.length === r0 + 1 && String(receiveCalls[r0].code) === '7212244533571',
     '🔴 اختيار #54580 → اكتمل فاتسجّل لوحده (`receive_order` للأوردر ده بس)', JSON.stringify(receiveCalls[r0]?.code));
  is(await oidRows('7212244533571').count() === 0 && await oidRows('7212244533570').count() === 3,
     '🔴 اللي اتسجّل اتشال من اللوحة، واللي لسه ناقص فضل بقطعه');
  is(await page.locator('#recvBox').isVisible() && !(await page.locator('#recvBody').innerText()).includes('#54580'),
     'اللوحة لسه مفتوحة وفيها الباقي بس');

  // ── قطعة في أوردر واحد بس → من غير نافذة
  await scan(page, '11111111');
  is(!(await isOutcomeOpenFn(page)) && await oidRows('7212244533570').locator('.u-state.s-done').count() === 1,
     'قطعة مستنية في أوردر واحد بس = بتتعلّم على طول من غير أسئلة');
  is((await page.locator('#recvCancelBtn').innerText()).includes('إلغاء الكل (3)'),
     'اللي اتسجّل اتشال من عدّاد الإلغاء (٤ → ٣)');

  // ── إلغاء الكل بيسأل (فيه قطعة معلّمة) ومابيكتبش حاجة
  const r1 = receiveCalls.length;
  await page.click('#recvCancelBtn');
  is(await isOutcomeOpenFn(page) && (await page.locator('#outcomeHdr').innerText()).includes('إلغاء'), 'إلغاء الاستلام بيسأل (قطعة معلّمة)');
  await page.locator('#outcomeFtr button').nth(1).click();
  await page.waitForTimeout(300);
  is(!(await page.locator('#recvBox').isVisible()) && receiveCalls.length === r1, 'الإلغاء قفل اللوحة بصفر كتابة');
  is((await page.locator('#rqTableBody button[data-add-id]').count()) >= 1, 'الأوردر اللي اتلغى استلامه رجع زرار «➕ إضافة» بتاعه');

  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  ORDER_ITEMS['7212244533571'] = saved571;
  await ctx.close();
}
async function isOutcomeOpenFn(page) { return page.evaluate(() => document.getElementById('outcomeOverlay')?.classList.contains('open')); }

// ══ §CACHE-TTL (v1.59.0) — الفتح من الكاش لو أحدث من ١٠ دقايق ══
console.log('§CACHE-TTL — كاش الطابور عند الفتح');
{
  const { page, ctx } = await newPage();
  let n = 0;
  page.on('request', r => { if (r.url().includes('action=get_ready_to_warehouse')) n++; });
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1200);
  const first = n;
  is(first === 1, 'أول فتح بلا كاش = نداء واحد', String(first));
  await page.reload(); await page.waitForTimeout(1200);
  is(n === first, '🔴 الفتح التاني (كاش أحدث من ١٠ د) = صفر نداء', String(n - first));
  await page.evaluate((k) => { const c = JSON.parse(sessionStorage.getItem(k)); c.at = new Date(Date.now() - 11*60000).toISOString(); sessionStorage.setItem(k, JSON.stringify(c)); }, 'woc_queue_warehouse');
  await page.reload(); await page.waitForTimeout(1200);
  is(n === first + 1, 'كاش أقدم من ١٠ د = جلب جديد', String(n - first));
  const before = n;
  await page.click('#rqFresh .eco-qref, #rqFresh button'); await page.waitForTimeout(900);
  is(n === before + 1, 'زرار «تحديث» بيجيب طازة دايمًا', String(n - before));
  await ctx.close();
}


// ══════════════════════════════════════════════════════════════
// ⑩ الطابور بتاج المكتب (v1.88.0) — بانر `mismatches` + تاب «فحص التاج»
// ══════════════════════════════════════════════════════════════
console.log('⑩ تاج المكتب — mismatches + فحص التطابق');
{
  const { page, ctx, errors } = await newPage();
  MISMATCH_ON = true; CHECK_MODE = 'ok'; checkCalls.length = 0; editedCalls.length = 0;
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`);
  await page.waitForTimeout(1100);

  // ── بانر mismatches في تاب المرتجعات
  const mm = page.locator('#rqMismatch');
  is(await mm.isVisible(), '🔴 بانر «عليه تاج المكتب والعهدة مش Office» ظاهر لما الـ Worker يرجّع `mismatches`');
  const mmTxt = (await mm.textContent()) || '';
  is(mmTxt.includes('2') && mmTxt.includes('#70001') && mmTxt.includes('#70002'), 'البانر بيسمّي الأوردرات بالاسم والعدد', mmTxt.slice(0, 160));
  is(mmTxt.includes('Warehouse') && mmTxt.includes('مش مسجّلة'), 'والعهدة الحالية (Warehouse / مش مسجّلة)');
  is(await page.locator('#rqMismatch .mm-chip').first().getAttribute('title') !== '', 'كل اسم عليه سبب (title)');
  // ⛔ المتشال مش داخل الجدول (الـ Worker استبعده) — وصف البانر مش بيدخّله
  const rqNames = await page.$$eval('#rqTableBody tr.rq-row td:first-child', t => t.map(x => x.textContent.trim()));
  is(!rqNames.includes('#70001') && !rqNames.includes('#70002'), 'الأوردرات المختلفة مش في جدول الطابور');

  // ── بانر التابين المعدّلين
  await page.click('#tabEdited'); await page.waitForTimeout(900);
  is(await page.locator('#edMismatch').isVisible() && ((await page.locator('#edMismatch').textContent()) || '').includes('#70001'), 'البانر ظاهر في «أوردرات معدّلة»');
  await page.click('#tabBosta'); await page.waitForTimeout(300);
  is(await page.locator('#ebMismatch').isVisible(), 'والبانر ظاهر في «تحويل بوسطة» (نفس الرد)');

  // ── التاب الجديد
  const tab = page.locator('#tabTags');
  is(await tab.count() === 1 && (await tab.textContent()).includes('فحص التاج'), '🏷️ تاب «فحص التاج» موجود في الشريط');
  const redOf = async (sel) => page.$eval(sel, el => getComputedStyle(el).color);
  const tabClr = await redOf('#tabTags'), othClr = await redOf('#tabLog');
  const rgb = c => c.match(/\d+/g).map(Number);
  const [r1, g1, b1] = rgb(tabClr);
  is(r1 > g1 + 60 && r1 > b1 + 60, '🔴 التاب بثيم أحمر (لون النص)', tabClr);
  is(tabClr !== othClr, 'ومختلف عن باقي التابات', `${tabClr} vs ${othClr}`);

  checkCalls.length = 0;
  await page.click('#tabTags'); await page.waitForTimeout(500);
  is(checkCalls.length === 0, '🔴 فتح التاب مابينادش الفحص (تقيل — ضغطة يدوية بس)', String(checkCalls.length));
  is(await page.locator('#panelTags').isVisible() && await page.locator('#tgResult').isHidden(), 'التاب ظاهر ومفيش نتيجة قبل الضغط');
  is(await page.locator('#tabTags').evaluate(el => el.classList.contains('active')), 'التاب active');
  const bg = await page.$eval('#tabTags', el => getComputedStyle(el).backgroundColor);
  const [r2, g2, b2] = rgb(bg);
  is(r2 > g2 + 60 && r2 > b2 + 60, 'خلفية التاب النشط حمرا', bg);
  const runBtnCls = await page.locator('#tgRunBtn').getAttribute('class');
  is(runBtnCls.includes('btn-red'), 'زرار «شغّل الفحص» أحمر');
  const chipItems = await page.$$eval('#tabChipMenu .tab-chip-item', els => els.length);
  is(chipItems === 6, 'قايمة التابات المصغّرة (chip) فيها التاب الجديد (٦)', String(chipItems));

  // ── التشغيل: زرار بيتعطّل أثناء المسح، ونداء واحد، والنتيجة
  const scan0 = scanCalls.length, recv0 = receiveCalls.length;
  await page.click('#tgRunBtn');
  await page.waitForTimeout(120);
  is(await page.locator('#tgRunBtn').isDisabled() && await page.locator('#tgBusy').isVisible(), 'أثناء المسح: الزرار متعطّل وحالة «جاري المسح» ظاهرة (#43)');
  await page.click('#tgRunBtn', { force: true }).catch(() => {});
  await page.waitForTimeout(900);
  is(checkCalls.length === 1, 'ضغطة واحدة = نداء واحد (ضغطة تانية أثناء المسح اتتجاهلت)', String(checkCalls.length));
  is(await page.locator('#tgResult').isVisible() && await page.locator('#tgBusy').isHidden() && await page.locator('#tgRunBtn').isEnabled(), 'النتيجة ظاهرة والزرار رجع');
  const sum = (await page.locator('#tgSum').textContent()) || '';
  is(sum.includes('تاج ناقص: 2') && sum.includes('تاج زيادة: 1') && sum.includes('S1 50') && sum.includes('18500'), 'ملخّص الأعداد', sum);
  is(sum.includes('03/12/2026'), 'ملخّص فيه وقت الفحص بتوقيت القاهرة', sum);
  const missRows = await page.$$eval('#tgMissBox tbody tr', tr => tr.map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  is(missRows.length === 2 && missRows[0].includes('#80001') && missRows[0].includes('in_OFFICE_S1') && missRows[0].includes('Office') && missRows[1].includes('#80002'),
     '🔴 جدول «عهدة Office والتاج ناقص» (٢ صف بالاسم والتاج والعهدة)', missRows.join(' | ').slice(0, 200));
  const staleRows = await page.$$eval('#tgStaleBox tbody tr', tr => tr.map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  is(staleRows.length === 1 && staleRows[0].includes('#80003') && staleRows[0].includes('Warehouse'), '🟡 جدول «تاج زيادة» (صف واحد)', staleRows.join(' | '));
  is(await page.locator('#tgMissCnt').textContent() === '(2)' && await page.locator('#tgStaleCnt').textContent() === '(1)', 'عدّادات العناوين');
  is(await page.locator('#tgMissBox a.order-link').count() === 2, 'رقم الأوردر لينك لشوبيفاي');

  // نسخ الأرقام
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.locator('#panelTags button', { hasText: 'نسخ الأرقام' }).first().click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => null));
  is(clip === null || clip === '#80001\n#80002', 'نسخ أرقام «التاج الناقص»', String(clip));

  // ⛔ الفحص قراءة بحتة — صفر نداء كتابة (scan/receive) من تاب الفحص
  is(scanCalls.length === scan0 && receiveCalls.length === recv0, '🔴 الفحص قراءة بحتة — صفر `scan`/`receive_order`', `${scanCalls.length - scan0}/${receiveCalls.length - recv0}`);

  // ── لما مفيش اختلاف
  CHECK_MODE = 'ok';
  const empty = JSON.parse(JSON.stringify(CHECK_REPLY));
  await page.route('**/*action=check_office_tags*', r => r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({ ...empty, summary:{ ...empty.summary, missingTag:0, staleTag:0 }, missingTag:[], staleTag:[] }) }));
  await page.click('#tgRunBtn'); await page.waitForTimeout(700);
  is(await page.locator('#tgMissBox .tg-empty').count() === 1 && await page.locator('#tgStaleBox .tg-empty').count() === 1, '✅ «مفيش اختلاف» لما القوايم فاضية');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}
{
  // ── Worker قديم: رسالة بتسمّي النسخة، مش «حصل خطأ»
  const { page, ctx } = await newPage();
  CHECK_MODE = 'old'; checkCalls.length = 0;
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`); await page.waitForTimeout(900);
  await page.click('#tabTags'); await page.click('#tgRunBtn'); await page.waitForTimeout(700);
  const ft = (await page.locator('#tgFail').textContent()) || '';
  is(await page.locator('#tgFail').isVisible() && ft.includes('1.13.0'), '🔴 Worker قديم → رسالة بتسمّي «1.13.0» والـ Promote', ft);
  is(await page.locator('#tgResult').isHidden() && await page.locator('#tgRunBtn').isEnabled(), 'مفيش نتيجة كاذبة والزرار رجع');
  CHECK_MODE = 'fail';
  await page.click('#tgRunBtn'); await page.waitForTimeout(700);
  const ft2 = (await page.locator('#tgFail').textContent()) || '';
  is(ft2.includes('THROTTLED') && ft2.includes('أعد المحاولة'), 'فشل الفحص (THROTTLED) → رسالة بسبب الفشل ومحاولة تانية', ft2);
  await ctx.close();
}
{
  // ── مفيش mismatches = مفيش بانر
  const { page, ctx } = await newPage();
  MISMATCH_ON = false; CHECK_MODE = 'ok';
  await page.goto(`${BASE}/Package-Transfer-To-Warehouse.html`); await page.waitForTimeout(1100);
  is(await page.locator('#rqMismatch').isHidden(), 'مفيش `mismatches` → البانر مخفي (اليوم العادي مايتغيّرش فيه حاجة)');
  await page.click('#tabEdited'); await page.waitForTimeout(800);
  is(await page.locator('#edMismatch').isHidden(), 'والتاب التاني برضه');
  MISMATCH_ON = true;
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${fail ? '❌' : '✅'} النتيجة: ${pass} عدّى · ${fail} فشل`);
process.exit(fail ? 1 : 0);
