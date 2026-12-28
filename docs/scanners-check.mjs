// ══════════════════════════════════════════════════════════════
// docs/scanners-check.mjs — فحص متصفح فعلي لـ `Bosta-Orders-Shipped-Scanner.html` و`Bosta-Orders-Returned-Scanner.html`
//
// 🔴 **ليه ملف رابع وما اتضافش لملف قايم؟** نفس قرار `browser-check.mjs`
//    و`sku-barcode-check.mjs` و`pack-check.mjs`: كل ملف بيشغّل Worker وهمي
//    بشكل رد مختلف تمامًا. Worker وهمي واحد بيرد على أربع أدوات معناه إن أول
//    تعديل في رد واحدة بيكسر اختبار التلاتة التانيين.
//
// 🔴 **الصفحتان في ملف واحد هنا عن قصد** — دول نفس الأداة بمسارين
//    (`lookup` → `update`)، نفس عقد الرد بالحرف، ونفس شكل جدول النتايج.
//    فصلهم كان هيكرّر الـ Worker الوهمي كله مرتين.
//
// 🔴 **الملف ده اتكتب عشان دمج v1.22.0**: الأداتين كانوا أدوات مستقلة
//    بشاشة دخول وهيدر وإعدادات وتوست خاصين بيهم، وكله اتشال لصالح
//    `shared/shell.js`. عيلة الفشل المتوقعة هنا **صامتة**: دالة اتشالت
//    وحد لسه بيناديها، أو عنصر (`#loginOverlay`) اتشال وشرط لسه بيقرا منه —
//    الصفحة بتفتح والكونسول نضيف والزرار مايعملش حاجة.
//
// التشغيل:  npm i playwright postcss --no-save && node docs/scanners-check.mjs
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

// ⚠️ Playwright بينزّل نسخته لوحده؛ `PW_CHROMIUM` بيسمح بتمرير مسار كروميوم
//    مثبّت مسبقًا لو التنزيل مش متاح (نفس بند `browser-check.mjs`).
const launchOpts = { args: ['--no-sandbox'] };
if (process.env.PW_CHROMIUM) launchOpts.executablePath = process.env.PW_CHROMIUM;
const browser = await chromium.launch(launchOpts);

// ══════════════════════════════════════════════════════════════
// الـ Worker الوهمي — الشكل بالحرف زي `index.js` بتاع كل أداة
// ══════════════════════════════════════════════════════════════
//
// ⚠️ **حالة `already` لازم تفضل في الردود دي**: هي ٦ من ٧ صفوف الرفض
//    المسجّلة حيًا، وهي بالظبط اللي `min = 3.4.0` اتحطّ عشانها. لو اتشالت
//    من الـ Worker الوهمي، بند البادج المحايد بيعدّي **وهو مش بيتنفّذ**
//    (نفس درس `includes()` في فحص الباركود).
const SHIPPED_ROWS = [
  { trackingNumber:'11111111', found:true,  valid:true,  orderName:'#53101', orderId:'9001',
    bostaType:'Send', bostaState:'Delivered to consignee', s1:'Ready',   s2:null, target:'S1' },
  { trackingNumber:'22222222', found:true,  valid:false, alreadyDone:true,  orderName:'#53102', orderId:'9002',
    bostaType:'Send', bostaState:'Delivered to consignee', s1:'Shipped', s2:null,
    rejectReason:'الأوردر ده اتشحن خلاص' },
  { trackingNumber:'33333333', found:true,  valid:false, orderName:'#53103', orderId:'9003',
    bostaType:'Send', bostaState:'Created', s1:'New Order', s2:null,
    rejectReason:'S1 ليس Ready (الحالي: New Order)' },
  { trackingNumber:'44444444', found:false, valid:false, error:'الشحنة غير موجودة على بوسطة' },
];

const RETURNED_ROWS = [
  // ⚠️ `machine:'S1'` **مش تفصيلة** — هو اللي بيخلّي الصف يقع في مسار RTO،
  //    ومسار RTO هو اللي بيطلّع سطر «هيتلغي نهائيًا» في نافذة التأكيد.
  //    من غيره الصف بيتقري «استرجاع مخزون» والبند بيعدّي على أخف مسار.
  { trackingNumber:'11111111', found:true,  valid:true,  orderName:'#53201', orderId:'9101', machine:'S1',
    bostaType:'Customer Return Pickup', bostaState:'Returned to business', s1:'Shipped', s2:null,
    returnStatus:null, path:'rto', target:'S1' },
  { trackingNumber:'22222222', found:true,  valid:false, alreadyDone:true, orderName:'#53202', orderId:'9102',
    bostaType:'Customer Return Pickup', bostaState:'Returned to business', s1:'Returned', s2:null,
    rejectReason:'المرتجع ده اتقفل خلاص' },
];

// شكل `checks` بيفرق بين الأداتين — ودي **نقطة الفحص** مش تفصيلة:
//   الشحن  → **مصفوفة** `[{ name, ok, detail, hint }]`
//   المرتجعات → **كائن** بندوده كائنات جوّاها `ok` (الشكل التالت)
// ⚠️ **نسخة الـ Worker الوهمي لكل أداة لوحدها** — `shipped.min` بقى
//    `3.5.0` في v1.23.0 (طابور `get_ready_to_ship`) و`returned.min` بقى
//    `3.6.0` في v1.62.0 (طابور `get_ready_to_return`). رقم واحد للاتنين كان بيولّع «Worker نسخة قديمة» على واحدة
//    منهم وبيخلّي البند يفشل لسبب مالوش علاقة بالكود.
const DIAG_SHIPPED = { ok:false, version:'3.5.0', checks:[
  { name:'متغير WORKER_SECRET', ok:true,  detail:'موجود بطول 40' },
  { name:'صلاحيات تطبيق شوبيفاي', ok:false, detail:'ناقص: read_all_orders', hint:'ضِفها في إعدادات الـ Custom App' },
]};
const DIAG_RETURNED = { ok:false, version:'3.7.1', checks:{
  env:         { ok:true,  missing:[], dbBinding:true },
  d1:          { ok:true,  activeEmployees:8 },
  shopifyAuth: { ok:false, error:'فشل الحصول على توكن', hint:'راجع CLIENT_ID و CLIENT_SECRET ثم Promote' },
}};

// ── صفوف طابور «جاهز للتسليم لبوسطة» (v1.23.0) ──────────────────────
// 🔴 **الفلترة كلها في الـ Worker** — الوهمي بيرجّع المؤهّل بس، زي الحقيقي
//    بالظبط. البند اللي بيتقفل هنا: الصفحة **بتعرض اللي راجع بالحرف**
//    ومابتفلترش ولا صف. لو حد ضاف فلتر محلي بعدين، العدد هيخالف الراجع.
// ⚠️ وصف S2 جوّه نفس القايمة **بلا أي علامة مميزة** (قرار أحمد) — البند
//    تحت بيقفل إن مفيش بادج بيفرّقه عن صفوف S1.
const READY_ROWS = [
  { orderId:'7211047715138', orderName:'#54567', machine:'S1',
    createdAt:'2026-09-13T11:21:54Z', customer:'مرمر جبر', itemsQty:1, total:'2900.0',
    s1:'Ready', s2:null, zone:'Other_Regions', courier:'Bosta',
    printedAt:'2026-09-13T12:44:46Z', packedAt:'2026-09-13T12:50:31Z',
    packedBy:'Mohammed Tarek', tracking:'5562471394', trackingLegacy:true },
  { orderId:'7210951967042', orderName:'#54555', machine:'S1',
    createdAt:'2026-09-13T09:22:10Z', customer:'احمد صقر', itemsQty:1, total:'2300.0',
    s1:'Ready', s2:null, zone:'Cairo+Giza', courier:'Bosta',
    printedAt:'2026-09-13T11:17:11Z', packedAt:'2026-09-13T12:17:33Z',
    packedBy:'Mohammed Tarek', tracking:'7461057676', trackingLegacy:true },
  { orderId:'7195000000000', orderName:'#53099', machine:'S2',
    // ⚠️ **اسم العميل هنا محايد عن قصد** — البند تحت بيفحص إن مفيش كلمة
    //    «استبدال» في الجدول، واسم فيه الكلمة كان بيفشّل البند من بيانات
    //    الاختبار نفسها مش من الكود.
    createdAt:'2026-09-01T18:39:10Z', customer:'سيد محمود', itemsQty:1, total:'1350.0',
    s1:'Delivered', s2:'Ready', zone:'Other_Regions', courier:'Bosta',
    printedAt:'2026-09-13T09:56:24Z', packedAt:'2026-09-13T10:20:00Z',
    packedBy:'Mohammed Tarek', tracking:'9911223344', trackingLegacy:false },
];

// ── صفوف طابور «راجع من بوسطة» (v1.62.0 — Worker v3.6.0) ──────────
// 🔴 الفلترة كلها في الـ Worker (courier=Bosta + In-Return + كود 41) — الوهمي بيرجّع
//    المؤهّل بس. البند اللي بيتقفل: الصفحة **بتعرض اللي راجع بالحرف** ومابتفلترش.
const RETURN_QUEUE_ROWS = [
  { orderId:'8100000000001', orderName:'#53539', machine:'S1', createdAt:'2026-10-20T10:00:00Z', customer:'عميل أول',
    tracking:'8216704439', trackingLegacy:false, bostaStatus:'41 · Out For Return', bostaCode:41, bostaStatusAt:'2026-10-22T18:08:00Z', whereabouts:'Client' },
  { orderId:'8100000000002', orderName:'#53540', machine:'S2', createdAt:'2026-10-24T10:00:00Z', customer:'عميل تاني',
    tracking:'2543339828', trackingLegacy:false, bostaStatus:'46 · Returned to business', bostaCode:46, bostaStatusAt:'2026-10-25T15:34:00Z', whereabouts:'Courier' },
];

function makeStub(rows, diag, readyRows = [], returnRows = []) {
  return async (route) => {
    const url    = new URL(route.request().url());
    const action = url.searchParams.get('action');
    let body = { ok:true };
    if (action === 'get_config')      body = { ok:true, version:diag.version };
    else if (action === 'get_ready_to_ship')
      body = { ok:true, orders:readyRows,
               counts:{ total:readyRows.length,
                        s1:readyRows.filter(r => r.machine === 'S1').length,
                        s2:readyRows.filter(r => r.machine === 'S2').length },
               skipped:{ cancelled:0, not_printed:4, not_packed:19, reprinted_after_pack:1 },
               truncated:false, at:new Date().toISOString() };
    else if (action === 'get_ready_to_return')
      body = { ok:true, orders:returnRows, scanned:returnRows.length + 7, truncated:false, serverTime:new Date().toISOString() };
    else if (action === 'diag')       body = diag;
    else if (action === 'get_employees')
      body = { ok:true, employees:[{ username:'tester', display_name:'الموظف التجريبي' }] };
    else if (action === 'lookup') {
      const sent = JSON.parse(route.request().postData() || '{}').trackingNumbers || [];
      body = { ok:true, results: rows.filter(r => sent.includes(r.trackingNumber)) };
    }
    else if (action === 'update')     body = { ok:true, results:[], logged:true };
    else if (action === 'get_logs')       body = { ok:true, entries:[], total:0 };
    else if (action === 'get_logs_count') body = { ok:true, count:0, total:0 };
    else if (action === 'get_logs_export')body = { ok:true, entries:[], cap:2000, total:0, truncated:false };
    await route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify(body) });
  };
}

// ⚠️ الجلسة بتتزرع بـ `addInitScript` — `requireSession()` بترمي وبتحوّل
//    لـ `index.html` من غير جلسة في `sessionStorage`، فالاختبار كان هيقيس
//    **صفحة الدخول** (نفس بند `pack-check.mjs`).
async function newPage(rows, diag, { withSession = true, readyRows = [], returnRows = [] } = {}) {
  const ctx  = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR_/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript((sess) => {
    // 🔴 مسجّل نغمات — `playBeep` مالهاش أي أثر في الـ DOM، فالطريقة الوحيدة
    //    لقياسها هي اعتراض `AudioContext` **قبل** ما الصفحة تتحمّل.
    //    البند اللي اتكتب عشانه: `playBeep('scan')` كانت بتقع في الـ `else`
    //    بتاع الـ shell = **نغمة الفشل النازلة على كل سكانة ناجحة**، وصفر
    //    خطأ في الكونسول.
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
  await page.route('**/*.workers.dev/**', makeStub(rows, diag, readyRows, returnRows));
  return { page, ctx, errors };
}

// ══════════════════════════════════════════════════════════════
// المجموعة ① — الهب: الجلسة والهيدر والنسخة (الصفحتين)
// ══════════════════════════════════════════════════════════════
for (const [file, title, tabLog, panelLog, rows, diag] of [
  ['Bosta-Orders-Shipped-Scanner.html', 'قسم تسليمات بوسطة', '#tabLog',       '#panelLog', SHIPPED_ROWS,  DIAG_SHIPPED],
  ['Bosta-Orders-Returned-Scanner.html', 'قسم مرتجعات بوسطة', '#tabBtnLog',  '#tab-log',  RETURNED_ROWS, DIAG_RETURNED],
]) {
  console.log(`\n══ ${file} ══`);
  console.log('① الجلسة والهيدر الموحّد');
  const { page, ctx, errors } = await newPage(rows, diag);
  await page.goto(`${BASE}/${file}`);
  await page.waitForTimeout(800);

  is(await page.locator('#loginOverlay').count() === 0, '🔴 شاشة الدخول **مش موجودة** في الصفحة — الدخول في الهب');
  is((await page.locator('.app-title-text h1').innerText()).trim() === title, `عنوان الهيدر = «${title}»`);
  is((await page.locator('.app-title-text span').innerText()).includes('مركز عمليات المخزن'), 'العنوان الفرعي بيقول إنها جوّه الهب');
  is(await page.locator('.hbtn-home').count() === 1, '🔴 زرار «🏠 الرئيسية» موجود في المنطقة الوسطى');
  is(await page.locator('#activeUserBtn').getAttribute('aria-label') === 'تسجيل الخروج',
     '🔴 `aria-label="تسجيل الخروج"` على زرار الموظف — الـ ✕ لوحده `aria-hidden`');
  const ver = (await page.locator('#verBtn').innerText()).trim();
  is(ver.startsWith('v1.'), 'زرار النسخة بيقول نسخة **الهب** مش نسخة الأداة القديمة', ver);
  is((await page.locator('#clLatestVerBadge').innerText()).trim() === ver.replace(' 📋',''),
     '🔴 بادج سجل التغييرات == زرار النسخة (مصدر واحد · Standards #24)');
  is(await page.locator('#verStaleBtn').isVisible() === false, 'مفيش تحذير نسخة — الـ Worker الوهمي على الحد الأدنى');
  is(await page.locator('#settingsOverlay').count() === 1, 'نافذة الإعدادات اتحقنت من `ecoSharedModals()`');
  is(await page.locator('#toastContainer').count() === 1, 'حاوية التوست اتحقنت من `ecoSharedModals()`');

  console.log('② الفحص الذاتي 🩺 — بيسمّي الـ Worker وبيعرض الـ hint');
  await page.click('#settingsBtn'); await page.waitForTimeout(150);
  await page.click('#diagBtn');     await page.waitForTimeout(700);
  const dg = await page.locator('#diagResult').innerHTML();
  is(dg.includes(title), '🔴 نتيجة الفحص بتسمّي الـ Worker بالاسم', dg.slice(0,120));
  is(dg.includes('❌'), 'الفحص الفاشل بيتعرض ❌ مش ℹ️ «معلومة»');
  is(dg.includes('diag-hint'), '🔴 سطر «إزاي تصلّحها» (`hint`) بيتعرض تحت الفحص الفاشل');
  is((dg.match(/diag-hint/g) || []).length === 1, 'و**بس** تحت الفاشل — مش تحت الناجح كمان');
  is(!dg.includes('WORKER_SECRET</span> — <span class="diag-detail">test-secret'),
     '⛔ مفيش قيمة سر في نتيجة الفحص');
  await page.click('.settings-modal-ftr .btn-modal-cancel'); await page.waitForTimeout(150);

  console.log('③ عن الأداة — جدول الـ Workers اتملّى فعلاً');
  await page.click('.hbtn:has-text("عن الأداة")'); await page.waitForTimeout(600);
  const aw = await page.locator('#aboutWorkers').innerHTML();
  is(aw.includes('<table'), 'جدول الـ Workers اتبنى', aw.slice(0,80));
  is(aw.includes(title) && aw.includes(diag.version), 'وفيه اسم الـ Worker ونسخته');
  is(!aw.includes('تعذّر الوصول'), 'ومفيش فشل وصول');
  await page.click('#aboutOverlay .modal-close-x'); await page.waitForTimeout(150);

  console.log('④ تاب السجل — فلتر الموظف بيتملّى من `get_employees`');
  await page.click(tabLog); await page.waitForTimeout(600);
  is(await page.locator(panelLog).evaluate(el => el.classList.contains('active')), 'بانل السجل اتفتح');
  // ⚠️ v1.119.0 — السجل بقى على `EcoTable` (وضع server): قيم فلتر الموظف بقت في
  //    `t.items('employee'|'emp')` بدل `msState`/`srvLog` — والبند نفسه زي ما هو.
  const empItems = () => page.evaluate(() => {
    if (typeof EcoTable !== 'undefined') {
      const t = EcoTable.instances.find(x => /-log$/.test(x.id));
      if (t) { for (const k of ['employee', 'emp']) { try { return t.items(k); } catch {} } }
    }
    if (typeof srvLog !== 'undefined') return [{ value:'tester', label: srvLog.label('emp','tester') }].filter(i => i.label !== 'tester');
    return (msState.emp.items || []).map(i => ({ value: i.value, label: i.label }));
  });
  const emps = await empItems();
  is(emps.length > 0,
     '🔴 فلتر الموظف اتملّى — كان **أثر جانبي لشاشة الدخول** اللي اتشالت', JSON.stringify(emps));
  is((emps.find(i => i.value === 'tester') || emps[0] || {}).label === 'الموظف التجريبي',
     'وبالاسم المعروض مش الـ username', JSON.stringify(emps));
  // 🔴 جدول EcoTable لازم يفضل RTL — `table { direction: ltr }` العام في صفحة المرتجعات
  //    كان بيقلب ترتيب الأعمدة وبيعكس سحب عرض العمود (اتمسك بـ checkTables · v1.119.0).
  is(await page.evaluate(() => [...document.querySelectorAll('table.et-data-table')].every(t => getComputedStyle(t).direction === 'rtl')),
     '🔴 جدول السجل (EcoTable) RTL — مش واخد `direction: ltr` من CSS الصفحة');

  console.log('— الكونسول —');
  is(errors.length === 0, 'صفر خطأ JS', errors.join(' | ').slice(0,300));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// المجموعة ② — الحارس: بلا جلسة الصفحة بتحوّل للرئيسية
// ══════════════════════════════════════════════════════════════
console.log('\n══ الحارس ══');
console.log('⑤ `requireSession()` بيحوّل للرئيسية');
for (const file of ['Bosta-Orders-Shipped-Scanner.html', 'Bosta-Orders-Returned-Scanner.html']) {
  const { page, ctx } = await newPage(SHIPPED_ROWS, DIAG_SHIPPED, { withSession:false });
  await page.goto(`${BASE}/${file}`);
  await page.waitForTimeout(700);
  const u = new URL(page.url());
  is(u.pathname.endsWith('/index.html'), `${file}: بلا جلسة → تحويل لـ index.html`, page.url());
  is(u.searchParams.get('next') === file, 'و`?next=` بيحمل وجهة الرجوع', u.search);
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// المجموعة ③ — مسار السكان الحقيقي (`Bosta-Orders-Shipped-Scanner.html`)
// ══════════════════════════════════════════════════════════════
console.log('\n══ مسار السكان — Bosta-Orders-Shipped-Scanner.html ══');
{
  const { page, ctx, errors } = await newPage(SHIPPED_ROWS, DIAG_SHIPPED, { readyRows: READY_ROWS });
  await page.goto(`${BASE}/Bosta-Orders-Shipped-Scanner.html`);
  await page.waitForTimeout(900);

  console.log('⑥ الفوكس بيروح لمربع السكان لوحده');
  is(await page.evaluate(() => document.activeElement?.id) === 'scanInput',
     '🔴 الفوكس على `#scanInput` من أول لحظة — السكانر جاهز من غير ضغطة');

  // ── §READY-QUEUE ────────────────────────────────────────────────────
  // 🔴 عيلة الفشل هنا **صامتة**: الطابور بيتجاب وبيترسم فاضي، أو الصفحة
  //    بتفلتر لوحدها فالعدد يخالف الراجع من الـ Worker — والشاشة بتفتح
  //    والكونسول نضيف في الحالتين.
  console.log('⑥-ب 🔴 طابور «جاهز للتسليم لبوسطة» — عرض بحت');
  const rqCount = (await page.locator('#rqCount').innerText()).trim();
  const rqRows  = await page.locator('#rqTableBody tr').count();
  is(rqCount === String(READY_ROWS.length),
     `العدّاد بيقول ${READY_ROWS.length} — نفس اللي الـ Worker رجّعه`, rqCount);
  is(rqRows === READY_ROWS.length,
     '🔴 صفوف الجدول == اللي رجع بالحرف — الصفحة مابتفلترش ولا صف', String(rqRows));
  is(await page.locator('#rqFresh .eco-rbtn-badge, #rqBadge').count() === 0 && await page.locator('#rqFresh .eco-qref').count() === 1,
     '⛔ بلا بادج رقم · وزرار التحديث بشكل زرار الرئيسية (§FRESH-UNIT)');

  const rqHtml = await page.locator('#rqTableBody').innerHTML();
  is(rqHtml.includes('#54567') && rqHtml.includes('#53099'),
     'الأوردرات معروضة بأسمائها — والشحنة الأصلية والاستبدال **في نفس القايمة**');
  is(!/S2|استبدال|استرجاع/.test(rqHtml),
     '🔴 وصف الاستبدال **بلا علامة مميزة** (قرار أحمد) — مفيش بادج بيفرّقه');
  is(rqHtml.includes('5562471394') && rqHtml.includes('9911223344'),
     'رقم تتبع بوسطة معروض لكل صف');
  is(rqHtml.includes('Mohammed Tarek'),
     'واسم اللي غلّف — الطرد ده موجود على الرف فعلاً');

  is(await page.locator('#rqTableBody input[type="checkbox"]').count() === 0,
     '🔴 **عرض بحت** — مفيش مربعات اختيار في الطابور (قرار أحمد)');
  is(await page.evaluate(() => document.activeElement?.id) === 'scanInput',
     'والفوكس لسه على مربع السكان بعد ما الطابور اترسم');

  console.log('⑦ إدخال أرقام التتبع + الاستعلام');
  // ⚠️ §SCAN مالوش `Enter` — بيشتغل على `input` بمهلة (١٥٠ms للسكانة ·
  //    ٤٠٠ms للكتابة اليدوي). `fill()` بيطلّق `input` مرة واحدة بالنص
  //    كامل (طوله > ٣) فبياخد مسار السكانة، والانتظار لازم يبقى **أطول
  //    من المهلة**. `press('Enter')` هنا بيعدّي بلا أثر — والاختبار كان
  //    بيقيس لائحة فاضية وهو «بيعدّي» على إدخال ما حصلش.
  for (const tn of ['11111111','22222222','33333333','44444444']) {
    await page.fill('#scanInput', tn);
    await page.waitForTimeout(320);
  }
  is(await page.evaluate(() => scannedNums.length) === 4, 'أربع أرقام دخلت اللائحة');
  await page.click('#btnLookup');
  await page.waitForTimeout(900);
  is(await page.evaluate(() => resultsData.length) === 4, 'الاستعلام رجّع أربع صفوف');

  console.log('⑧ 🔴 حالة `already` محايدة — مش رفض أحمر');
  const already = await page.evaluate(() => {
    const r = resultsData.find(x => x.trackingNumber === '22222222');
    return { alreadyDone: !!r.alreadyDone, valid: !!r.valid, selected: !!r.selected };
  });
  is(already.alreadyDone, '`alreadyDone` وصل من الـ Worker (الحقل اللي `min=3.4.0` اتحط عشانه)');
  is(!already.selected, 'وصف «خلاص اتعمل» **مش متحدد** — مفيش حاجة تتبعت عنه');

  console.log('⑨ 🔴 نغمات `playBeep` — كل نوع له فرع صريح');
  const tones = await page.evaluate(() => {
    const out = {};
    for (const t of ['scan','success','warn','error','__unknown__']) {
      window.__beeps.length = 0; playBeep(t); out[t] = window.__beeps.join(',');
    }
    return out;
  });
  is(tones.scan === '1400', '🔴 `scan` نغمة قصيرة عالية — **مش** نغمة الفشل النازلة', JSON.stringify(tones));
  is(tones.scan !== tones.error, '🔴 و`scan` ≠ `error` — الباج اللي البند ده اتكتب عشانه');
  is(tones.success !== tones.error && tones.warn !== tones.error, 'و`success` و`warn` كل واحد له نغمته');
  is(tones.__unknown__ === tones.error, 'والفرع الافتراضي لسه الفشل — أي قيمة مش معروفة بتتقري «فشل»');

  console.log('⑩ الزرار بيعدّ المتوافق بس');
  const btnTxt = (await page.locator('#btnUpdate').innerText()).replace(/\s+/g,' ');
  is(/1/.test(btnTxt), '🔴 زرار التحديث بيقول **١** — صف واحد بس متوافق من الأربعة', btnTxt);

  console.log('— الكونسول —');
  is(errors.length === 0, 'صفر خطأ JS', errors.join(' | ').slice(0,300));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
// المجموعة ④ — نافذة التأكيد قبل الإلغاء (`Bosta-Orders-Returned-Scanner.html`)
// ══════════════════════════════════════════════════════════════
console.log('\n══ التأكيد قبل فعل لا رجعة فيه — Bosta-Orders-Returned-Scanner.html ══');
{
  const { page, ctx, errors } = await newPage(RETURNED_ROWS, DIAG_RETURNED, { returnRows: RETURN_QUEUE_ROWS });
  await page.goto(`${BASE}/Bosta-Orders-Returned-Scanner.html`);
  await page.waitForTimeout(900);

  console.log('⑪ الثيم بني — والأحمر بقى في اللي بيحذّر بس');
  // 🔴 الثيم متنفَّذ بقاعدة الأسبقية مش بكتلة توكنز — `--accent` لازم تفضل
  //    أزرق الهب. البند ده هو اللي بيمنع رجوع `:root { --accent: … }`
  //    في الصفحة (أخطر قاعدة في الريبو)، وهو **مش** بند عن اللون المعروض.
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  is(accent === '#2563eb', '🔴 `--accent` لسه أزرق الهب — مفيش كتلة توكنز في الصفحة', accent);
  // ⚠️ واللون المعروض بيتقاس **محسوبًا من عنصر حقيقي** مش من قيمة توكن:
  //    ده اللي بيفرّق بين «الثيم اتطبّق» و«التوكن موجود ومحدش بيستخدمه».
  const rgb = (s) => s.replace(/\s/g,'');
  const tabBg = await page.evaluate(() => {
    const el = document.querySelector('.main-tab-btn.active');
    return el ? getComputedStyle(el).backgroundColor : '';
  });
  is(rgb(tabBg) === 'rgb(217,119,6)', '🔴 التاب النشط بني (`--amber`) — الثيم اتطبّق فعلاً', tabBg);
  const homeBg = await page.evaluate(() => {
    const el = document.querySelector('.hbtn-home');
    return el ? getComputedStyle(el).backgroundColor : '';
  });
  is(rgb(homeBg) === 'rgb(217,119,6)', 'وزرار 🏠 الرئيسية بني — الهيدر ما فضلش أزرق', homeBg);
  is(await page.locator('.confirm-modal').count() === 1, 'ونافذة التأكيد لسه موجودة بحدّها الأحمر');
  // 🔴 الأحمر لازم يفضل على **الفعل**: زرار التنفيذ هو اللي بيلغي أوردرات.
  const updBg = await page.evaluate(() => {
    const el = document.querySelector('#updateBtn');
    return el ? getComputedStyle(el).backgroundColor : '';
  });
  is(rgb(updBg) === 'rgb(220,38,38)', '🔴 وزرار التنفيذ لسه أحمر — البني chrome والأحمر فعل', updBg);

  console.log('⑫ نافذة التأكيد بتقف قدام الإلغاء');
  // v1.68.0 — مفيش خطوة «استعلام»: السكان بيعلّم الصف في الجدول، وزرار التنفيذ بيفتح النافذة على طول.
  await page.fill('#scanInput', '8216704439');   // ⚠️ نفس مهلة §SCAN فوق
  await page.waitForTimeout(320);
  is(await page.evaluate(() => rqToUpdate().length) === 1, 'السكان علّم صف واحد «جاهزة للتحديث»');
  let updateCalls = 0;
  page.on('request', r => { if (r.url().includes('action=update')) updateCalls++; });
  await page.click('#updateBtn');
  await page.waitForTimeout(500);
  is(await page.locator('#confirmOverlay').evaluate(el => el.classList.contains('open')),
     '🔴 نافذة التأكيد اتفتحت **قبل** أي نداء `update`');
  is(updateCalls === 0, 'ومفيش نداء `update` لسه', String(updateCalls));
  const ct = await page.locator('#confirmOverlay').innerText();
  is(/هيتلغي نهائيًا/.test(ct), '🔴 والنص بيسمّي الأثر — «هيتلغي نهائيًا» مش «متأكد؟»', ct.replace(/\s+/g,' ').slice(0,140));
  is(/مفيش رجوع فيه/.test(ct), 'وبيقول صراحةً إن الإلغاء مالوش رجعة');
  is(/1/.test(ct), 'وبالعدد — مش جملة عامة');
  is(await page.evaluate(() => document.activeElement?.id) === 'confirmCancelBtn',
     '🔴 الفوكس على «إلغاء» — Enter بالغلط مايلغيش أوردرات');

  console.log('— الكونسول —');
  is(errors.length === 0, 'صفر خطأ JS', errors.join(' | ').slice(0,300));
  await ctx.close();
}


// ══ §CACHE-TTL (v1.59.0) — الفتح من الكاش لو أحدث من ١٠ دقايق ══
console.log('§CACHE-TTL — كاش الطابور عند الفتح');
{
  const { page, ctx } = await newPage([], {ok:true,version:"3.5.0",checks:[]}, { readyRows: [{ orderId:"1", orderName:"#1", createdAt:new Date().toISOString() }] });
  let n = 0;
  page.on('request', r => { if (r.url().includes('action=get_ready_to_ship')) n++; });
  await page.goto(`${BASE}/Bosta-Orders-Shipped-Scanner.html`);
  await page.waitForTimeout(1200);
  const first = n;
  is(first === 1, 'أول فتح بلا كاش = نداء واحد', String(first));
  await page.reload(); await page.waitForTimeout(1200);
  is(n === first, '🔴 الفتح التاني (كاش أحدث من ١٠ د) = صفر نداء', String(n - first));
  await page.evaluate((k) => { const c = JSON.parse(sessionStorage.getItem(k)); c.at = new Date(Date.now() - 11*60000).toISOString(); sessionStorage.setItem(k, JSON.stringify(c)); }, 'woc_queue_bosta');
  await page.reload(); await page.waitForTimeout(1200);
  is(n === first + 1, 'كاش أقدم من ١٠ د = جلب جديد', String(n - first));
  const before = n;
  await page.click('#rqFresh .eco-qref, #rqFresh button'); await page.waitForTimeout(900);
  is(n === before + 1, 'زرار «تحديث» بيجيب طازة دايمًا', String(n - before));
  await ctx.close();
}


// ══ §RETURN-QUEUE (v1.62.0) — طابور «راجع من بوسطة» في Bosta-Orders-Returned-Scanner.html ══
console.log('\n══ §RETURN-QUEUE — طابور «راجع من بوسطة» ══');
{
  const { page, ctx, errors } = await newPage(RETURNED_ROWS, DIAG_RETURNED, { returnRows: RETURN_QUEUE_ROWS });
  let n = 0;
  page.on('request', r => { if (r.url().includes('action=get_ready_to_return')) n++; });
  await page.goto(`${BASE}/Bosta-Orders-Returned-Scanner.html`);
  await page.waitForTimeout(1000);

  is((await page.locator('#rqCount').innerText()).trim() === String(RETURN_QUEUE_ROWS.length),
     `العدّاد بيقول ${RETURN_QUEUE_ROWS.length} — نفس اللي الـ Worker رجّعه`);
  is(await page.locator('#rqTableBody tr').count() === RETURN_QUEUE_ROWS.length,
     '🔴 صفوف الجدول == اللي رجع بالحرف — الصفحة مابتفلترش ولا صف');
  const html = await page.locator('#rqTableBody').innerHTML();
  is(html.includes('#53539') && html.includes('#53540') && html.includes('8216704439') && html.includes('2543339828'),
     'الأوردرات ورقم التتبع معروضين');
  is((await page.locator('#rqBox thead').innerText()).includes('حالة بوسطة'), 'عمود «حالة بوسطة» موجود (31-10-2026)');
  is((await page.locator('#rqTableBody tr:nth-child(1) td:nth-child(5)').innerText()).includes('في الطريق للمخزن'), 'كود 41 ← «في الطريق للمخزن»');
  is((await page.locator('#rqTableBody tr:nth-child(2) td:nth-child(5)').innerText()).includes('رجعت للتاجر'), 'كود 46 ← «رجعت للتاجر»');
  is((await page.locator('#rqTableBody tr:nth-child(2) td:nth-child(5)').innerText()).includes('46 · Returned to business'), 'النص الخام لحالة بوسطة ظاهر تحت البادج');
  is(JSON.stringify(await page.locator('#rqBox thead th').allInnerTexts()) === JSON.stringify(['رقم الأوردر','رقم التتبع','العميل','نوع الأوردر','حالة بوسطة','آخر تحديث من بوسطة','النتيجة','إجراء']),
     'ترتيب الأعمدة الثمانية: الأوردر · التتبع · العميل · نوع الأوردر · حالة بوسطة · آخر تحديث · النتيجة · إجراء');
  is(html.includes('S1 عادي/ملغي') && html.includes('S2 استرجاع/استبدال'), 'نوع الأوردر: «S1 عادي/ملغي» و«S2 استرجاع/استبدال» — مفرّقين');
  is(await page.locator('#rqTableBody tr:first-child td:nth-child(2) .rq-trk').evaluate(e => +getComputedStyle(e).fontWeight >= 700), 'رقم التتبع Bold');
  is(await page.locator('#rqTableBody tr:first-child td:nth-child(6) .rq-time').count() === 1, 'الوقت تحت التاريخ في «آخر تحديث من بوسطة»');
  is(await page.locator('#rqBox button:has-text("مسح التعليم"), #rqBox button:has-text("XLSX"), #rqBox button:has-text("يدوي")').count() === 0, 'أزرار «يدوي» و«مسح التعليم» و«تصدير XLSX» اتشالت');
  is(!(await page.locator('#rqBox').innerText()).includes('امسح الشحنة أو اضغط'), 'عنوان وسطر «راجع من بوسطة…» اتشالوا');
  is(await page.locator('#rqFresh .eco-qref').count() === 1, 'وحدة «آخر تحديث» + زرار التحديث (§FRESH-UNIT)');

  // ══ v1.68.0 — شاشة واحدة: الجدول هو حارس السكان ══
  console.log('⑬ 🔴 الشاشة الواحدة — حالة الصف في عمود «النتيجة»');
  const bodyTxt = () => page.locator('#rqTableBody').innerText();
  is(await page.locator('#step1Card, #resultsCard, #lookupBtn, #startLookup').count() === 0,
     '🔴 مفيش «الخطوة 1» ولا «الخطوة 2» ولا زرار «استعلام بوسطة»');
  is((await page.locator('#rqBox thead th').allInnerTexts()).includes('النتيجة'), 'عمود «النتيجة» موجود');
  is(!(await page.locator('#rqBox thead').innerText()).includes('الحالة الحالية') && !(await page.locator('#rqBox thead').innerText()).includes('التحديث المطلوب'),
     'وأعمدة «الحالة الحالية» و«التحديث المطلوب» اتشالت');
  is((await bodyTxt()).split('في انتظار التسجيل').length - 1 === RETURN_QUEUE_ROWS.length,
     '🔴 كل الصفوف بتبدأ «⏳ في انتظار التسجيل»');
  let lookupCalls = 0;
  page.on('request', r => { if (/action=lookup/.test(r.url())) lookupCalls++; });

  // زرار «➕ إضافة» → «✅ جاهزة للتحديث»
  await page.locator('#rqTableBody tr:first-child button').click();
  is((await page.locator('#rqTableBody tr:first-child').innerText()).includes('جاهزة للتحديث'),
     'الضغط على «➕ إضافة» غيّر النتيجة لـ «✅ جاهزة للتحديث»');
  is((await page.locator('#rqReadyCount').innerText()).trim() === '1', 'وعدّاد «جاهزة» = 1');
  is((await page.locator('#updateBtn').innerText()).includes('1'), 'وزرار التحديث بيعدّ 1');
  is((await page.locator('#rqTableBody tr:first-child button').innerText()).includes('إلغاء التعليم'),
     'والزرار بقى «↩ إلغاء التعليم»');
  await page.locator('#rqTableBody tr:first-child button').click();
  is((await page.locator('#rqTableBody tr:first-child').innerText()).includes('في انتظار التسجيل'), 'إلغاء التعليم رجّع الصف «في انتظار التسجيل»');

  // سكان رقم في الجدول
  await page.fill('#scanInput', '2543339828'); await page.waitForTimeout(500);
  is((await page.locator('#rqTableBody tr:nth-child(2)').innerText()).includes('جاهزة للتحديث'), 'سكان رقم من الجدول علّم صفّه');
  is(await page.evaluate(() => window.__beeps.at(-1)) === 1400, 'بنغمة السكان العادية');
  // رقم مش في الجدول
  await page.fill('#scanInput', '1234567890'); await page.waitForTimeout(500);
  const toastTxt = await page.locator('#toastContainer').innerText();
  is(toastTxt.includes('مش في جدول') , '🔴 رقم مش في الجدول **اترفض** برسالة بتقول السبب', toastTxt.slice(0, 120));
  is(await page.evaluate(() => rqToUpdate().length) === 1, 'ومااتضافش للمجهّز');
  // رقم موجود بالفعل
  await page.fill('#scanInput', '2543339828'); await page.waitForTimeout(500);
  is(await page.evaluate(() => rqToUpdate().length) === 1, 'سكان نفس الرقم تاني مايكرّرهوش');
  is(lookupCalls === 0, '🔴 صفر نداء `lookup` (بوسطة) في كل المسار ده', String(lookupCalls));

  // #43 — القفل أثناء الدفعة
  await page.evaluate(() => { isUpdating = true; });
  await page.evaluate(() => addTrackingNumber('8216704439'));
  is(await page.evaluate(() => rqToUpdate().length) === 1, '🔴 الإضافة ممنوعة أثناء تنفيذ دفعة (isUpdating)');
  is(await page.evaluate(() => window.shellIsBusy()) === true, 'والخروج التلقائي واقف (`shellIsBusy`)');
  await page.evaluate(() => { isUpdating = false; });

  // مسح التعليم
  await page.evaluate(() => clearScans());
  is(await page.evaluate(() => rqToUpdate().length) === 0, '`clearScans()` رجّع كل الصفوف «في انتظار التسجيل»');

  // §CACHE-TTL
  const first = n;
  is(first === 1, 'أول فتح بلا كاش = نداء واحد', String(first));
  await page.reload(); await page.waitForTimeout(1000);
  is(n === first, '🔴 الفتح التاني (كاش أحدث من ١٠ د) = صفر نداء', String(n - first));
  await page.click('#rqFresh .eco-qref'); await page.waitForTimeout(800);
  is(n === first + 1, 'زرار «تحديث» بيجيب طازة دايمًا', String(n - first));
  is(errors.length === 0, 'صفر خطأ JS', errors.join(' | ').slice(0, 300));
  await ctx.close();
}

// ══ §RETURN-QUEUE::fail — فشل الطابور مايمنعش السكان ══
{
  const { page, ctx } = await newPage(RETURNED_ROWS, DIAG_RETURNED, { returnRows: [] });
  await page.route('**/*.workers.dev/**', async (route) => {
    if (route.request().url().includes('action=get_ready_to_return')) return route.fulfill({ status:500, contentType:'application/json', body:'{"error":"boom"}' });
    return route.fallback();
  });
  await page.goto(`${BASE}/Bosta-Orders-Returned-Scanner.html`);
  await page.waitForTimeout(1000);
  is(await page.locator('#rqFail').isVisible(), 'فشل الطابور = بانر أحمر معلن');
  is((await page.locator('#rqCount').innerText()).trim() === '—', '🔴 العدّاد `—` مش `0` — «تعذّر» ≠ «مفيش شغل»');
  await page.fill('#scanInput', '8216704439'); await page.waitForTimeout(1200);
  is((await page.locator('#toastContainer').innerText()).includes('مش في جدول'),
     'والسكان بيترفض برسالة واضحة (الجدول فاضي) — مش بيعلّق ولا بيكتب حاجة');
  await ctx.close();
}

// ══ §RETURN-ONE-SCREEN (v1.68.0) — التنفيذ والتعارض ══
console.log('\n══ §RETURN-ONE-SCREEN — التنفيذ والتعارض ══');
{
  // ① التنفيذ: النجاح بيتشال من الجدول، والتحذير والفشل بيفضلوا، والطابور بيتحدّث ومابيرجّعش اللي اتنفّذ
  const { page, ctx, errors } = await newPage(RETURNED_ROWS, DIAG_RETURNED, { returnRows: RETURN_QUEUE_ROWS });
  let sent = null, queueCalls = 0;
  await page.route('**/*.workers.dev/**', async (route) => {
    const u = route.request().url();
    if (u.includes('action=get_ready_to_return')) queueCalls++;
    if (u.includes('action=update')) {
      sent = JSON.parse(route.request().postData() || '{}');
      return route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify({ ok:true, logged:true, rejected:[],
        results: sent.items.map((it, k) => k === 0
          ? { status:'success', success:true, executed:true, logged:true, actions:['orderCancel'], field:'custom.manual_status', valueAfter:'Returned' }
          : { status:'warning', success:true, executed:true, logged:true, actions:['metafields:status_2_r_e'], warnings:['مفيش مرتجع مسجَّل'] }) }) });
    }
    return route.fallback();
  });
  await page.goto(`${BASE}/Bosta-Orders-Returned-Scanner.html`);
  await page.waitForTimeout(900);
  for (const tn of ['8216704439', '2543339828']) { await page.fill('#scanInput', tn); await page.waitForTimeout(350); }
  const q0 = queueCalls;
  await page.click('#updateBtn'); await page.waitForTimeout(400);
  await page.click('#confirmOkBtn'); await page.waitForTimeout(1500);
  is(sent && sent.items.length === 2, 'التنفيذ بعت الصفّين المعلّمين في `update`');
  is(sent && sent.items.every(i => i.orderType === '' && i.trackingNumber && i.orderName), 'بـ orderName وtrackingNumber و`orderType` فاضي (مفيش بوسطة)');
  is(sent && Array.isArray(sent.rejected) && sent.rejected.length === 0, '🔴 مفيش `rejected[]` — الـ Worker بيسجّل اللي اتوقف وقت التنفيذ بنفسه');
  is(queueCalls === q0 + 1, '🔴 الطابور اتحدّث تلقائي بعد التنفيذ', String(queueCalls - q0));
  const left = await page.locator('#rqTableBody').innerText();
  is(!left.includes('#53539'), '🔴 صف النجاح اتشال من الجدول — ومارجعش مع إن الطابور الوهمي لسه بيرجّعه (تأخّر الفهرس)');
  is(left.includes('#53540') && left.includes('تم جزئيًا'), 'وصف التحذير فاضل ظاهر ومقفول بسببه');
  is((await page.locator('#rqTableBody tr:first-child button').innerText()).includes('تمت المراجعة'), 'وزراره «✓ تمت المراجعة»');
  is(await page.locator('#resultOverlay').evaluate(el => el.classList.contains('open')), 'ونافذة الملخّص اتفتحت');
  await page.click('#resultOverlay .modal-close-x');
  await page.fill('#scanInput', '8216704439'); await page.waitForTimeout(500);
  is(await page.evaluate(() => rqToUpdate().length) === 0, '🔴 سكان رقم اتنفّذ خلاص = مرفوض (مش في الجدول) — مفيش ضغطة تانية');
  await page.locator('#rqTableBody tr:first-child button').click();
  is(await page.locator('#rqTableBody tr').count() === 0, '«تمت المراجعة» شالت صف التحذير');
  is(errors.length === 0, 'صفر خطأ JS', errors.join(' | ').slice(0, 300));
  await ctx.close();
}
{
  // ② التعارض: نفس الأوردر بصفّين (S1 + S2) أو رقم تتبع متكرر → الاتنين بيترفضوا وبيتنبّه قبل السكان
  const dup = [
    { orderId:'8100000000009', orderName:'#60001', machine:'S1', createdAt:'2026-10-20T10:00:00Z', customer:'ا', tracking:'1111111111', bostaStatus:'41 · Out For Return' },
    { orderId:'8100000000009', orderName:'#60001', machine:'S2', createdAt:'2026-10-20T10:00:00Z', customer:'ا', tracking:'2222222222', bostaStatus:'41 · Out For Return' },
    { orderId:'8100000000010', orderName:'#60002', machine:'S1', createdAt:'2026-10-20T10:00:00Z', customer:'ب', tracking:'3333333333', bostaStatus:'41 · Out For Return' },
    { orderId:'8100000000011', orderName:'#60003', machine:'S1', createdAt:'2026-10-20T10:00:00Z', customer:'ج', tracking:'4444444444', bostaStatus:'41 · Out For Return' },
    { orderId:'8100000000012', orderName:'#60004', machine:'S1', createdAt:'2026-10-20T10:00:00Z', customer:'د', tracking:'4444444444', bostaStatus:'41 · Out For Return' },
    { orderId:'8100000000013', orderName:'#60005', machine:'S1', createdAt:'2026-10-20T10:00:00Z', customer:'هـ', tracking:null, bostaStatus:'41 · Out For Return' },
  ];
  const { page, ctx, errors } = await newPage(RETURNED_ROWS, DIAG_RETURNED, { returnRows: dup });
  await page.goto(`${BASE}/Bosta-Orders-Returned-Scanner.html`);
  await page.waitForTimeout(900);
  const bn = page.locator('#rqConflict');
  is(await bn.isVisible(), '🔴 بانر التعارض ظاهر **قبل أي سكان**');
  const bt = await bn.innerText();
  is(bt.includes('#60001') && bt.includes('4444444444'), 'وبيسمّي الأوردر المتكرر ورقم التتبع المتكرر');
  is(!bt.includes('#60002'), 'ومايلمسش الصف السليم');
  is(await page.locator('#rqTableBody tr.row-rejected').count() === 4, 'والصفوف الأربعة المتعارضة متعلّمة مرفوضة في الجدول');
  is((await page.locator('#rqTableBody tr:nth-child(1)').innerText()).includes('تعارض'), 'وعمود «النتيجة» بيقول «تعارض» والسبب');
  is(await page.locator('#rqTableBody tr:nth-child(1) button').isDisabled(), 'وزرار الإضافة متعطّل');
  for (const tn of ['1111111111', '2222222222', '4444444444']) { await page.fill('#scanInput', tn); await page.waitForTimeout(500); }
  is(await page.evaluate(() => rqToUpdate().length) === 0, '🔴 سكان أي واحد من المتعارضين **مرفوض** (الاتنين مش بس التاني)');
  is((await page.locator('#toastContainer').innerText()).includes('مرفوضة'), 'برسالة بتقول السبب');
  await page.fill('#scanInput', '3333333333'); await page.waitForTimeout(500);
  is(await page.evaluate(() => rqToUpdate().length) === 1, 'والصف السليم بيتعلّم عادي');
  is(await page.locator('#rqTableBody tr:nth-child(6) button').isDisabled(), '🔴 صف بلا رقم تتبع: الزرار متعطّل');
  is((await page.locator('#rqTableBody tr:nth-child(6)').innerText()).includes('مفيش رقم تتبع'), 'ومكتوب «مفيش رقم تتبع»');
  is(errors.length === 0, 'صفر خطأ JS', errors.join(' | ').slice(0, 300));
  await ctx.close();
}
{
  // ③ سكان رقم مش في الجدول + كاش أقدم من دقيقة = إعادة جلب واحدة قبل الرفض (والرقم الجديد بيتقبل لو ظهر)
  const { page, ctx } = await newPage(RETURNED_ROWS, DIAG_RETURNED, { returnRows: RETURN_QUEUE_ROWS });
  let calls = 0, live = RETURN_QUEUE_ROWS;
  await page.route('**/*.workers.dev/**', async (route) => {
    if (route.request().url().includes('action=get_ready_to_return')) {
      calls++;
      return route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify({ ok:true, orders:live, truncated:false }) });
    }
    return route.fallback();
  });
  await page.goto(`${BASE}/Bosta-Orders-Returned-Scanner.html`);
  await page.waitForTimeout(900);
  await page.evaluate(() => { rqState.at = new Date(Date.now() - 5 * 60 * 1000); });   // الجدول أقدم من دقيقة
  live = [...RETURN_QUEUE_ROWS, { orderId:'8100000000099', orderName:'#53999', machine:'S1', createdAt:'2026-10-26T10:00:00Z',
    customer:'جديد', tracking:'5555555555', bostaStatus:'41 · Out For Return', bostaStatusAt:null }];
  const c0 = calls;
  await page.fill('#scanInput', '5555555555'); await page.waitForTimeout(1200);
  is(calls === c0 + 1, '🔴 رقم مش في الجدول وكاشه أقدم من دقيقة → إعادة جلب **واحدة** من شوبيفاي', String(calls - c0));
  is(await page.evaluate(() => rqToUpdate().length) === 1, 'والشحنة اللي ظهرت بعد الجلب اتقبلت وعلّمت');
  await page.fill('#scanInput', '6666666666'); await page.waitForTimeout(900);
  is(calls === c0 + 1, '🔴 ورقم مش في الجدول والكاش طازة = رفض مباشر من غير جلب (مفيش ضغط على شوبيفاي)', String(calls - c0));
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${fail ? '❌' : '✅'} النتيجة: ${pass} عدّى · ${fail} فشل\n`);
process.exit(fail ? 1 : 0);
