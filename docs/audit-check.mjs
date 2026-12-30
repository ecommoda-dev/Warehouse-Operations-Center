// ══════════════════════════════════════════════════════════════
// docs/audit-check.mjs — فحص متصفح فعلي لـ `Inventory-Audit-Updater.html` (جرد المخزون)
//
// 🔴 **ليه ملف سابع؟** نفس قرار الستة اللي قبله: Worker وهمي بشكل رد مختلف
//    (أولويات · باركود · أوردرات · فهرس جماعي · سجل). الأداة دي اتحوّلت من أداة
//    مستقلة ليها شاشة دخول وخروج تلقائي وسر خاص ومودالات إعدادات وتوست خاصين بيها —
//    يعني **كل قطعة chrome فيها اتشالت أو اتبدّلت**، وعيلة الفشل هنا صامتة:
//    ① دالة اتشالت وحد لسه بيناديها → زرار مايعملش حاجة، صفر خطأ لحد ما تدوس.
//    ② سر بيتقري من مفتاح تاني → كل نداء `401` والصفحة تفتح عادي.
//    ③ `employee` في جسم الكتابة فاضي → المحاسبة بتضيع بلا أي رسالة.
//    ④ الخروج وسط جلسة جماعية بيضيّع نص ساعة عدّ.
//    كلهم **مستحيل يتمسكوا بمراجعة كود**.
//
// التشغيل:  npm i playwright --no-save && node docs/audit-check.mjs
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
const PAGE = 'Inventory-Audit-Updater.html';
const SECRET = 'test-secret-warehouse-ops';
const WORKER = 'https://inventory-audit-updater-worker.ecommoda-dev.workers.dev';
const WAREHOUSE = 'https://package-transfer-to-warehouse-worker.ecommoda-dev.workers.dev';   // §OFFICE-JS — get_office_pieces (v1.98.0)

let pass = 0, fail = 0;
const ok  = (m) => { pass++; console.log('  ✅', m); };
const bad = (m, d='') => { fail++; console.log('  ❌', m, d ? `\n       ${d}` : ''); };
const is  = (cond, m, d='') => cond ? ok(m) : bad(m, d);

const launchOpts = { args: ['--no-sandbox'] };
if (process.env.PW_CHROMIUM) launchOpts.executablePath = process.env.PW_CHROMIUM;
const browser = await chromium.launch(launchOpts);

// ══════════════════════════════════════════════════════════════
// Worker وهمي
// ══════════════════════════════════════════════════════════════
const VARIANT = {
  id: 'gid://shopify/ProductVariant/1001',
  sku: 'AA1 / Black / 41',
  barcode: '12345678',
  product: { id: 'gid://shopify/Product/2001', title: 'AA1 Black', vendor: 'Ecommoda', status: 'ACTIVE', featuredImage: null },
  inventoryItem: { id: 'gid://shopify/InventoryItem/3001', inventoryLevels: { nodes: [{ quantities: [
    { name: 'available', quantity: 5 }, { name: 'committed', quantity: 1 }, { name: 'on_hand', quantity: 6 },
  ] }] } },
  selectedOptions: [{ name: 'Size', value: '41' }, { name: 'Color', value: 'Black' }],
};
const SIBLINGS = [42, 43].map(n => ({ ...VARIANT, id: 'gid://shopify/ProductVariant/10' + n, sku: 'AA1 / Black / ' + n, barcode: '999' + n, selectedOptions: [{ name: 'Size', value: String(n) }] }))
  .concat([{ ...VARIANT, id: 'gid://shopify/ProductVariant/1999', sku: 'AA1 / White / 41', product: { ...VARIANT.product, id: 'gid://shopify/Product/2999' } }]);
const PRIORITIES = [
  { variantId: VARIANT.id, productId: VARIANT.product.id, sku: 'AA1 / Black / 41', productTitle: 'AA1 Black', available: 0, committed: 2, lastAuditDate: null },
  { variantId: 'gid://shopify/ProductVariant/1002', productId: VARIANT.product.id, sku: 'AA1 / Black / 42', productTitle: 'AA1 Black', available: 4, committed: 0, lastAuditDate: '2026-07-01T10:00:00Z' },
  { variantId: 'gid://shopify/ProductVariant/1003', productId: 'gid://shopify/Product/2002', sku: 'BB2 / White / 40', productTitle: 'BB2 White', available: 9, committed: 1, lastAuditDate: null },
];
const LOG_ROWS = [
  { id: 1, timestamp: '2026-10-12T09:00:00Z', employee: 'Ahmed_Ibraheem', type: 'ok', delta: 0, sku: 'AA1 / Black / 41', productTitle: 'AA1 Black', extra: JSON.stringify({ result: 'success' }) },
  { id: 2, timestamp: '2026-10-12T09:05:00Z', employee: 'Abo_Selim', type: 'adjustment', delta: -2, sku: 'BB2 / White / 40', productTitle: 'BB2 White', extra: JSON.stringify({ result: 'success' }) },
];
const EMPLOYEES = [
  { username: 'Ahmed_Ibraheem', display_name: 'Ahmed Ibraheem' },
  { username: 'Abo_Selim', display_name: 'Abo Selim' },
];

async function makePage({ siblings = false, session = true, secret = SECRET, workerVersion = '6.14.0', bulkDelayMs = 0, brokenCursor = false, prioTruncated = false, orders = [], prioExtra = [], shelf = null, shelfFail = false, shelfTrunc = false, prioDelayMs = 0, prioCachedAgo = 0, color = null, colorTrunc = false, adjustStale = [], skus = null, office = null, officeMode = 'ok', officePartial = false, bulkVariants = null, healthStatus = false } = {}) {
  const ctx = await browser.newContext({ locale: 'ar-EG' });
  const page = await ctx.newPage();
  const calls = [];          // { action, method, auth, body, aborted }
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.dismiss().catch(() => {}));
  // الخطوط وexceljs من CDN خارجي — محجوبين في بيئة الفحص، والفشل ده مش من الصفحة.
  await page.route(url => /fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/.test(url.hostname), r =>
    r.fulfill({ status: 200, headers: { 'Content-Type': r.request().resourceType() === 'script' ? 'text/javascript' : 'text/css' }, body: '' }));
  // Worker المرتجعات (§OFFICE-JS): بيرد بقطع المكتب لكل variant — office = { [variantId]: info } · officeMode: ok | old | fail
  await page.route(url => url.href.startsWith(WAREHOUSE), async route => {
    const req = route.request();
    const u = new URL(req.url());
    const action = u.searchParams.get('action');
    calls.push({ action, method: req.method(), auth: req.headers()['authorization'] || '', params: Object.fromEntries(u.searchParams), body: null, aborted: false, worker: 'warehouse' });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors() });
    const reply = (obj, status = 200) => route.fulfill({ status, headers: { ...cors(), 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
    if (action === 'get_office_pieces') {
      if (officeMode === 'old')  return reply({ error: 'Unknown action: get_office_pieces' }, 404);
      if (officeMode === 'fail') return reply({ ok: false, error: 'boom' }, 500);
      return reply({ ok: true, at: new Date().toISOString(), byVariant: office || {}, unmatched: [], counts: {}, partial: officePartial,
                     failedOrders: officePartial ? ['#9999'] : [], truncated: false, warnings: [], cached: false });
    }
    return reply({ ok: false, error: 'unmocked ' + action }, 404);
  });
  await page.route(url => url.href.startsWith(WORKER), async route => {
    const req = route.request();
    const u = new URL(req.url());
    const action = u.searchParams.get('action');
    const rec = { action, method: req.method(), auth: req.headers()['authorization'] || '', params: Object.fromEntries(u.searchParams), body: null, aborted: false };
    try { rec.body = req.postData() ? JSON.parse(req.postData()) : null; } catch {}
    calls.push(rec);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors() });
    const reply = (obj, status = 200) => route.fulfill({ status, headers: { ...cors(), 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
    switch (action) {
      case 'get_config':            return reply({ ok: true, version: workerVersion });
      case 'diag':                  return reply({ ok: true, version: workerVersion, tool: 'inventory_audit', checks: [
                                      { ok: true, label: 'D1 (DB)', detail: 'متصل' },
                                      { ok: false, label: 'LOCATION_ID', detail: 'ناقص' } ] });
      case 'get_employees':         return reply({ ok: true, employees: EMPLOYEES });
      case 'get_audit_priorities': {
        if (prioDelayMs) await new Promise(r => setTimeout(r, prioDelayMs));
        return reply({ ok: true, variants: [...PRIORITIES, ...prioExtra].map(v=>({vendor:'Demo',...(healthStatus?{productStatus:v.variantId.endsWith('1003')?'DRAFT':'ACTIVE'}:{}),onHand:v.available,onHandUpdatedAt:null,movedSinceAudit:null,...v})), count:PRIORITIES.length+prioExtra.length, truncated: prioTruncated, cap: 10000, cached: prioCachedAgo > 0, cachedAt: new Date(Date.now() - prioCachedAgo * 60000).toISOString() });
      }
      case 'get_audit_shelf':       return shelfFail ? reply({ ok: false, error: 'boom' }, 500)
                                      : reply({ ok: true, shelf: shelf || {}, truncated: shelfTrunc, cap: 2000, pages: 1, scannedOrders: 3 });
      case 'lookup_barcode':        return reply({ ok: true, variant: VARIANT });
      case 'list_skus':             return reply({ ok: true, variants: skus || (siblings ? [VARIANT, ...SIBLINGS] : [VARIANT]) });
      case 'adjust_inventory':      return reply({ ok: true, status: 'success', auditDate: '2026-10-13T10:00:00Z', logged: true });
      case 'get_details':           return reply({ ok: true, orders });
      case 'get_audit_date':        return reply({ ok: true, auditDate: null });
      case 'set_audit_date':        return reply({ ok: true, result: 'success', auditDate: '2026-10-13T10:00:00Z', logged: true });
      case 'get_logs': {
        if(rec.params.view!=='audit')return reply({ ok: true, entries: LOG_ROWS });
        const event={timestamp:new Date(Date.parse(rec.params.to)-60000).toISOString(),result:'warning',expected:2,counted:2};
        if(rec.params.afterId==='0')return reply({ok:true,entries:[{...event,id:1,variantId:VARIANT.id}],cap:1,truncated:true,nextAfterId:brokenCursor?0:1});
        return reply({ok:true,entries:[
          {...event,id:2,sku:PRIORITIES[0].sku,counted:1},
          {...event,id:3,sku:PRIORITIES[1].sku,expected:0}
        ],cap:2,truncated:false,nextAfterId:null});
      }
      case 'get_logs_count':        return reply({ ok: true, total: LOG_ROWS.length });
      case 'get_color_variants':    return color ? reply({ ok: true, code: u.searchParams.get('code'), variants: color, count: color.length, truncated: colorTrunc, cap: 750, skippedNoLevel: 0, otherCodes: 0 })
                                      : reply({ ok: false, error: 'Unknown action' }, 400);
      case 'bulk_compare': {
        const results = (rec.body?.items || []).map(it => {
          const v = (color || []).find(x => x.variantId === it.variantId);
          return v ? { variantId: it.variantId, productId: it.productId, ok: true, at: new Date().toISOString(), inventoryItemId: v.inventoryItemId,
                       available: v.available, committed: v.committed, onHand: v.onHand, packed: v._packed || 0, unpacked: 0, orders: 0 }
                   : { variantId: it.variantId, productId: it.productId, ok: false, error: 'مش موجود' };
        });
        return reply({ ok: true, at: new Date().toISOString(), results });
      }
      case 'archive_product':       return reply({ ok: true, allOk: true, results: (rec.body?.productIds || []).map(id => ({ productId: id, status: 'success', already: false, error: null, title: 'CO1', logged: true })) });
      case 'bulk_adjust': {
        const results = (rec.body?.items || []).map(it => {
          const stale = adjustStale.includes(it.variantId);
          return { variantId: it.variantId, sku: it.sku, status: stale ? 'error' : 'success', stale, actions: [], warnings: [], logged: true,
                   error: stale ? 'CHANGE_FROM_QUANTITY_STALE' : null, auditDate: '2026-12-02T10:00:00Z', delta: it.delta, counted: it.counted, expected: it.expected };
        });
        return reply({ ok: true, batchId: rec.body?.batchId, results, counts: {} });
      }
      case 'get_bulk_index': {
        if (bulkDelayMs) {
          // الطلب بيتأخر عن قصد: اختبار «إلغاء» محتاج طلب لسه في الطيران
          const done = new Promise(r => setTimeout(r, bulkDelayMs));
          await done;
        }
        return reply({ ok: true, variants: bulkVariants || [], dupBarcodes: {}, truncated: false });
      }
      default:                      return reply({ ok: false, error: 'Unknown action ' + action }, 404);
    }
  });
  if (session) {
    await ctx.addInitScript(({ secret, sess }) => {
      try {
        sessionStorage.setItem('woc_session', JSON.stringify(sess));
        if (secret) localStorage.setItem('warehouse_ops_worker_secret', secret);
      } catch {}
    }, { secret, sess: { v: 1, username: 'Ahmed_Ibraheem', displayName: 'Ahmed Ibraheem', loginAt: new Date().toISOString() } });
  }
  return { ctx, page, calls, errors };
}
function cors() {
  return { 'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
}
const wait = ms => new Promise(r => setTimeout(r, ms));

{
  const prioExtra=Array.from({length:125},(_,i)=>({...PRIORITIES[0],sku:'Zero / Blue / '+i,variantId:'size'+i,productId:'zero'}));
  const {page,ctx}=await makePage({prioExtra});
  await page.goto(BASE+'/'+PAGE);
  await page.click('#ihtasks');
  await page.waitForSelector('#ihTable tbody tr');
  const sample=await page.locator('#ihTable tbody tr').allTextContents();
  is(sample.length===100 && new Set(sample).size===100,'عينة 100 مقاس مختلف قبل الفلاتر');
  await page.click('#ihwarehouseMap');
  is((await page.innerText('#healthPanel')).includes('1 صفري'),'الموديل الصفري موجود في الدليل');
  await page.click('#ihFreshBtn');
  await page.waitForSelector('.ih-map');
  await page.click('#ihtasks');
  is(sample.join()=== (await page.locator('#ihTable tbody tr').allTextContents()).join(),'العينة ثابتة بعد التحديث');
  await ctx.close();
}

// صحة المخزون — نفس الجلسة ونفس Worker الجرد الوهمي.
for(const opts of [{},{prioTruncated:true},{brokenCursor:true},{workerVersion:'6.13.0'}]){
  const {page,ctx,calls,errors}=await makePage({healthStatus:true,...opts});
  await page.goto(BASE+'/'+PAGE);
  await page.click('#ihrings');
  if(Object.keys(opts).length){
    const alert=await page.locator('#healthPanel [role=alert]').innerText({timeout:5000});
    is(alert.includes(opts.workerVersion?'6.14.0':'ناقصة') && !await page.locator('.ih-stat').count(),'حجب المؤشرات مع النسخة القديمة أو الرد الناقص',alert);
    await page.click('#mainTabAudit');
    is(await page.isVisible('#auditTabContent'),'الجرد الفردي متاح');
  }else{
    await page.waitForSelector('.ih-stat',{timeout:5000});
    is(await page.isVisible('#ihFreshAgo'),'عمر البيانات ظاهر');
    const values=await page.locator('.ih-stat').allTextContents();
    const ring=await page.locator('.ih-stat i').first().evaluate(el=>getComputedStyle(el).backgroundImage);
    is(ring.includes('conic-gradient'),'المتصفح قرأ CSS الحلقات',ring);
    is(await page.inputValue('#healthPanel select')==='30','الدورة الافتراضية 30 يوم');
    is(!(await page.innerText('#healthPanel')).includes('السجل لحد') && !await page.locator('#bulkLoadOverlay.open').count(),'سطر التاريخين اتشال ونافذة التحميل اتقفلت');
    is(values[0].includes('1 من 2') && values[1].includes('1 من 3') && values[1].includes('متاح') && values[1].includes('خارج الدورة'),'مربع ألوان ومربع واحد لمحتاج جرد',values.join(' / '));
    is(!await page.locator('.ih-matrix,.ih-bars').count(),'قسمي عمر الجرد و٨ أسابيع اتشالوا');
    is(values.length>=6 && values[2].includes('0 من 2') && values[3].includes('+2') && values[4].includes('−1') && values[5].includes('3'),'نتيجة آخر جرد بس: مطابقة وزيادة وعجز',values.join(' / '));
    is(!(await page.innerText('#healthPanel')).includes('فرق في آخر') && !(await page.innerText('#healthPanel')).includes('على اليد'),'مفيش «فرق» ولا «على اليد»');
    await page.locator('.ih-status label',{hasText:'Draft'}).locator('input').click();
    is((await page.locator('.ih-stat').first().innerText()).includes('1 من 1'),'فلتر الحالة بيغيّر الأرقام');
    await page.locator('.ih-status label',{hasText:'Draft'}).locator('input').click();
    await page.locator('.ih-result button[title^="عجز"]').click();
    is(await page.locator('#ihTable tbody tr').count()===1,'جزء العجز بيفتح مقاساته');
    await page.click('#ihrings');
    await page.selectOption('#healthPanel select','15');
    await page.click('#ihwarehouseMap');
    await page.click('.ih-map button[onclick*="model"]');
    is(await page.isVisible('#ihTable .et'),'الموديل بيفتح جدول المنتجات');
    await page.click('#ihtasks');
    is((await page.innerText('#healthPanel')).includes('عينة الأسبوع'),'العينة الأسبوعية');
    const sample=await page.locator('#ihTable tbody').innerText();
    await page.selectOption('#healthPanel select:first-of-type >> nth=0','60');
    is(sample===await page.locator('#ihTable tbody').innerText(),'عينة الأسبوع ثابتة مع تغيير الدورة');
    await page.click('#ihsizes');
    is(await page.locator('#ihTable tbody tr').count()===3,'كل المقاسات بما فيها الصفري');
    const logs=calls.filter(c=>c.params?.view==='audit' && c.method==='GET');
    is(logs.length===2 && logs[1].params.afterId==='1' && logs[1].params.to===logs[0].params.to && !calls.some(c=>c.method==='POST'),'تحميل مشترك بحد ثابت ومن غير كتابة');
    await page.click('#ihtasks');
    await page.locator('#ihTable tbody tr',{hasText:PRIORITIES[0].sku}).locator('button').click();
    await page.waitForSelector('#auditTabContent');
    await page.waitForFunction(()=>!!currentVariant);
    await wait(150);
    is(await page.evaluate(()=>!priorityMode.active),'العينة بتفتح الجرد من غير طابور الأولويات');
    const before=calls.filter(c=>c.action==='get_details').length;
    await page.evaluate(()=>loadVariantFromPriority({sku:'missing',variantId:'missing'}));
    is(calls.filter(c=>c.action==='get_details').length===before,'مقاس مش موجود مايفتحش أول نتيجة');
  }
  is(!errors.length,'مفيش أخطاء متصفح في الصحة',errors.join(' / '));
  await ctx.close();
}



// ══════════════════════════════════════════════════════════════
console.log('\n① بلا جلسة → تحويل لـ index.html بـ ?next= وفحص next بيقبل الاسم');
{
  const { ctx, page } = await makePage({ session: false });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForURL(/index\.html\?next=/, { timeout: 5000 }).catch(() => {});
  const u = new URL(page.url());
  is(u.pathname.endsWith('/index.html'), 'اتحوّل للرئيسية', page.url());
  is(u.searchParams.get('next') === PAGE, 'next = اسم الصفحة', u.searchParams.get('next'));
  const accepted = await page.evaluate(n => NEXT_RE.test(n), PAGE);
  is(accepted, 'NEXT_RE بيقبل «Inventory-Audit-Updater.html» (حروف كبيرة وشرطة)');
  const evil = await page.evaluate(() => ['https://evil.example/x.html', '//evil.html', '../a.html', 'a/b.html'].some(n => NEXT_RE.test(n)));
  is(!evil, 'NEXT_RE لسه بيرفض الروابط الخارجية والمسارات');
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n② بجلسة — الهيكل والـ chrome من الـ shell');
{
  const { ctx, page, calls, errors } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('.app-header h1');
  await wait(400);

  is((await page.title()).includes('جرد المخزون'), 'عنوان التاب فيه «جرد المخزون»', await page.title());
  is(await page.locator('.app-header h1').innerText() === 'جرد المخزون', 'عنوان الهيدر');
  is(await page.locator('#loginOverlay, .login-overlay, #idleWarn, #pinZone').count() === 0, 'مفيش شاشة دخول ولا PIN ولا تحذير خمول في الصفحة');
  is(await page.locator('.hbtn-home').count() === 1, 'زرار 🏠 الرئيسية موجود');
  is((await page.locator('.hbtn-home').evaluate(el => el.getAttribute('href'))) === 'index.html', 'زرار الرئيسية بيرجع لـ index.html');
  const userBtn = page.locator('#activeUserBtn');
  is((await userBtn.innerText()).includes('Ahmed Ibraheem') && await userBtn.getAttribute('aria-label') === 'تسجيل الخروج', 'زرار الموظف = اسم + aria-label الخروج');
  const tv = await page.evaluate(() => TOOL_VERSION);
  is((await page.locator('#verBtn').innerText()).includes(tv), 'زرار النسخة بيقول نسخة الهب', tv);
  is((await page.locator('#clLatestVerBadge').innerText()) === tv, 'بادج الـ changelog مطابق لنسخة الهب');
  is(await page.locator('#settingsOverlay').count() === 1 && !(await page.locator('#settingsOverlay').evaluate(e => e.classList.contains('open'))), 'مودال الإعدادات من الـ shell ومش مفتوح لوحده');
  is(await page.locator('#toastContainer').count() === 1, 'حاوية التوست من الـ shell');
  is(await page.locator('.main-tabs-bar .main-tab-btn').count() === 11, '١١ تاب مع صحة المخزون · جرد فردي · جرد لون كامل · جرد جماعي · أولويات المنتجات · أولويات المقاسات · سجل العمليات');
  is((await page.locator('.main-tabs-bar .main-tab-btn').nth(1).getAttribute('id')) === 'mainTabColor', '«جرد لون كامل» التاب التاني (بعد الفردي)');
  is(await page.locator('.inv-hub-card, .inv-back-btn').count() === 0, 'مفيش شاشة اختيار ولا أزرار رجوع (التابات هي التنقل)');
  is(await page.locator('#mainTabAudit.active').count() === 1 && await page.locator('#auditTabContent').isVisible(), 'الجرد الفردي هو التاب الافتراضي');

  // توكنز الهب هي اللي مطبّقة
  const css = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    return { accent: cs.getPropertyValue('--accent').trim(), cmax: getComputedStyle(document.querySelector('.container')).maxWidth,
             bg: getComputedStyle(document.body).backgroundColor, th: cs.getPropertyValue('--th-size').trim(),
             yellow: cs.getPropertyValue('--yellow-light').trim(), redDarker: cs.getPropertyValue('--red-darker').trim() };
  });
  is(css.accent === '#2563eb', '--accent أزرق الهب', css.accent);
  is(css.cmax === '1400px', 'Tier L = 1400px', css.cmax);
  is(css.bg === 'rgb(252, 252, 253)', 'خلفية الهب (--page-bg)', css.bg);
  is(css.th === '12px' && css.yellow === '#fef9c3' && css.redDarker === '#991b1b', 'التوكنز الجديدة (th/yellow/red-darker) معرّفة في الـ shell');
  is(!(await page.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.selectorText === ':root'); } catch { return false; } }) && document.querySelectorAll('style').length && [...document.querySelectorAll('style')].some(s => /:root\s*\{/.test(s.textContent)))), 'مفيش كتلة :root في <style> الصفحة');

  // النداءات
  const cfgCalls = calls.filter(c => c.action === 'get_config');
  is(cfgCalls.length >= 1 && cfgCalls.every(c => c.auth === `Bearer ${SECRET}`), 'get_config اتنادى بسر الهب (warehouse_ops_worker_secret)', JSON.stringify(cfgCalls.map(c => c.auth)));
  is(!calls.some(c => ['check_employee', 'verify_employee', 'register_pin', 'log_logout'].includes(c.action)), 'صفر نداء دخول/خروج على Worker الجرد');
  is(await page.locator('#verStaleBtn').isHidden(), 'Worker 6.14.0 ≥ الحد الأدنى → مفيش تحذير نسخة');

  // localStorage
  const keys = await page.evaluate(() => Object.keys(localStorage));
  is(keys.every(k => k === 'warehouse_ops_worker_secret' || k.startsWith('stockaudit_col_widths_')), 'localStorage: السر + تفضيل عرض الأعمدة بس', keys.join(','));
  is(!keys.includes('stockaudit_worker_secret'), 'المفتاح القديم stockaudit_worker_secret مابقاش موجود');

  // الأخطاء
  is(errors.length === 0, 'صفر أخطاء كونسول/صفحة عند التحميل', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n③ الإعدادات والفحص الذاتي من الـ shell');
{
  const { ctx, page, errors } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#settingsBtn');
  await page.click('#settingsBtn');
  is(await page.locator('#settingsOverlay.open').count() === 1, 'زرار الإعدادات بيفتح المودال');
  is((await page.locator('#settingsOverlay .settings-static').allInnerTexts()).join(' ').includes('inventory-audit-updater-worker'), 'قايمة الـ Workers فيها inventory-audit-updater-worker');
  is((await page.locator('#cfgSecret').inputValue()) === SECRET, 'حقل السر متملّي من مفتاح الهب');
  await page.click('#diagBtn');
  await page.waitForFunction(() => document.getElementById('diagResult')?.innerText.includes('LOCATION_ID'), null, { timeout: 5000 }).catch(() => {});
  const diag = await page.locator('#diagResult').innerText();
  is(diag.includes('جرد المخزون'), 'الفحص الذاتي بيسمّي الأداة بالاسم', diag.slice(0, 120));
  is(diag.includes('❌') && diag.includes('LOCATION_ID'), 'الفحص الفاشل ظاهر ❌');
  is(!diag.includes(SECRET), 'الفحص مابيعرضش قيمة السر');
  await page.click('#settingsOverlay .btn-modal-cancel');
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n④ حارس نسخة الـ Worker (الاتجاهين) وغياب السر');
{
  const old = await makePage({ workerVersion: '6.0.0' });
  await old.page.goto(`${BASE}/${PAGE}`);
  await old.page.waitForSelector('#verStaleBtn', { state: 'attached' });
  await old.page.waitForFunction(() => document.getElementById('verStaleBtn').style.display !== 'none', null, { timeout: 5000 }).catch(() => {});
  is(await old.page.locator('#verStaleBtn').isVisible(), 'Worker 6.0.0 < 6.14.0 → تحذير «نسخة قديمة» ظاهر');
  await old.page.click('#verStaleBtn');
  await wait(200);
  const toast = await old.page.locator('#toastContainer').innerText();
  is(toast.includes('جرد المخزون'), 'رسالة التحذير بتسمّي الأداة', toast);
  is(toast.includes('6.14.0'), 'والرسالة بتذكر الحد الأدنى 6.14.0', toast);
  await old.ctx.close();
  // Worker 6.2.2 (كان كافي قبل v1.85.0) → دلوقتي تحذير
  const mid = await makePage({ workerVersion: '6.2.2' });
  await mid.page.goto(`${BASE}/${PAGE}`);
  await mid.page.waitForFunction(() => document.getElementById('verStaleBtn')?.style.display !== 'none', null, { timeout: 5000 }).catch(() => {});
  is(await mid.page.locator('#verStaleBtn').isVisible(), 'Worker 6.2.2 < 6.14.0 → تحذير');
  await mid.ctx.close();

  const nosec = await makePage({ secret: '' });
  await nosec.page.goto(`${BASE}/${PAGE}`);
  await nosec.page.waitForSelector('.app-header h1');
  await wait(500);
  is(await nosec.page.locator('#settingsOverlay.open').count() === 0, 'بلا سر: المودال مايفتحش لوحده');
  is(nosec.calls.length === 0, 'بلا سر: صفر نداء للـ Worker', String(nosec.calls.length));
  await nosec.ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑤ أولويات المقاسات — الجدول بيتملّى وبيحمّل الصنف');
{
  const { ctx, page, calls, errors } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabPriority');
  await page.click('#mainTabPriority');
  await page.waitForSelector('#priorityBody .priority-row', { timeout: 5000 });
  is(await page.locator('#priorityBody .priority-row').count() === PRIORITIES.length, 'صفوف الأولويات == اللي رجع من الـ Worker');
  is(calls.some(c => c.action === 'get_audit_priorities'), 'اتنادى get_audit_priorities');
  // P2 chip: color قراية فعلية (مش token)
  const p2 = await page.evaluate(() => {
    const d = document.createElement('span'); d.className = 'priority-badge priority-badge-p2'; document.body.appendChild(d);
    const c = getComputedStyle(d).color; d.remove(); return c;
  });
  is(p2 === 'rgb(154, 52, 18)', 'شارة P2 على --orange-dark (تباين)', p2);
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑥ الجرد الفردي — سكان باركود → «الجرد مظبوط» والموظف في جسم الكتابة');
{
  const { ctx, page, calls, errors } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#entryInput');
  await page.fill('#entryInput', '12345678');
  await page.press('#entryInput', 'Enter');
  await page.waitForSelector('#results.visible', { timeout: 5000 });
  const lk = calls.find(c => c.action === 'lookup_barcode');
  is(lk && lk.params.barcode === '12345678', 'lookup_barcode اتنادى بالباركود');
  is((await page.locator('#productSkuDisplay').innerText()).includes('AA1'), 'كارت المنتج اتعرض');
  // الباركود → get_details بيحسب currentShelfQty
  await page.waitForFunction(() => document.getElementById('qtyShelf').textContent.trim() !== '—', null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { if (currentShelfQty == null) currentShelfQty = 6; });   // لو الحساب مشروط بحاجة تانية
  await page.click('#btnAuditOk');
  await page.waitForSelector('#confirmOverlay.open', { timeout: 3000 });
  await page.click('#confirmOkBtn');
  await page.waitForFunction(() => true);
  await wait(400);
  const w = calls.find(c => c.action === 'set_audit_date');
  is(!!w && w.method === 'POST', 'set_audit_date اتنادى POST');
  is(w?.body?.employee === 'Ahmed_Ibraheem', 'employee في الجسم = اسم المستخدم من جلسة الهب', JSON.stringify(w?.body));
  is(w?.auth === `Bearer ${SECRET}`, 'الكتابة بسر الهب');
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑦ تاب السجل — فلتر الموظف بيتملّى من get_employees (كان أثر جانبي لشاشة الدخول)');
{
  const { ctx, page, calls, errors } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabLog');
  is(!calls.some(c => c.action === 'get_employees'), 'قبل فتح السجل: صفر get_employees');
  await page.click('#mainTabLog');
  await page.waitForSelector('[data-et-id="audit-log"] tbody tr:not(.et-state) td', { timeout: 5000 });
  await wait(400);
  is(calls.some(c => c.action === 'get_logs') && calls.some(c => c.action === 'get_logs_count'), 'اتنادى get_logs و get_logs_count');
  is(calls.some(c => c.action === 'get_employees'), 'اتنادى get_employees لفلتر الموظف');
  const emp = await page.evaluate(() => EcoTable.instances.find(t => t.id === 'audit-log').items('emp').map(o => o.label));
  is(emp.length === 2 && emp.includes('Abo Selim'), 'فلتر الموظف (EcoTable) اتملّى بأسماء العرض', emp.join(','));
  is(await page.locator('[data-et-id="audit-log"] tbody tr').count() === LOG_ROWS.length, 'صفوف السجل == اللي رجع');
  is(await page.locator('#mainTabLog.active').count() === 1, 'تاب السجل active');
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑧ الجرد الجماعي — إلغاء تحميل الباركودات (cancelSignal في ecoApi)');
{
  const { ctx, page, calls, errors } = await makePage({ bulkDelayMs: 4000 });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabBulk');
  await page.click('#mainTabBulk');
  await page.waitForSelector('#bulkLoadOverlay.open', { timeout: 3000 });
  is(calls.some(c => c.action === 'get_bulk_index'), 'فتح التاب بدأ تحميل الفهرس');
  await page.click('#bulkLoadCancelBtn');
  await page.waitForFunction(() => !document.getElementById('bulkLoadOverlay').classList.contains('open'), null, { timeout: 3000 });
  ok('نافذة التحميل اتقفلت بعد «إلغاء»');
  const toast = await page.locator('#toastContainer').innerText();
  is(toast.includes('اتلغى تحميل الباركودات'), 'توست «اتلغى» (e.cancelled اتمرّر من الـ shell)', toast);
  is(await page.evaluate(() => bulkIndex === null || bulkIndex === undefined), 'مفيش فهرس اتحمّل');
  is(!errors.some(e => /Uncaught|TypeError|ReferenceError/.test(e)), 'صفر أخطاء JS', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑨ حراس الخروج — جلسة جماعية فيها مسحات / دفعة بتتنفّذ');
{
  const { ctx, page, errors } = await makePage();
  let dialogs = 0, acceptNext = false;
  page.removeAllListeners('dialog');
  page.on('dialog', d => { dialogs++; acceptNext ? d.accept() : d.dismiss(); });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('.app-header h1');
  is(await page.evaluate(() => onBeforeLogout()) === true, 'بلا مسحات: الخروج مسموح من غير سؤال');
  is(dialogs === 0, 'صفر سؤال');
  await page.evaluate(() => { bulkScans.set('v1', { scanned: 3, manual: 0 }); });
  const stay = await page.evaluate(() => onBeforeLogout());
  is(stay === false && dialogs === 1, 'مسحات ما اتنفّذتش: بيسأل، والرفض بيوقّف الخروج');
  acceptNext = true;
  const leave = await page.evaluate(() => onBeforeLogout());
  is(leave === true && dialogs === 2, 'القبول بيسمح بالخروج');
  await page.evaluate(() => { isUpdatingBulk = true; });
  const before = dialogs;
  const blocked = await page.evaluate(() => onBeforeLogout());
  is(blocked === false && dialogs === before, 'أثناء تنفيذ دفعة: الخروج ممنوع بلا سؤال');
  await page.evaluate(() => { isUpdatingBulk = false; });
  // زرار الخروج الفعلي مربوط بالخطّاف
  await page.evaluate(() => { bulkScans.set('v1', { scanned: 1, manual: 0 }); });
  acceptNext = false;
  await page.click('#activeUserBtn');
  await wait(300);
  is(page.url().includes(PAGE) && await page.evaluate(() => !!sessionStorage.getItem('woc_session')), 'ضغطة ✕ مع مسحات + رفض: الجلسة لسه موجودة والصفحة هي هي');
  // «🏠 الرئيسية» = `location.href` في الـ shell (مفيش خطّاف) → المتصفح هو اللي بيسأل (beforeunload)
  let bu = null;
  page.removeAllListeners('dialog');
  page.on('dialog', d => { if (d.type() === 'beforeunload') bu = d.type(); d.dismiss().catch(() => {}); });
  await page.click('body');                       // beforeunload بيحتاج تفاعل سابق من الموظف
  await page.click('.hbtn-home');
  await wait(500);
  is(bu === 'beforeunload' && page.url().includes(PAGE), '«🏠 الرئيسية» مع مسحات: المتصفح بيسأل (beforeunload) والرفض بيسيبه في الصفحة', `dialog=${bu} url=${page.url()}`);
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑩ نغمة alarm (الصفحة بتنادي playBeep(\'alarm\') على باركود مجهول/متكرر)');
{
  const { ctx, page } = await makePage();
  await ctx.addInitScript(() => {
    window.__osc = [];
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const orig = A.prototype.createOscillator;
    A.prototype.createOscillator = function () { const o = orig.call(this); window.__osc.push(o); return o; };
  });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('.app-header h1');
  await page.evaluate(() => { __osc.length = 0; playBeep('alarm'); });
  const n = await page.evaluate(() => __osc.length);
  const types = await page.evaluate(() => __osc.map(o => o.type));
  is(n === 3 && types.every(t => t === 'square'), 'alarm = ثلاث دقّات مربّعة', `${n} / ${types}`);
  await page.evaluate(() => { __osc.length = 0; playBeep('error'); });
  is(await page.evaluate(() => __osc.length) === 1, 'error لسه نغمة واحدة (ما اتأثرتش)');
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑪ الرئيسية — المربع والرابط');
{
  const { ctx, page } = await makePage();
  await page.goto(`${BASE}/index.html`);
  await page.waitForSelector('.eco-tool', { state: 'attached' });
  // الأقسام بتفتح مطوية افتراضيًا (06-12-2026) — افتح «أخرى» قبل الضغط
  // الضغط على العنوان نفسه: نص الهيدر المطوي فيه بلاطات روابط
  await page.locator('#secOther .eco-home-sec-title').click();
  const tile = page.locator(`a.eco-tool[href="${PAGE}"]`);
  is(await tile.count() === 1, 'مربع «جرد المخزون» موجود في الرئيسية');
  is((await tile.innerText()).includes('جرد المخزون'), 'اسم المربع');
  is(await page.locator('.eco-home-sec', { hasText: 'أخرى' }).locator(`a.eco-tool[href="${PAGE}"]`).count() === 1, 'المربع في قسم «أخرى»');
  await tile.click();
  await page.waitForURL(`**/${PAGE}`, { timeout: 5000 });
  ok('الضغط بيفتح الصفحة بالجلسة (من غير دخول تاني)');
  await page.waitForSelector('.app-header h1');
  is(await page.locator('.app-header h1').innerText() === 'جرد المخزون', 'الصفحة اتفتحت');
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑫ تنسيق التصدير = الـ core (قرار أحمد 22-10-2026)');
{
  const { ctx, page } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('.app-header h1');
  const r = await page.evaluate(() => ({
    d: formatDateForExport('2026-10-22T10:00:00Z'),
    t: formatTimeForExport('2026-10-22T10:30:00Z'),
    e: formatDateForExport(null), et: formatTimeForExport(''),
    local: /function\s+formatDateForExport/.test([...document.scripts].map(x => x.textContent).join('\n')),
  }));
  is(r.d === '22-10-2026', 'التاريخ DD-MM-YYYY زي الـ core', r.d);
  is(/^\d{2}:\d{2} (صباحاً|مساءً)$/.test(r.t), 'الوقت hh:mm صباحاً/مساءً', r.t);
  is(r.e === '' && r.et === '', 'الفاضي = خانة فاضية مش «—»');
  is(!r.local, 'مفيش نسخة محلية بتغلب الـ core في الصفحة');
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑬ فلاتر الجداول — محرّك واحد بس (v1.76.0) + تنبيه تقصّ الأولويات');
{
  const { ctx, page } = await makePage({ prioTruncated: true });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabPriority');
  await page.click('#mainTabPriority');
  await page.waitForSelector('#priorityBody .priority-row', { timeout: 5000 });
  // ① مفيش حقن من المكوّن العام (ecoTablesAuto) على الجدولين اللي ليهم محرّك الصفحة (§TBL-JS) — السجل على EcoTable من v1.119.0
  const r = await page.evaluate(() => Object.fromEntries(['prioTbl', 'bulkTbl'].map(id => {
    const t = document.getElementById(id);
    return [id, { notable: t.hasAttribute('data-eco-notable'), eco: t.querySelectorAll('.eco-hf,.eco-rz').length, own: t.querySelectorAll('.th-flt').length }];
  })));
  for (const id of ['prioTbl', 'bulkTbl']) {
    is(r[id].notable && r[id].eco === 0, `${id}: مفيش أزرار فلتر من المكوّن العام (eco-hf/eco-rz)`, JSON.stringify(r[id]));
    is(r[id].own > 0, `${id}: فلاتر المحرّك الأصلي موجودة`, JSON.stringify(r[id]));
  }
  // …والسجل (EcoTable): نفس البندين — مستثنى من المكوّن العام وفلاتره من المحرّك نفسه
  const lg = await page.evaluate(() => { const t = document.querySelector('[data-et-id="audit-log"] table');
    return t && { notable: t.hasAttribute('data-eco-notable'), eco: t.querySelectorAll('.eco-hf,.eco-rz').length, own: t.querySelectorAll('.et-th-flt').length }; });
  is(!!lg && lg.notable && lg.eco === 0, 'audit-log: مفيش أزرار فلتر من المكوّن العام (eco-hf/eco-rz)', JSON.stringify(lg));
  is(!!lg && lg.own > 0, 'audit-log: فلاتر EcoTable موجودة', JSON.stringify(lg));
  // ② تنبيه الاقتصاص ظاهر وفيه السقف
  const w = await page.evaluate(() => { const b = document.getElementById('priorityTruncWarn'); return { shown: b.style.display !== 'none', txt: b.textContent }; });
  is(w.shown && w.txt.includes('10,000'), 'تنبيه «القايمة اتقصّت» ظاهر وفيه السقف', w.txt);
  await ctx.close();
}
{
  const { ctx, page } = await makePage();   // من غير تقصّ
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabPriority');
  await page.click('#mainTabPriority');
  await page.waitForSelector('#priorityBody .priority-row', { timeout: 5000 });
  const shown = await page.evaluate(() => document.getElementById('priorityTruncWarn').style.display !== 'none');
  is(!shown, 'مفيش تنبيه لما القايمة كاملة');
  await ctx.close();
}


// ══════════════════════════════════════════════════════════════
console.log('\n⑭ التابات الأربعة + مربع الإدخال الموحّد + كارت الصنف + لوحة العد + نافذة الأوردرات غير المغلّفة');
const ORDER_UNPACKED = { id: 'gid://shopify/Order/9001', orderId: 9001, name: '#9001', createdAt: '2026-11-20T10:00:00Z', packedBy: null, orderStage: 'S1', items: [{ unfulfilledQuantity: 1 }] };
const ORDER_PACKED = { ...ORDER_UNPACKED, packedBy: 'Mona' };
{
  const { ctx, page, calls, errors } = await makePage();
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#entryInput');
  // التابات
  await page.click('#mainTabBulk');
  is(await page.locator('#bulkTabContent').isVisible() && !(await page.locator('#auditTabContent').isVisible()) && await page.locator('#mainTabBulk.active').count() === 1, 'جرد جماعي: بيتفتح بضغطة واحدة والفردي بيتقفل');
  await page.click('#mainTabLog'); await page.click('#mainTabAudit');
  is(await page.locator('#auditTabContent').isVisible() && await page.locator('#mainTabLog.active').count() === 0, 'الرجوع للجرد الفردي من غير زرار رجوع');
  // آخر تاب في الجلسة
  await page.click('#mainTabPriority'); await page.reload(); await page.waitForSelector('#mainTabPriority');
  is(await page.locator('#mainTabPriority.active').count() === 1, 'فتح على آخر تاب (أولويات) بعد الريفريش');
  await page.click('#mainTabBulk'); await page.reload(); await page.waitForSelector('#mainTabPriority');
  is(await page.locator('#mainTabAudit.active').count() === 1, 'الجرد الجماعي مابيتفتحش لوحده بعد الريفريش');
  // مربع الإدخال
  await page.click('#mainTabAudit');
  await page.fill('#entryInput', '12345'); await page.press('#entryInput', 'Enter');
  is((await page.locator('#entryFails').innerText()).includes('5 خانة') && !calls.some(c => c.action === 'lookup_barcode'), 'رقم بطول غلط ← صندوق أحمر وصفر نداء للـ Worker');
  await page.fill('#entryInput', ''); await page.type('#entryInput', '١٢٣٤٥٦٧٨');
  is(await page.inputValue('#entryInput') === '12345678', 'الأرقام العربي بتتحوّل إنجليزي لحظيًا');
  await wait(2200);
  is(!calls.some(c => c.action === 'lookup_barcode'), 'مفيش بحث تلقائي بالمؤقّت — Enter بس');
  await page.fill('#entryInput', ''); await page.type('#entryInput', 'AA1');
  is(await page.locator('#entryChip-sku.is-on .entry-chip-auto').count() === 1, 'الـ chip اتحوّل تلقائيًا لـ SKU وعليه بادج «تلقائي»');
  await page.fill('#entryInput', ''); await page.type('#entryInput', '12345678'); await page.press('#entryInput', 'Enter');
  await page.waitForSelector('#results.visible', { timeout: 5000 });
  is(await page.inputValue('#entryInput') === '', 'المربع اتفضّى بعد التحميل');
  is(await page.locator('#entryChip-barcode.is-on').count() === 1, 'الـ chip بيتبع النوع (باركود)');
  // كارت الصنف
  is((await page.locator('#productSizeVal').innerText()).trim() === '41', 'المقاس ظاهر 41 في المربع');
  const lnk = await page.locator('#productSkuLink').getAttribute('href');
  // v1.119.0 — قاعدة #20 (html-builder v10.7.0): صفحة المقاس بقت `/products/<p>?variantId=<v>`
  is(/\/products\/2001\?variantId=1001$/.test(lnk || ''), 'الـ SKU نفسه لينك لصفحة المتغيّر', lnk);
  is(await page.locator('a.nav-link-btn:has-text("صفحة الـ SKU")').count() === 0, 'زرار «صفحة الـ SKU» اتشال');
  is((await page.locator('#refreshBtn').innerText()).includes('تحديث') && (await page.locator('#historyLink').innerText()).includes('سجل حركة المخزون'), 'أسماء الأزرار: تحديث · سجل حركة المخزون');
  is(await page.locator('.eq-row .stat-card').count() === 5 && (await page.locator('.eq-row').innerText()).includes('إجمالي المخزن'), 'خمس مربعات للأرقام (On Hand زيهم) بتوضيحها العربي');
  is(await page.locator('#warningBanner').count() === 0, 'بانر التحذير الكبير اتشال');
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}
{
  const { ctx, page, calls } = await makePage({ orders: [ORDER_UNPACKED] });
  await page.goto(`${BASE}/${PAGE}`);
  await page.fill('#entryInput', '12345678'); await page.press('#entryInput', 'Enter');
  await page.waitForFunction(() => currentShelfQty != null, null, { timeout: 5000 });
  is(await page.locator('#ordersBodyWrap.collapsed').count() === 0, 'الأوردرات مفتوحة تلقائيًا (≤ 5)');
  is((await page.locator('#qtyPacked').innerText()).trim() === '0', 'Packed = 0');
  await page.click('#btnStartScanCount');
  await page.waitForSelector('#scanCountPanel.visible');
  is(await page.locator('#btnAuditOk').isDisabled(), 'أزرار البداية بتتعطّل وقت العد');
  for (let i = 0; i < 6; i++) await page.evaluate(() => processScanCountValue('12345678'));
  is((await page.locator('#btnCountFinal').innerText()).includes('سجّل الجرد مظبوط') && (await page.locator('#countDiff').innerText()).includes('مطابق'), 'العدد مطابق ← الزرار «سجّل الجرد مظبوط»');
  await page.click('button:has-text("إعادة العد")');
  is((await page.locator('#scanCountTotal').innerText()).trim() === '0' && await page.locator('#scanCountPanel.visible').count() === 1, 'إعادة العد بتصفّر وتفضل في اللوحة');
  for (let i = 0; i < 5; i++) await page.evaluate(() => processScanCountValue('12345678'));
  is((await page.locator('#btnCountFinal').innerText()).includes('تعديل الكمية بـ −1'), 'فيه فرق ← الزرار «تعديل الكمية بـ −1»');
  is((await page.locator('#countNotes').inputValue()).includes('عدد بالسكانر: 5'), 'الملاحظة اتكتبت تلقائيًا');
  await page.click('#btnCountFinal');
  await page.waitForSelector('#unpackedOverlay.open', { timeout: 3000 });
  const wtxt = await page.locator('#unpackedOverlay').innerText();
  is(wtxt.includes('خد بالك') && wtxt.includes('طاولة التغليف') && wtxt.includes('#9001'), 'نافذة التحذير: النص وأرقام الأوردرات');
  is(await page.locator('#confirmOverlay.open').count() === 0, 'نافذة التأكيد مابتظهرش قبل التحذير');
  await page.click('#unpackedNo');
  is(await page.locator('#unpackedOverlay.open').count() === 0 && !calls.some(c => c.action === 'adjust_inventory'), '«رجوع» بيلغي من غير كتابة');
  await page.click('#btnCountFinal'); await page.waitForSelector('#unpackedOverlay.open');
  await page.click('#unpackedOk');
  await page.waitForSelector('#confirmOverlay.open', { timeout: 3000 });
  await page.click('#confirmOkBtn'); await wait(500);
  const adj = calls.find(c => c.action === 'adjust_inventory');
  is(adj?.body?.delta === -1 && String(adj?.body?.notes || '').includes('عدد بالسكانر'), 'adjust_inventory بالفرق −1 والملاحظة', JSON.stringify(adj?.body));
  is(await page.locator('#scanCountPanel.visible').count() === 0, 'لوحة العد اتقفلت بعد النجاح');
  await ctx.close();
}
{
  const { ctx, page } = await makePage({ orders: [ORDER_PACKED] });
  await page.goto(`${BASE}/${PAGE}`);
  await page.fill('#entryInput', '12345678'); await page.press('#entryInput', 'Enter');
  await page.waitForFunction(() => currentShelfQty != null, null, { timeout: 5000 });
  await page.click('#btnWantAdjust');
  is(await page.locator('#adjustPanel.visible').count() === 1 && await page.locator('#adjustPanel button:has-text("رجوع")').count() === 1, 'التعديل اليدوي فيه زرار رجوع');
  await page.click('#adjustPanel .delta-btn:not(.minus)');
  await page.click('#btnApplyAdjust');
  await page.waitForSelector('#confirmOverlay.open', { timeout: 3000 });
  is(await page.locator('#unpackedOverlay.open').count() === 0, 'كله اتغلّف (Committed − Packed = 0) ← مفيش نافذة تحذير');
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑮ أولويات: عمود «إجراءات» · نافذتا التأكيد · صور البحث · ترتيب الأزرار (v1.80.0)');
{
  const IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#cbd5e1"/><path d="M15 80 L45 45 L70 70 L90 40 L108 80Z" fill="#475569"/></svg>');
  const saved = VARIANT.product.featuredImage;
  VARIANT.product.featuredImage = { url: IMG, altText: '' };
  const SHOTS = process.env.SHOTS;                       // مجلد لقطات اختياري
  const shot = async (page, name) => { if (SHOTS) await wait(700), await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const { ctx, page, calls, errors } = await makePage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await ctx.route(url => url.hostname === 'admin.shopify.com', r => r.fulfill({ status: 200, headers: { 'Content-Type': 'text/html' }, body: 'shopify' }));
  await page.goto(`${BASE}/${PAGE}`);
  await page.click('#mainTabPriority');
  await page.waitForSelector('#priorityBody .priority-row', { timeout: 5000 });
  await shot(page, '1-priorities');
  is(await page.locator('#prioHeadRow th').count() === 6, 'الجدول 6 أعمدة');
  is((await page.locator('#prioHeadRow th').last().innerText()).trim() === 'إجراءات', 'آخر عمود = إجراءات');
  const row = page.locator('#priorityBody .priority-row').first();
  is(await row.locator('.prio-act').count() === 3, '٣ أزرار في الصف (فردي + لون كامل + سجل الحركة)');
  is(await row.locator('button:has-text("جرد جماعي")').count() === 0 && await row.locator('.prio-act:has-text("داشبورد")').count() === 0, 'زرارا الجماعي والداشبورد اتشالوا');
  const href = await row.locator('a.priority-sku').getAttribute('href');
  is(/\/products\/2001\?variantId=1001$/.test(href || ''), 'الـ SKU نفسه لينك لصفحة المقاس على شوبيفاي', href);
  // نسخ الـ SKU
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await row.locator('.prio-copy').click();
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  is(clip === null || clip === 'AA1 / Black / 41', 'زرار النسخ بينسخ الـ SKU', String(clip));
  is(await row.locator('.prio-copy.is-ok').count() === 1, 'زرار النسخ بيأكد بعلامة ✓');
  // الضغط على الصف نفسه ما بقاش بيفتح الجرد الفردي
  await row.locator('td').nth(2).click();
  is(await page.locator('#auditTabContent').isHidden(), 'الضغط على الصف لا يفتح الجرد الفردي');
  // سجل الحركة: بيفتح نافذة ويوجّهها لتاريخ المخزون
  const popup = page.waitForEvent('popup', { timeout: 5000 });
  await row.locator('button:has-text("سجل حركة المخزون")').click();
  const pw = await popup;
  await pw.waitForURL(/inventory_history/, { timeout: 5000 }).catch(() => {});
  is(/products\/inventory\/3001\/inventory_history/.test(pw.url()), 'سجل الحركة بيفتح inventory_history للصنف', pw.url());
  await pw.close().catch(() => {});
  // جرد فردي
  await row.locator('button:has-text("جرد فردي")').click();
  await page.waitForSelector('#results.visible', { timeout: 5000 });
  is(await page.locator('#auditTabContent').isVisible() && /AA1/.test(await page.locator('#productSkuDisplay').innerText()), 'زرار جرد فردي يحمّل الصنف في تاب الفردي');
  // نافذة «الجرد مظبوط»
  await page.click('#btnAuditOk');
  await page.waitForSelector('#confirmOverlay.open');
  const body = page.locator('#confirmBody');
  is(await body.locator('img.cf-img').count() === 1, 'صورة المنتج في النافذة');
  is((await body.locator('.cf-sku').innerText()).trim() === 'AA1 / Black / 41', 'SKU تحت الصورة');
  is((await body.locator('.cf-size').innerText()).trim() === '41', 'المقاس في بادج');
  const txt = await body.innerText();
  is(!/المنتج|سيتم تسجيل/.test(txt), 'اسم المنتج وجملة التسجيل اتشالوا');
  is(/👤\s*Ahmed Ibraheem/.test(txt), 'الموظف مع 👤');
  is(await body.locator('.cf-shelf-num').count() === 1, 'بادج عدد القطع على الرف');
  is(await page.locator('#confirmCancelBtn.cancel-red').count() === 1, 'زرار الإلغاء بثيم أحمر');
  await shot(page, '2-confirm');
  await page.click('#confirmCancelBtn');
  // قايمة البحث بالصور
  await page.fill('#entryInput', 'aa1 black');
  await page.waitForSelector('#entryDropdown .dropdown-item, .dropdown-item', { timeout: 5000 });
  is(await page.locator('.dropdown-item img.item-thumb').count() >= 1, 'صورة المنتج في نتائج البحث');
  await shot(page, '3-search');
  // ترتيب الأزرار وأسماؤها
  await page.keyboard.press('Escape');
  const ids = await page.$$eval('.audit-q-btns button', bs => bs.map(b => b.id));
  is(ids.join() === 'btnAuditOk,btnWantAdjust,btnStartScanCount', 'ترتيب الأزرار: مظبوط · تعديل العدد · العد بالسكانر', ids.join());
  is((await page.locator('#btnWantAdjust').innerText()).includes('تعديل العدد'), 'زرار «تعديل العدد»');
  is(await page.locator('#btnStartScanCount svg').count() === 1 && !(await page.locator('#btnStartScanCount').innerText()).includes('📷'), 'أيقونة السكانر SVG بدل 📷');
  if (SHOTS) { await wait(500); await page.locator('.audit-q-btns').screenshot({ path: path.join(SHOTS, '5-buttons.png') }); }
  // نافذة تأكيد تعديل الكمية بتصميم نافذة الجرد
  await page.click('#btnWantAdjust');
  await page.click('#adjustPanel .delta-btn:not(.minus)');
  await page.click('#btnApplyAdjust');
  await page.waitForSelector('#confirmOverlay.open');
  const ab = page.locator('#confirmBody');
  is(await ab.locator('img.cf-img').count() === 1 && (await ab.locator('.cf-sku').innerText()).trim() === 'AA1 / Black / 41' && (await ab.locator('.cf-size').innerText()).trim() === '41', 'نافذة التعديل: صورة + SKU + مقاس');
  is(await ab.locator('.cf-cell').count() === 3 && await ab.locator('.cf-cell-new').count() === 1, 'نافذة التعديل: الحالي · التعديل · الجديد');
  is(/👤\s*Ahmed Ibraheem/.test(await ab.innerText()), 'نافذة التعديل: الموظف مع 👤');
  is(await page.locator('#confirmCancelBtn.cancel-red').count() === 1, 'نافذة التعديل: الإلغاء أحمر');
  await shot(page, '4-adjust-confirm');
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  VARIANT.product.featuredImage = saved;
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑯ كارت المنتج · باقي المقاسات · جدول الأوردرات · توست وصوت (v1.82.0)');
const ORDER_FULL = { ...ORDER_PACKED, name: '#9002', orderId: 9002, packingDateTime: '2026-11-26T09:24:18Z', s1Status: 'Ready', s2Status: null, courier: 'Abo Yassin', whereaboutsS1: 'Warehouse', whereaboutsS2: null };
const ORDER_ODD  = { ...ORDER_UNPACKED, name: '#9003', orderId: 9003, s1Status: 'New Order', s2Status: 'Printed', courier: 'Bosta', whereaboutsS1: null, whereaboutsS2: null };
{
  const { ctx, page, calls, errors } = await makePage({ siblings: true, orders: [ORDER_FULL, ORDER_ODD] });
  await ctx.addInitScript(() => {
    window.__osc = [];
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const orig = A.prototype.createOscillator;
    A.prototype.createOscillator = function () { const o = orig.call(this); window.__osc.push(o); return o; };
  });
  await page.goto(`${BASE}/${PAGE}`);
  await page.fill('#entryInput', '12345678'); await page.press('#entryInput', 'Enter');
  await page.waitForFunction(() => currentShelfQty != null, null, { timeout: 5000 });
  // ── كارت المنتج
  const g = async sel => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: r.x, y: r.y, b: r.bottom }; });
  const img = await g('#productImgWrap'), box = await g('#productSizeBox'), sku = await g('#productSkuLink');
  is(img.w >= 90 && img.w === img.h, 'الصورة أكبر (≈١٫٥×) ومربعة', JSON.stringify(img));
  is(box.w === img.w && box.h === img.h && Math.abs(box.y - img.y) < 2, 'مربع المقاس بنفس حجم الصورة وجنبها', JSON.stringify({ img, box }));
  is(Math.abs(img.x - (box.x + box.w)) < 20 || Math.abs(box.x - (img.x + img.w)) < 20, 'مربع المقاس لازق في الصورة');
  is(sku.y >= img.b - 1, 'الـ SKU تحت الصورة', JSON.stringify({ img, sku }));
  is(await page.locator('#sizesBtn').count() === 1 && (await page.locator('#sizesBtn').innerText()).includes('جرد اللون بالكامل'), 'زرار «🎨 جرد اللون بالكامل» (بدل باقي مقاسات المنتج)');
  const sb = await g('#sizesBtn');
  is(Math.abs(sb.y - box.y) < 130 && sb.x < box.x, 'الزرار بجانب المقاس');
  const brand = await g('#productBrand'), hist = await g('#historyLink'), ref = await g('#refreshBtn');
  const stb = await g('#productStatusBox'), brb = await g('#productBrandBox');
  is(Math.abs(stb.w - box.w) < 2 && Math.abs(stb.h - box.h) < 2, 'مربع الحالة بنفس مقاس مربع المقاس', JSON.stringify({ stb, box }));
  is(Math.abs(brb.y - box.y) < 4 && Math.abs(stb.y - box.y) < 4 && brb.h === box.h, 'البراند والحالة والمقاس في صف واحد بنفس الارتفاع', JSON.stringify({ brb, stb, box }));
  is((await page.locator('#productBrand').innerText()).length > 1 && (await page.locator('#productStatus').innerText()).length > 1, 'قيمة البراند والحالة متعبّية');
  const col = id => page.locator(id).evaluate(e => getComputedStyle(e).backgroundColor);
  is(await col('#refreshBtn') !== await col('#historyLink'), 'لون «تحديث» مميّز عن «سجل حركة المخزون»');
  if (process.env.SHOTS) { await page.setViewportSize({ width: 1300, height: 700 }); await wait(800); await page.screenshot({ path: path.join(process.env.SHOTS, '6-product-card.png') }); }
  // ── جدول الأوردرات
  is(await page.locator('#ordersBodyWrap.collapsed').count() === 0, 'فيه أوردرات ← الجدول مفتوح تلقائيًا');
  const heads = await page.$$eval('.orders-table th', hs => hs.map(h => h.textContent.trim()));
  for (const h of ['تاريخ التغليف', 'وقت التغليف', 'حالة S1', 'حالة S2', 'المندوب', 'مكان شحنة S1', 'مكان شحنة S2']) is(heads.includes(h), 'عمود «' + h + '»');
  is(await page.locator('.orders-table .summary-row').count() === 0 && !(await page.locator('#ordersBody').innerText()).includes('الإجمالي ('), 'سطر الإجمالي اتحذف');
  const rows = page.locator('.orders-table tbody tr');
  const r1 = await rows.nth(0).locator('td').allInnerTexts(), r2 = await rows.nth(1).locator('td').allInnerTexts();
  is(r1.length === heads.length && r2.length === heads.length, 'خلايا الصف = أعمدة الهيدر');
  is(/26\/11\/2026/.test(r1[2]) && /11:24|١١:٢٤|11:24/.test(r1[3]), 'تاريخ ووقت التغليف بتوقيت القاهرة', r1[2] + ' | ' + r1[3]);
  is(r1[7].includes('Ready') && r1[8].trim() === '—' && r1[9].includes('Abo Yassin') && r1[10].includes('في المخزن') && r1[11].trim() === '—', 'S1=Ready · S2 فاضي · المندوب · مكان S1 في المخزن', r1.slice(7).join(' | '));
  is(r2[7].includes('New Order') && r2[7].includes('⏳'), 'حالة عابرة (New Order) معاها عمر', r2[7]);
  is(r2[8].includes('⚠') && r2[8].includes('Printed'), 'قيمة S2 مش في الـ choices ← معلّمة ⚠ بدون تحريك', r2[8]);
  is(r2[9].includes('Bosta') && r2[10].includes('غير مسجّل') && !r2[10].includes('في المخزن') && !r2[10].includes('خارج النطاق'), 'مندوب Bosta: مفيش معاملة خاصة — مكان الشحنة الفاضي «غير مسجّل»', r2[9] + ' | ' + r2[10]);
  // ── مفيش أوردرات ← مطوي
  const m = await makePage({ orders: [] });
  await m.page.goto(`${BASE}/${PAGE}`);
  await m.page.fill('#entryInput', '12345678'); await m.page.press('#entryInput', 'Enter');
  await m.page.waitForFunction(() => currentShelfQty != null, null, { timeout: 5000 });
  is(await m.page.locator('#ordersBodyWrap.collapsed').count() === 1 && (await m.page.locator('#ordersCountBadge').innerText()).trim() === '0', 'صفر أوردرات ← الجدول مطوي تلقائيًا');
  await m.ctx.close();
  // ── Worker قديم (من غير الحقول الجديدة) ← «—» + تنبيه
  const o = await makePage({ orders: [{ ...ORDER_UNPACKED, name: '#9010', orderId: 9010 }] });
  await o.page.goto(`${BASE}/${PAGE}`);
  await o.page.fill('#entryInput', '12345678'); await o.page.press('#entryInput', 'Enter');
  await o.page.waitForFunction(() => currentShelfQty != null, null, { timeout: 5000 });
  is((await o.page.locator('.orders-table tbody tr td').nth(7).innerText()).trim() === '—' && (await o.page.locator('.orders-meta-note').innerText()).includes('v6.2.6'), 'Worker أقدم: «—» وتنبيه بالنسخة المطلوبة');
  await o.ctx.close();
  // ── «🎨 جرد اللون بالكامل» — يفتح تاب لون كامل على لون المنتج مباشرة (النافذة القديمة اتشالت)
  is(await page.locator('#sizesOverlay').count() === 0, 'نافذة «باقي مقاسات المنتج» اتشالت');
  is(await page.locator('#productSkuCopy .sku-copy').count() === 1, 'زرار نسخ الـ SKU جنب الـ SKU في الكارت');
  is(await page.locator('#productSizeBox .psb-lbl, #productStatusBox .sb-lbl, #productBrandBox .sb-lbl').count() === 0, 'مفيش «مقاس/الحالة/البراند» في مربعات الكارت');
  await page.evaluate(() => { window.__colorLoaded = null; window.colorLoadCode = async (c, f, k) => { window.__colorLoaded = [c, f, k]; }; });
  await page.click('#sizesBtn');
  await page.waitForFunction(() => document.getElementById('colorTabContent') && getComputedStyle(document.getElementById('colorTabContent')).display !== 'none', null, { timeout: 4000 });
  is((await page.inputValue('#colorInput')) === 'AA1 Black', 'الزرار فتح تاب لون كامل على «AA1 Black» مباشرة');
  is(JSON.stringify(await page.evaluate(() => window.__colorLoaded)) === JSON.stringify(['AA1', 'Black', 'black']), 'اتحمّل اللون مباشرة (الكود + اللون)');
  await page.evaluate(() => switchMainTab('audit'));
  await page.waitForFunction(() => currentVariant && /41/.test(currentVariant.sku), null, { timeout: 4000 });
  // ── توست + صوت عند تحديث الجرد
  await page.evaluate(() => { __osc.length = 0; });
  await page.click('#btnAuditOk'); await page.waitForSelector('#confirmOverlay.open');
  await page.click('#confirmOkBtn');
  await page.waitForSelector('.toast.toast-success:has-text("تسجيل الجرد")', { timeout: 4000 });
  const toast = await page.locator('.toast.toast-success:has-text("تسجيل الجرد")').first().innerText();
  is(toast.includes('تسجيل الجرد') && toast.includes('AA1 / Black / 41'), 'توست نجاح بيسمّي العملية والـ SKU', toast);
  is(await page.evaluate(() => __osc.length) >= 1, 'صوت تنبيه مع نجاح التحديث');
  is(await page.locator('#productTopbar.flash-ok').count() === 1, 'وميض أخضر على كارت المنتج');
  is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
  await ctx.close();
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑰ أولويات المقاسات — «محجوز ومغلَّف بالكامل» + نافذة الانتظار الموحّدة (v1.83.0)');
{
  const mk = (n, a, c) => ({ variantId: 'gid://shopify/ProductVariant/90' + n, productId: 'gid://shopify/Product/99' + n, sku: 'ZZ' + n + ' / Black / 4' + n, productTitle: 'ZZ' + n, available: a, committed: c, lastAuditDate: null });
  const EX = [mk(1, 0, 1), mk(2, 0, 1), mk(3, 2, 1), mk(4, 0, 2), mk(5, 0, 1)];
  const SHELF = {
    [EX[0].variantId]: { packed: 1, unpacked: 0, orders: 1 },   // محجوز ومغلَّف بالكامل → شريحة 7
    [EX[1].variantId]: { packed: 0, unpacked: 1, orders: 1 },   // لسه على الرف → يفضل P1
    [EX[2].variantId]: { packed: 1, unpacked: 0, orders: 1 },   // P2 مغلَّف → P3
    [EX[3].variantId]: { packed: 1, unpacked: 1, orders: 2 },   // مغلَّف جزئي → يفضل P1
    // EX[4] مش في المسح → يفضل P1 (مفيش تنزيل من غير دليل)
  };
  const open = async (opts) => {
    const r = await makePage({ prioExtra: EX, shelf: SHELF, ...opts });
    await r.page.goto(`${BASE}/${PAGE}`);
    await r.page.waitForSelector('#mainTabPriority');
    return r;
  };
  // ── نجاح
  {
    const { ctx, page, calls, errors } = await open();
    await page.click('#mainTabPriority');
    await page.waitForSelector('#priorityBody .priority-row', { timeout: 5000 });
    await page.waitForFunction(() => shelfMap !== null, null, { timeout: 5000 });
    is(calls.some(c => c.action === 'get_audit_shelf'), 'اتنادى get_audit_shelf');
    is(calls.filter(c => c.action === 'get_audit_shelf').length === 1, 'نداء واحد بس للمسح');
    const eff = await page.evaluate(() => priorityData.map(v => [v.sku, effPriority(v)]));
    const e = Object.fromEntries(eff);
    is(e['ZZ1 / Black / 41'] === 7, 'P1 مغلَّف بالكامل ← شريحة 7', JSON.stringify(e));
    is(e['ZZ2 / Black / 42'] === 1, 'P1 غير مغلَّف يفضل P1');
    is(e['ZZ3 / Black / 43'] === 3, 'P2 مغلَّف بالكامل ← P3');
    is(e['ZZ4 / Black / 44'] === 1, 'مغلَّف جزئي (1 من 2) يفضل P1');
    is(e['ZZ5 / Black / 45'] === 1, 'صنف مش في المسح يفضل P1 (مفيش تنزيل من غير دليل)');
    is(await page.locator('.priority-stat-chip.p-chip-p7').count() === 1, 'شريحة 🔒 ظاهرة');
    is((await page.locator('.priority-stat-chip.p-chip-p7').innerText()).includes('1'), 'عدد الشريحة = 1');
    is(await page.locator('#prioTabBadge').innerText() === '4', 'عدّاد P0+P1 على التاب = 4 (من غير المغلَّف)', await page.locator('#prioTabBadge').innerText());
    // الصف نفسه لسه ظاهر (مش مخفي) وبشارته
    const row = await page.locator('#priorityBody tr.priority-row:has-text("ZZ1 / Black / 41") .priority-badge').innerText();
    is(row.includes('مغلَّف') || row.includes('مغلّف'), 'الصف المنزَّل لسه ظاهر بشارة «محجوز ومغلَّف»', row);
    // الشريحة بتفلتر
    await page.click('.priority-stat-chip.p-chip-p7');
    await page.waitForFunction(() => document.querySelectorAll('#priorityBody tr.priority-row').length === 1, null, { timeout: 3000 });
    ok('ضغطة الشريحة بتعرض الصف المنزَّل بس');
    // الترتيب الافتراضي: المنزَّل آخر الصفوف
    await page.click('.priority-stat-chip.p-chip-p7');
    const skus = await page.$$eval('#priorityBody tr.priority-row', trs => trs.map(t => t.innerText));
    is(skus[skus.length - 1].includes('ZZ1 / Black / 41') || /ZZ1/.test(skus.slice(-3).join('')), 'المنزَّل في آخر الصفوف');
    is(await page.locator('#priorityShelfNote').isHidden(), 'تنبيه الفحص مختفي بعد النجاح');
    is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
    await ctx.close();
  }
  // ── فشل المسح: القايمة زي ما هي + تنبيه
  {
    const { ctx, page, errors } = await open({ shelfFail: true });
    await page.click('#mainTabPriority');
    await page.waitForSelector('#priorityBody .priority-row', { timeout: 5000 });
    await page.waitForFunction(() => document.getElementById('priorityShelfNote').innerText.includes('تعذّر'), null, { timeout: 5000 });
    ok('فشل المسح بيظهر تنبيه «تعذّر فحص التغليف»');
    is(await page.locator('.priority-stat-chip.p-chip-p7').count() === 0, 'مفيش تنزيل لما المسح فشل');
    is(await page.locator('#prioTabBadge').innerText() === '5', 'العدّاد 5 (كله P1 زي ما كان)', await page.locator('#prioTabBadge').innerText());
    is(await page.locator('#priorityBody .priority-row').count() === 3 + EX.length, 'القايمة سليمة (كل الصفوف)');
    await ctx.close();
  }
  // ── اتقص
  {
    const { ctx, page } = await open({ shelfTrunc: true });
    await page.click('#mainTabPriority');
    await page.waitForFunction(() => document.getElementById('priorityShelfNote').innerText.includes('اتقصّ'), null, { timeout: 5000 });
    ok('المسح المقصوص بيظهر تنبيه');
    await ctx.close();
  }
  // ── نافذة الانتظار الموحّدة + الإلغاء
  {
    const { ctx, page, calls, errors } = await open({ prioDelayMs: 4000 });
    await page.click('#mainTabPriority');
    await page.waitForSelector('#bulkLoadOverlay.open', { timeout: 3000 });
    ok('نافذة الانتظار فتحت في أولويات المقاسات (نفس نافذة الجماعي)');
    const t = await page.locator('#loadOvTitle').innerText();
    is(t.includes('الأولويات'), 'عنوان النافذة خاص بالأولويات', t);
    is(await page.locator('#bulkLoadCancelBtn').count() === 1, 'زرار «إلغاء» موجود');
    await page.click('#bulkLoadCancelBtn');
    await page.waitForFunction(() => !document.getElementById('bulkLoadOverlay').classList.contains('open'), null, { timeout: 3000 });
    ok('النافذة اتقفلت بعد «إلغاء»');
    const toast = await page.locator('#toastContainer').innerText();
    is(toast.includes('اتلغى تحميل الأولويات'), 'توست «اتلغى»', toast);
    is(await page.evaluate(() => shelfMap === null), 'نتيجة مسح التغليف اتتجاهلت بعد الإلغاء (المسح بيبدأ بالتوازي)');
    is((await page.locator('#priorityBody').innerText()).includes('اتلغى'), 'الجدول بيقول إن التحميل اتلغى');
    // نافذة الجماعي لسه بنصها
    await page.click('#mainTabBulk');
    await page.waitForFunction(() => (document.getElementById('loadOvTitle').textContent || '').includes('الباركودات'), null, { timeout: 15000 });   // العنوان بيفضل حتى لو التحميل خلص بسرعة
    is((await page.locator('#loadOvTitle').innerText()).includes('الباركودات'), 'نافذة الجماعي رجعت لنصها (الباركودات)');
    is(!errors.some(e => /Uncaught|TypeError|ReferenceError/.test(e)), 'صفر أخطاء JS', errors.join(' | '));
    await ctx.close();
  }
}

// ══════════════════════════════════════════════════════════════
console.log('\n⑱ جرد لون كامل (v1.85.0)');
{
  const V = (sku, pid, o = {}) => ({ variantId: 'gid://shopify/ProductVariant/' + sku.replace(/\W+/g, ''), productId: 'gid://shopify/Product/' + pid,
    inventoryItemId: 'gid://shopify/InventoryItem/' + sku.replace(/\W+/g, ''), sku, barcode: '1' + Math.abs(sku.length * 7919),
    variantTitle: sku.split('/').pop().trim(), productTitle: 'CO1', productStatus: 'ARCHIVED', vendor: 'Columbia', image: null,
    available: 0, committed: 0, onHand: 0, lastAuditDate: null, lastAuditEmployee: null, ...o });
  const COLOR = [
    V('CO1 / Beige  / 44', 11, { available: 1, onHand: 1, lastAuditDate: '2026-11-10T09:00:00Z', lastAuditEmployee: 'Abo_Selim' }),   // مسافتين
    V('CO1 / Beige / 42', 11, { available: 0, onHand: 0 }),
    V('CO1 / beige / 43', 11, { available: 2, committed: 1, onHand: 3, _packed: 1 }),                                                 // حروف صغيرة · متوقع 2+1-1 = 2
    V('CO1 / Beige / 45', 11, { available: 1, onHand: 4 }),                                                                           // حالات مخزون تانية
    V('CO1 / Navy / 42', 12, { available: 0, onHand: 0 }),
    V('CO1 / Navy / 43', 12, { available: 0, onHand: 0 }),
    V('CO1 / black x black / 41', 13, { available: 3, onHand: 3 }),
    V('CO1 / Grey / 42', 14, { available: 1, onHand: 1 }),
    V('CO1 / Grey / 43', 15, { available: 1, onHand: 1 }),                                                                            // نفس اللون على منتج تاني
    V('CO1 / Olive / extra / 44', 16, { available: 1, onHand: 1 }),                                                                   // أكتر من 3 أجزاء
    V('CO1 / Beige', 11, { available: 5, onHand: 5 }),                                                                                // SKU غير قياسي
  ];
  const open = async (opts) => {
    const r = await makePage({ color: COLOR, ...opts });
    await r.page.goto(`${BASE}/${PAGE}`);
    await r.page.waitForSelector('#mainTabColor');
    await r.page.click('#mainTabColor');
    return r;
  };
  const search = async (page, q) => { await page.fill('#colorInput', q); await page.press('#colorInput', 'Enter'); };
  const confirmOpen = async (page) => page.waitForSelector('#confirmOverlay.open', { timeout: 4000 });

  // ── البحث بالكود + قايمة الألوان
  {
    const { ctx, page, calls, errors } = await open();
    await search(page, 'co1');
    await page.waitForSelector('tr[data-ckey]', { timeout: 5000 });
    const gc = calls.filter(c => c.action === 'get_color_variants');
    is(gc.length === 1 && gc[0].params.code === 'co1', 'اتنادى get_color_variants بالكود', JSON.stringify(gc.map(c => c.params)));
    is(!calls.some(c => c.action === 'get_bulk_index'), 'مفيش تحميل للفهرس الكامل');
    const names = await page.locator('.cpt-name').allInnerTexts();
    is(JSON.stringify(names.map(n => n.replace(/ ✅/, ''))) === JSON.stringify(['Beige', 'black x black', 'Grey', 'Navy', 'Olive / extra']), 'الألوان أبجدي والمسافتين/الحروف اتدمجوا', JSON.stringify(names));
    const beige = await page.locator('tr[data-ckey]:has-text("Beige")').first().innerText();
    is((await page.locator('tr[data-ckey]:has-text("Beige")').first().locator('.color-sz-chip').allInnerTexts()).join(',') === '42,43,44,45', 'Beige = 4 مقاسات (42·43·44·45 — مسافتين وحروف صغيرة اتطبّعوا) — والـ SKU غير القياسي مش جواهم', beige);
    is((await page.locator('#colorPickerTitle').innerText()).includes('CO1'), 'العنوان بالكود الحقيقي CO1 مش اللي اتكتب (co1)', await page.locator('#colorPickerTitle').innerText());
    is((await page.locator('tr[data-ckey]:has-text("Grey")').innerText()).includes('منتجات بنفس اللون'), 'لون على أكتر من منتج بـ ⚠️');
    is((await page.locator('tr[data-ckey]:has-text("Olive")').innerText()).includes('أكتر من 3 أجزاء'), 'SKU بأكتر من 3 أجزاء بـ ⚠️');
    is((await page.locator('#colorWarn').innerText()).includes('SKU غير قياسي'), 'تنبيه الـ SKU غير القياسي فوق القايمة');
    is((await page.locator('tr[data-ckey]:has-text("Beige")').first().innerText()).includes('Archived'), 'حالة المنتج معروضة (Archived)');
    is(!calls.some(c => c.action === 'bulk_compare'), 'مفيش مقارنة قبل ما تفتح لون');
    is(!errors.some(e => /Uncaught|TypeError|ReferenceError/.test(e)), 'صفر أخطاء JS', errors.join(' | '));
    await ctx.close();
  }
  // ── كود + جزء لون → يفتح لوحده · مقارنة · المعبّى = المتوقع · تأكيد للكل
  {
    const { ctx, page, calls, errors } = await open();
    await search(page, 'co1 beig');
    await page.waitForSelector('#colorBody tr[data-vid]', { timeout: 5000 });
    await page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    is(await page.locator('#colorBody input[data-selvid]:checked').count() === 0 && await page.locator('#colorConfirmBtn').isDisabled(), 'مفيش حاجة متحدّدة افتراضيًا والزرار مقفول');
    await page.click('#colorSelAllBtn');
    const cmp = calls.filter(c => c.action === 'bulk_compare');
    is(cmp.length === 1 && cmp[0].body.items.length === 4, 'مقارنة تلقائية على 4 مقاسات Beige بس (من غير الـ SKU غير القياسي)', JSON.stringify(cmp.map(c => c.body?.items?.length)));
    const sizes = await page.locator('#colorBody .bulk-size-cell').allInnerTexts();
    is(JSON.stringify(sizes) === JSON.stringify(['42', '43', '44', '45']), 'المقاسات مرتبة رقميًا', JSON.stringify(sizes));
    // ⑳ أرقام المربعات كأعمدة (Available · Committed · Packed · On Hand) + بادج المقاس
    const q43 = await page.locator('#colorBody tr[data-vid]').nth(1).evaluate(tr => ['q-av','q-co','q-pk','q-oh','q-ex'].map(c => tr.querySelector('td.' + c).innerText.trim()));
    is(q43[4] === '2' && q43[0] !== '' && q43[1] !== '' && q43[2] !== '', 'أعمدة الأرصدة معروضة والمتوقع = ٢', JSON.stringify(q43));
    is(Number(q43[0]) + Number(q43[1]) - Number(q43[2]) === Number(q43[4]), 'available + committed − packed = المتوقع في الصف', JSON.stringify(q43));
    const sb = await page.locator('#colorBody .size-badge').first().evaluate(e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
    is(sb[0] >= 50 && sb[1] >= 50, 'المقاس بادج مربع أكبر (≥٥٠px)', JSON.stringify(sb));
    is(await page.locator('#colorTbl thead th').count() === await page.locator('#colorBody tr[data-vid]').first().locator('td').count(), 'خلايا الصف == أعمدة الهيدر');
    is(await page.locator('#colorBody td.bulk-size-cell').first().evaluate(e => parseFloat(getComputedStyle(e).fontSize)) >= 15, 'خط الجدول ≥ 15px');
    const cnt = await page.locator('#colorBody .color-count').evaluateAll(els => els.map(e => e.value));
    is(JSON.stringify(cnt) === JSON.stringify(['0', '2', '1', '1']), 'المعدود معبّى = المتوقع (42=0 · 43=2+1−1 · 44=1 · 45=1)', JSON.stringify(cnt));
    is(await page.locator('#colorBody input[data-selvid]:checked').count() === 3, '«تحديد كل المقاسات» بيحدّد الثلاثة (من غير 45 ❗)');
    is((await page.locator('#colorHead').innerText()).includes('Archived'), 'حالة المنتج في رأس اللون');
    is((await page.locator('#colorBody tr[data-vid]').nth(2).innerText()).includes('Abo Selim'), 'آخر جرد + اسم الموظف ظاهرين');
    is(await page.locator('#colorBody tr[data-vid]').nth(0).locator('.color-audit.is-never').count() === 1, 'مقاس ما اتجردش = «لم يُجرد»');
    // تأكيد الكل: مقارنة تانية قبل النافذة
    await page.click('#colorConfirmBtn');
    await confirmOpen(page);
    is(calls.filter(c => c.action === 'bulk_compare').length === 2, 'المقارنة اتعادت قبل نافذة التأكيد');
    const mt = await page.locator('#confirmBody').innerText();
    is(mt.includes('3') && mt.includes('مظبوط'), 'النافذة بتسمّي عدد المقاسات «مظبوط»', mt);
    is(!mt.includes('من غير أي تعديل على المخزون'), 'اتشالت جملة «مظبوط بيسجّل…»');
    await page.click('#confirmOkBtn');
    await page.waitForFunction(() => !colorBusy && colorRows().filter(r => r.done).length === 3, null, { timeout: 8000 });
    const adj = calls.filter(c => c.action === 'bulk_adjust');
    is(adj.length === 1, 'bulk_adjust نداء واحد');
    const b = adj[0].body;
    is(b.scope === 'color', 'scope = color', JSON.stringify(b.scope));
    is(b.employee === 'Ahmed_Ibraheem', 'employee في جسم الكتابة');
    is(/^bulk-/.test(b.batchId), 'batchId بصيغة bulk-…');
    is(b.items.length === 3 && b.items.every(i => i.delta === 0 && i.counted === i.expected), '3 مقاسات delta=0 (تاريخ جرد بس — صفر تعديل مخزون)', JSON.stringify(b.items.map(i => [i.counted, i.expected, i.delta])));
    is(b.items.every(i => i.notes.includes('جرد لون كامل') && i.notes.includes('مظبوط')), 'الملاحظة «جرد لون كامل — … — مظبوط»', b.items[0].notes);
    is(b.items.every(i => i.notes.includes('CO1 / Beige')), 'الملاحظة بالكود الحقيقي CO1 مش co1', b.items[0].notes);
    const it43 = b.items.find(i => i.sku.includes('43'));
    is(it43.expected === 2 && it43.packedAtScan === 1 && it43.committedAtScan === 1, 'المتوقع = available + committed − مغلَّف', JSON.stringify(it43));
    is(await page.locator('#colorBody tr.is-done').count() === 3 && await page.locator('#colorDetail').isVisible(), 'تسجيل جزئي (45 ❗ لسه): فضلنا في شاشة اللون واللي اتسجّل اتقفل ✅');
    is(await page.locator('#colorBody tr[data-vid]:not(.is-done) input[data-selvid]').isChecked() === false, 'المقاس اللي ما اتسجّلش لسه غير محدد');
    is(!errors.some(e => /Uncaught|TypeError|ReferenceError/.test(e)), 'صفر أخطاء JS', errors.join(' | '));
    await ctx.close();
  }
  // ── تعديل رقم يدويًا (ارقام عربي) + استبعاد حالات مخزون تانية + SKU غير قياسي + حارس الخروج
  {
    const { ctx, page, calls, errors } = await open();
    await search(page, 'CO1');
    await page.waitForSelector('tr[data-ckey]');
    await page.click('tr[data-ckey]:has-text("Beige")');
    await page.waitForSelector('#colorBody tr[data-vid]');
    await page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    await page.evaluate(() => colorSetAll(true));
    const rows = await page.locator('#colorBody tr[data-vid]').count();
    is(rows === 4, 'Beige = 4 صفوف (المقاس 45 عليه حالات مخزون تانية ظاهر)', String(rows));
    const r45 = page.locator('#colorBody tr[data-vid]:has-text("CO1 / Beige / 45")');
    is(await r45.locator('input[data-selvid]').isChecked() === false, 'مقاس «حالات مخزون تانية» مستبعَد من التحديد الافتراضي');
    is((await r45.innerText()).includes('حالات مخزون تانية'), 'وعليه علامة ❗ حالات مخزون تانية');
    is(await r45.locator('.color-count').isDisabled(), 'ومابيقبلش كتابة رقم');
    is((await page.locator('#colorNotices').innerText()).includes('حالات مخزون تانية'), 'تنبيه فوق الجدول بيشرحها');
    // عدّل 43 بأرقام عربي: المتوقع 2 → المعدود 3
    const r43 = page.locator('#colorBody tr[data-vid]:has-text("CO1 / beige / 43")');
    await r43.locator('.color-count').fill('٣'); await r43.locator('.color-count').press('Enter');
    await page.waitForFunction(() => colorEdits.size === 1);
    is(await page.evaluate(() => [...colorEdits.values()][0]) === 3, 'الرقم العربي ٣ اتقرا 3');
    is((await r43.locator('.c-diff').innerText()).trim() === '+1', 'الفرق +1', await r43.locator('.c-diff').innerText());
    is((await r43.locator('.c-state').innerText()).includes('زيادة'), 'الحالة «زيادة»');
    is(await page.evaluate(() => window.shellIsBusy()) === true, 'shellIsBusy = true وفيه رقم ما اتسجّلش');
    // ضمّ SKU غير قياسي يدويًا → مقارنة تانية ويدخل الجدول بـ ⚠️
    await page.click('#colorOddBox summary');
    await page.check('#colorOddList input[data-oddvid]');
    await page.waitForFunction(() => document.querySelectorAll('#colorBody tr[data-vid]').length === 5 && !colorBusy && colorLive.size === 5, null, { timeout: 5000 });
    const cmpLast = calls.filter(c => c.action === 'bulk_compare').pop();
    is(cmpLast.body.items.length === 5, 'المقارنة شملت الصنف المضموم');
    is((await page.locator('#colorBody tr[data-vid]:has-text("CO1 / Beige")').last().innerText()).includes('SKU غير قياسي'), 'الصنف المضموم معلَّم «SKU غير قياسي»');
    is(await page.locator('#colorBody input[data-cntvid]').evaluateAll(els => els.filter(e => e.value === '3').length) >= 1, 'رقمك لسه 3 بعد المقارنة');
    // تأكيد
    await page.click('#colorConfirmBtn'); await confirmOpen(page);
    const mt = await page.locator('#confirmBody').innerText();
    is(/\+1/.test(mt) && await page.locator('#confirmBody .bulk-diff.pos').count() === 1, 'النافذة بتعرض الفرق (+1) بالأخضر', mt);
    await page.click('#confirmOkBtn');
    await page.waitForFunction(() => !colorBusy && colorRows().filter(r => r.done).length === 4, null, { timeout: 8000 });
    const b = calls.filter(c => c.action === 'bulk_adjust').pop().body;
    is(b.items.length === 4, '4 أصناف في الكتابة (من غير ❗)', String(b.items.length));
    const i43 = b.items.find(i => i.sku.includes('43'));
    is(i43.counted === 3 && i43.expected === 2 && i43.delta === 1, 'المقاس المعدّل counted=3 expected=2 delta=1', JSON.stringify(i43));
    is(i43.notes.includes('الجرد الفعلي 3 مقابل المتوقع 2'), 'ملاحظته بتقول الجرد الفعلي والمتوقع', i43.notes);
    is(b.items.filter(i => i.delta === 0).length === 3, 'الباقي «مظبوط» delta=0');
    is(b.items.find(i => i.sku === 'CO1 / Beige').notes.includes('SKU غير قياسي'), 'ملاحظة الصنف غير القياسي');
    is(!b.items.some(i => i.sku.includes('45')), 'مقاس الحالات التانية ما اتكتبش');
    await ctx.close();
  }
  // ── رفض بسبب تغيّر الرصيد (stale): مفيش رجوع لقايمة الألوان والصف مش «اتنفّذ»
  {
    const stale = [COLOR.find(v => v.sku === 'CO1 / Navy / 43').variantId];
    const { ctx, page, calls } = await open({ adjustStale: stale });
    await search(page, 'co1 navy');
    await page.waitForSelector('#colorBody tr[data-vid]');
    await page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    await page.evaluate(() => colorSetAll(true));
    await page.click('#colorConfirmBtn'); await confirmOpen(page); await page.click('#confirmOkBtn');
    await page.waitForFunction(() => !colorBusy && colorResults.size === 2, null, { timeout: 8000 });
    await page.waitForSelector('#confirmOverlay.open');
    const t = await page.locator('#confirmBody').innerText();
    is(t.includes('رصيده اتغيّر') && t.includes('مفيش أي تعديل'), 'ملخّص بيقول الرصيد اتغيّر ومفيش تعديل', t);
    await page.click('#confirmOkBtn');
    is(await page.locator('#colorDetail').isVisible(), 'فضل في شاشة اللون للمراجعة');
    is(await page.evaluate(() => colorDone.size) === 1, 'الصف الناجح بس اتنزع سلاحه');
    await ctx.close();
  }
  // ── تنبيه التقصّ · Worker قديم · كود غلط
  {
    const { ctx, page } = await open({ colorTrunc: true });
    await search(page, 'co1'); await page.waitForSelector('tr[data-ckey]');
    is((await page.locator('#colorWarn').innerText()).includes('ممكن يكون فيه ألوان أو مقاسات ناقصة'), 'لو الـ Worker رجّع truncated → تحذير «ممكن ناقص»');
    await ctx.close();
  }
  {
    const r = await makePage({ color: null });
    await r.page.goto(`${BASE}/${PAGE}`); await r.page.waitForSelector('#mainTabColor'); await r.page.click('#mainTabColor');
    await search(r.page, 'co1');
    await r.page.waitForFunction(() => document.getElementById('colorWarn').style.display === 'block', null, { timeout: 5000 });
    is((await r.page.locator('#colorWarn').innerText()).includes('6.4.0'), 'Worker قديم → رسالة بتسمّي v6.4.0');
    await r.ctx.close();
  }
  {
    const { ctx, page, calls } = await open();
    await search(page, 'CO1"x');
    await page.waitForFunction(() => document.getElementById('colorWarn').style.display === 'block');
    is(!calls.some(c => c.action === 'get_color_variants'), 'كود فيه رموز غلط ← صفر نداء');
    await ctx.close();
  }
  // ── الجماعي لسه بيصنّف بنفس القواعد (دوال مشتركة)
  {
    const { ctx, page } = await open();
    const out = await page.evaluate(() => ({
      e: calcExpected(2, 1, 1), e2: calcExpected(null, 3, 0),
      m: classifyRow({ compared: true, failed: false, onHand: 3, available: 2, committed: 1, diff: 0 }),
      s: classifyRow({ compared: true, failed: false, onHand: 3, available: 2, committed: 1, diff: -1 }),
      o: classifyRow({ compared: true, failed: false, onHand: 3, available: 2, committed: 1, diff: 2 }),
      os: classifyRow({ compared: true, failed: false, onHand: 9, available: 2, committed: 1, diff: 0 }),
      nc: classifyRow({ compared: false, failed: false, onHand: 3, available: 2, committed: 1, diff: 0 }),
      f: classifyRow({ compared: false, failed: true, onHand: 3, available: 2, committed: 1, diff: 0 }),
    }));
    is(out.e === 2 && out.e2 === 3, 'calcExpected = available + committed − packed', JSON.stringify(out));
    is(out.m === 'match' && out.s === 'short' && out.o === 'over' && out.os === 'other_states' && out.nc === 'not_compared' && out.f === 'compare_failed', 'classifyRow بالحالات الستّ', JSON.stringify(out));
    await ctx.close();
  }
}

console.log('\n⑲ جرد لون كامل — اقتراحات · لون الكارت · تحديث · ±١ (v1.86.0)');
{
  const V = (sku, pid, st, o = {}) => ({ variantId: 'gid://shopify/ProductVariant/' + sku.replace(/\W+/g, ''), productId: 'gid://shopify/Product/' + pid,
    inventoryItemId: 'gid://shopify/InventoryItem/' + sku.replace(/\W+/g, ''), sku, barcode: '1' + sku.length * 7919,
    variantTitle: sku.split('/').pop().trim(), productTitle: 'CO1', productStatus: st, vendor: 'X', image: null,
    available: 2, committed: 0, onHand: 2, lastAuditDate: null, lastAuditEmployee: null, ...o });
  const COLOR = [V('CO1 / Beige / 42', 11, 'ACTIVE'), V('CO1 / Beige / 43', 11, 'ACTIVE'), V('CO1 / Navy / 42', 12, 'DRAFT'), V('CO1 / Navy / 43', 12, 'DRAFT'), V('CO1 / Grey / 42', 13, 'ARCHIVED')];
  const SKUS = COLOR.map(v => ({ ...v, product: { featuredImage: null, status: v.productStatus },
    inventoryItem: { id: v.inventoryItemId, inventoryLevels: { nodes: [{ quantities: [{ name: 'available', quantity: v.available }, { name: 'committed', quantity: 1 }, { name: 'on_hand', quantity: v.available + 1 }] }] } } }));
  const open = async () => {
    const r = await makePage({ color: COLOR, skus: SKUS });
    await r.page.goto(`${BASE}/${PAGE}`);
    await r.page.waitForSelector('#mainTabColor');
    await r.page.click('#mainTabColor');
    return r;
  };
  {
    const { ctx, page, calls, errors } = await open();
    await page.fill('#colorInput', 'co1');
    await page.waitForSelector('#colorDropList .dropdown-item[data-skey]', { timeout: 4000 });
    const rows = await page.locator('#colorDropList .dropdown-item[data-skey]').allInnerTexts();
    is(rows.length === 3, 'المقترحات سطر لكل لون (3 ألوان من 5 مقاسات)', JSON.stringify(rows));
    is(rows.some(t => /CO1 \/ Beige/.test(t) && /Active/.test(t)) && rows.some(t => /CO1 \/ Navy/.test(t) && /Draft/.test(t)) && rows.some(t => /CO1 \/ Grey/.test(t) && /Archived/.test(t)), 'كل سطر فيه badge حالة المنتج (Active · Draft · Archived)', JSON.stringify(rows));
    is(await page.locator('#colorDropList .item-size').count() === 0, 'مربع عدد المقاسات اتشال');
    const beigeRow = await page.locator('#colorDropList .dropdown-item[data-scolor="Beige"] .sug-q b').allInnerTexts();
    is(JSON.stringify(beigeRow) === JSON.stringify(['4', '2', '6']), 'Beige: Available 4 · Committed 2 · On hand 6 (مجموع مقاسين)', JSON.stringify(beigeRow));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/color-suggest.png', fullPage: false });
    is(calls.some(c => c.action === 'list_skus') && !calls.some(c => c.action === 'get_color_variants'), 'الاقتراحات بـ list_skus بس (من غير تحميل الكود)');
    await page.fill('#colorInput', 'co');
    await page.waitForTimeout(600);
    is(!(await page.locator('#colorDropList').evaluate(e => e.classList.contains('open'))), 'أقل من ٣ حروف = مفيش قايمة');
    await page.fill('#colorInput', 'co1');
    await page.waitForSelector('#colorDropList .dropdown-item[data-skey]');
    await page.locator('#colorDropList .dropdown-item[data-scolor="Navy"]').click();
    await page.waitForSelector('#colorBody tr[data-vid]', { timeout: 5000 });
    is((await page.locator('#colorHead').innerText()).includes('Navy'), 'الضغط على السطر فتح لون Navy على طول');
    is(await page.locator('#colorHead').evaluate(e => e.classList.contains('tone-draft')), 'Draft ← هيدر كهرماني');
    is(await page.locator('#colorBar').evaluate(e => e.classList.contains('tone-draft')), 'Draft ← شريط الأزرار كهرماني');
    is((await page.locator('#colorCmpBtn').innerText()).includes('تحديث') && await page.locator('#colorCmpBtn').evaluate(e => e.classList.contains('eco-qref')), 'زرار «تحديث» من وحدة §FRESH-UNIT الموحّدة');
    is(await page.locator('#colorFresh .eco-agebox').count() === 1, 'مربع «آخر تحديث منذ» بالتصميم الموحّد');
    is((await page.locator('#colorBackBtn').innerText()).includes('باقي ألوان الكود') && await page.locator('#colorHead #colorBackBtn').count() === 1, 'زرار «باقي ألوان الكود» فوق في الكارت');
    const sbw = await page.locator('#colorHead .status-box').boundingBox();
    is(Math.round(sbw.width) === 96 && Math.round(sbw.height) === 96, 'مربع الحالة ٩٦×٩٦', JSON.stringify(sbw));
    is((await page.locator('#colorHead .brand-box .sb-val').innerText()).length > 0, 'مربع البراند موجود');
    await page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    if (process.env.SHOTS) { await page.setViewportSize({ width: 1300, height: 760 }); await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOTS + '/color-detail.png' }); }
    const cnt = page.locator('#colorBody tr[data-vid]').first().locator('.color-count');
    const before = parseInt(await cnt.inputValue(), 10);
    await page.locator('#colorBody tr[data-vid]').first().locator('.color-step:not(.minus)').click();
    is(parseInt(await cnt.inputValue(), 10) === before + 1 && await cnt.evaluate(e => e.classList.contains('is-edited')), '+ بتزوّد ١ وبتعلّم الصف معدَّل');
    await page.locator('#colorBody tr[data-vid]').first().locator('.color-step.minus').click();
    is(parseInt(await cnt.inputValue(), 10) === before && !(await cnt.evaluate(e => e.classList.contains('is-edited'))), '− بترجّع للمتوقع والتعديل بيتشال');
    for (let i = 0; i < before + 2; i++) await page.locator('#colorBody tr[data-vid]').first().locator('.color-step.minus').click();
    is(parseInt(await cnt.inputValue(), 10) === 0, 'الحد الأدنى صفر');
    is(!errors.some(e => /Uncaught|TypeError|ReferenceError/.test(e)), 'صفر أخطاء JS', errors.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page } = await open();
    await page.fill('#colorInput', 'co1');
    await page.waitForSelector('#colorDropList .dropdown-item[data-skey]');
    await page.locator('#colorDropList .dropdown-item[data-scolor="Grey"]').click();
    await page.waitForSelector('#colorHead.tone-other', { timeout: 5000 });
    is(true, 'Archived ← هيدر أحمر');
    await page.locator('#colorBackBtn').click();
    await page.fill('#colorInput', 'co1');
    await page.waitForSelector('#colorDropList .dropdown-item[data-skey]');
    await page.locator('#colorDropList .dropdown-item[data-scolor="Beige"]').click();
    await page.waitForSelector('#colorHead.tone-active', { timeout: 5000 });
    is(true, 'Active ← هيدر أخضر');
    await ctx.close();
  }
}

console.log('\n⑳ جرد لون كامل — الأوردرات غير المشحونة (تلقائي · عمود مقاس)');
{
  const V = (sku, pid) => ({ variantId: 'gid://shopify/ProductVariant/' + sku.replace(/\W+/g, ''), productId: 'gid://shopify/Product/' + pid,
    inventoryItemId: 'gid://shopify/InventoryItem/' + sku.replace(/\W+/g, ''), sku, barcode: '1' + sku.length * 7919,
    variantTitle: sku.split('/').pop().trim(), productTitle: 'CO1', productStatus: 'ACTIVE', vendor: 'X', image: null,
    available: 2, committed: 1, onHand: 3, lastAuditDate: null, lastAuditEmployee: null });
  const COLOR = [V('CO1 / Beige / 42', 11), V('CO1 / Beige / 43', 11), V('CO1 / Beige / 44', 11)];
  const r = await makePage({ color: COLOR, orders: [ORDER_UNPACKED] });
  await r.page.goto(`${BASE}/${PAGE}`); await r.page.waitForSelector('#mainTabColor'); await r.page.click('#mainTabColor');
  await r.page.fill('#colorInput', 'co1 beig'); await r.page.press('#colorInput', 'Enter');
  await r.page.waitForSelector('#colorOrdersBody table', { timeout: 6000 });
  const dets = r.calls.filter(c => c.action === 'get_details');
  is(dets.length === 3, 'get_details لكل مقاس (٣ نداءات) تلقائيًا', String(dets.length));
  is(await r.page.locator('#colorOrdersBody tbody tr').count() === 3, 'صف لكل (مقاس × أوردر)');
  is((await r.page.locator('#colorOrdersBadge').innerText()).trim() === '3', 'العدّاد = عدد الصفوف');
  is(await r.page.locator('#colorOrdersBody thead th').count() === await r.page.locator('#colorOrdersBody tbody tr').first().locator('td').count(), 'خلايا الصف == أعمدة الهيدر');
  is(JSON.stringify(await r.page.locator('#colorOrdersBody .size-badge').allInnerTexts()) === JSON.stringify(['42', '43', '44']), 'عمود المقاس بالترتيب');
  is(await r.page.locator('#colorOrdersWrap.collapsed').count() === 0, 'فيه أوردرات = مفتوح تلقائيًا');
  if (process.env.SHOTS) { await r.page.setViewportSize({ width: 1400, height: 800 }); await r.page.waitForTimeout(500); await r.page.locator('#colorOrdersCard').scrollIntoViewIfNeeded(); await r.page.screenshot({ path: process.env.SHOTS + '/color-orders.png' }); }
  await r.page.evaluate(() => colorBack());
  is(await r.page.locator('#colorOrdersCard').isHidden(), 'الرجوع لقايمة الألوان بيخفي الكارت');
  await r.ctx.close();
  const e = await makePage({ color: COLOR, orders: [] });
  await e.page.goto(`${BASE}/${PAGE}`); await e.page.waitForSelector('#mainTabColor'); await e.page.click('#mainTabColor');
  await e.page.fill('#colorInput', 'co1 beig'); await e.page.press('#colorInput', 'Enter');
  await e.page.waitForSelector('#colorOrdersBody .state-box:has-text("لا توجد")', { state: 'attached', timeout: 6000 });
  is(await e.page.locator('#colorOrdersWrap.collapsed').count() === 1, 'مفيش أوردرات = مطوي');
  await e.ctx.close();
}

console.log('\n㉑ جرد لون كامل — أرشفة المنتج · قايمة أكبر · تمييز الأرقام (v1.87.0)');
{
  const V = (sku, pid, st, av) => ({ variantId: 'gid://shopify/ProductVariant/' + sku.replace(/\W+/g, ''), productId: 'gid://shopify/Product/' + pid,
    inventoryItemId: 'gid://shopify/InventoryItem/' + sku.replace(/\W+/g, ''), sku, barcode: '1' + sku.length * 7919,
    variantTitle: sku.split('/').pop().trim(), productTitle: 'CO1', productStatus: st, vendor: 'X', image: null,
    available: av, committed: 0, onHand: av, lastAuditDate: null, lastAuditEmployee: null });
  const COLOR = [V('CO1 / Beige / 42', 11, 'ACTIVE', 0), V('CO1 / Beige / 43', 11, 'ACTIVE', 0), V('CO1 / Navy / 42', 12, 'DRAFT', 0), V('CO1 / Navy / 43', 12, 'DRAFT', 3), V('CO1 / Black / 42', 14, 'ACTIVE', 1), V('CO1 / Black x orange / 42', 15, 'ACTIVE', 1)];
  const SKUS = COLOR.map(v => ({ ...v, product: { featuredImage: null, status: v.productStatus },
    inventoryItem: { id: v.inventoryItemId, inventoryLevels: { nodes: [{ quantities: [{ name: 'available', quantity: v.available }, { name: 'committed', quantity: v.name === 'x' ? 1 : 0 }, { name: 'on_hand', quantity: v.available }] }] } } }));
  const openColor = async (color) => {
    const r = await makePage({ color: COLOR, skus: SKUS });
    await r.page.setViewportSize({ width: 1300, height: 800 });
    await r.page.goto(`${BASE}/${PAGE}`); await r.page.waitForSelector('#mainTabColor'); await r.page.click('#mainTabColor');
    await r.page.fill('#colorInput', 'co1');
    await r.page.waitForSelector('#colorDropList .dropdown-item[data-skey]');
    return r;
  };
  // v1.93.0 — لقطات: اختيار المقاسات (افتراضي لا شيء) · تحديد جزئي · نافذة التأكيد · صورة full screen
  if (process.env.SHOTS) {
    const r = await openColor(); const S = process.env.SHOTS;
    await r.page.setViewportSize({ width: 1350, height: 900 });
    await r.page.fill('#colorInput', 'co1 beig'); await r.page.press('#colorInput', 'Enter');
    await r.page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    await r.page.waitForTimeout(700); await r.page.evaluate(() => { colorSugSeq++; colorSugClose(); });
    await r.page.screenshot({ path: S + '/v193-1-nothing-selected.png' });
    await r.page.click('#colorSelAllBtn');
    await r.page.locator('#colorBody input[data-selvid]').first().click();
    await r.page.waitForTimeout(400);
    await r.page.screenshot({ path: S + '/v193-2-partial.png' });
    await r.page.evaluate(() => { colorData.groups.get(colorSel).image = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#cbd5e1"/><text x="300" y="320" font-size="60" text-anchor="middle">product image</text></svg>'); });
    await r.page.click('#colorConfirmBtn'); await r.page.waitForSelector('#confirmOverlay.open .cf-tbl'); await r.page.waitForTimeout(500);
    await r.page.screenshot({ path: S + '/v193-3-confirm.png' });
    await r.page.click('#confirmBody .cf-img'); await r.page.waitForSelector('#imageLightboxOverlay.open'); await r.page.waitForTimeout(400);
    await r.page.screenshot({ path: S + '/v193-4-lightbox-from-confirm.png' });
    await r.ctx.close();
  }
  {
    const r = await openColor();
    const q = r.page.locator('#colorDropList .dropdown-item[data-scolor="Navy"] .sug-q');
    is(await q.evaluateAll(els => els.map(e => e.classList.contains('is-pos') ? 'pos' : e.classList.contains('is-zero') ? 'zero' : '?').join()) === 'pos,zero,pos', 'Navy: Available 3 مميّز · Committed 0 باهت · On hand 3 مميّز');
    const bw = await r.page.locator('#colorDropList .dropdown-item').first().evaluate(e => e.offsetHeight);
    is(bw >= 80, 'سطر الاقتراح أكبر (≥ 80px)', String(bw));
    const mh = await r.page.locator('#colorDropList').evaluate(e => parseFloat(getComputedStyle(e).maxHeight));
    is(mh >= 500, 'القايمة أطول (max-height ≥ 500px)', String(mh));
    const op = await r.page.locator('#colorDropList .dropdown-item[data-scolor="Beige"] .sug-q.is-zero').first().evaluate(e => +getComputedStyle(e).opacity);
    is(op < 0.6, 'الصفر faded');
    if (process.env.SHOTS) await r.page.screenshot({ path: process.env.SHOTS + '/archive-suggest.png' });
    // Navy فيه مقاس رصيده 3 → الأرشفة مقفولة
    await r.page.locator('#colorDropList .dropdown-item[data-scolor="Navy"]').click();
    await r.page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    is(await r.page.locator('#colorArchiveBtn').isDisabled(), 'Navy (فيه Available 3) ← زرار الأرشفة مقفول');
    is((await r.page.locator('#colorArchiveHint').innerText()) === '' && (await r.page.locator('#colorArchiveBtn').getAttribute('title')).includes('مش صفر'), 'الجملة اتشالت من الشاشة والسبب في tooltip الزرار');
    if (process.env.SHOTS) await r.page.screenshot({ path: process.env.SHOTS + '/archive-disabled.png' });
    is(!r.calls.some(c => c.action === 'archive_product'), 'صفر نداء أرشفة');
    await r.page.click('#colorBackBtn');
    await r.page.fill('#colorInput', 'co1 beig'); await r.page.press('#colorInput', 'Enter');
    await r.page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    is(await r.page.locator('#colorArchiveBtn').isEnabled(), 'Beige (كل Available = 0) ← الزرار شغّال');
    if (process.env.SHOTS) await r.page.screenshot({ path: process.env.SHOTS + '/archive-enabled.png' });
    await r.page.click('#colorArchiveBtn');
    await r.page.waitForSelector('#confirmOverlay.open .cf-question');
    is((await r.page.locator('body').innerText()).includes('تأكيد أرشفة المنتج'), 'نافذة تأكيد قبل الأرشفة');
    is(!r.calls.some(c => c.action === 'archive_product') && !r.calls.some(c => c.action === 'bulk_adjust'), 'مفيش نداء أرشفة ولا جرد قبل التأكيد');
    if (process.env.SHOTS) { await r.page.waitForTimeout(600); await r.page.screenshot({ path: process.env.SHOTS + '/archive-confirm.png' }); }
    is((await r.page.locator('#confirmBody .cf-question').innerText()).includes('هل انت متأكد انك تريد أرشفة هذا المنتج؟') && (await r.page.locator('#confirmOkBtn').innerText()).includes('نعم متأكد أرشف المنتج'), 'سؤال أحمر واحد وزرار «نعم متأكد أرشف المنتج»');
    is(await r.page.locator('#confirmBody .confirm-note').count() === 0, 'اتشالت جمل الشرح القديمة');
    is(await r.page.locator('#confirmBody .cf-prod-link').count() === 1, 'كود المنتج رابط لصفحة المنتج');
    await r.page.locator('#confirmOkBtn').click();
    await r.page.waitForFunction(() => !colorSel, null, { timeout: 5000 });
    const adj = r.calls.filter(c => c.action === 'bulk_adjust');
    is(adj.length === 1 && adj[0].body.items.length > 0 && adj[0].body.items.every(i => i.delta === 0) && adj[0].body.scope === 'color', 'الأرشفة سجّلت «الجرد مظبوط» (delta 0) لكل المقاسات قبلها');
    is(r.calls.findIndex(c => c.action === 'bulk_adjust') < r.calls.findIndex(c => c.action === 'archive_product'), 'تسجيل الجرد بيحصل قبل الأرشفة');
    const ac = r.calls.filter(c => c.action === 'archive_product');
    is(ac.length === 1 && ac[0].method === 'POST' && JSON.stringify(ac[0].body.productIds) === JSON.stringify(['gid://shopify/Product/11']) && ac[0].body.employee === 'Ahmed_Ibraheem',
      'نداء archive_product واحد بـ productId الصح والموظف', JSON.stringify(ac.map(c => c.body)));
    // قايمة الألوان بدون فلتر: «co1 black» بيطابق لونين بس والقايمة لازم تعرض كل الألوان (٤)
    await r.page.fill('#colorInput', 'co1 black'); await r.page.press('#colorInput', 'Enter');
    await r.page.waitForSelector('tr[data-ckey]');
    is(await r.page.locator('tr[data-ckey]').count() === 4, 'الفلتر المكتوب مابيخبّيش ألوان — القايمة بتعرض كل ألوان الكود', String(await r.page.locator('tr[data-ckey]').count()));
    is(!(await r.page.locator('#colorPickerTitle').innerText()).includes(' من '), 'العنوان من غير «N من M»');
    is(r.calls.filter(c => c.action === 'get_color_variants').length === 4, 'الرجوع لقايمة الألوان بتحديث (تحميل Navy + Beige + تحديث بعد الأرشفة + بحث black)');
    await r.ctx.close();
  }
  // نافذة تأكيد «الجرد مظبوط لكل المقاسات» — تصميم .cf-* + بتتمرّر جوّه نفسها
  {
    const r = await openColor();
    await r.page.setViewportSize({ width: 1100, height: 520 });
    await r.page.fill('#colorInput', 'co1 beig'); await r.page.press('#colorInput', 'Enter');
    await r.page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    await r.page.evaluate(() => colorSetAll(true));
    await r.page.click('#colorConfirmBtn');
    await r.page.waitForSelector('#confirmOverlay.open .cf-tbl');
    is(await r.page.locator('#confirmBody .cf-tbl tbody tr').count() === 2, 'جدول مقاسات: صف لكل مقاس');
    is((await r.page.locator('#confirmBody .cf-tbl thead th').allInnerTexts()).join('|') === 'المقاس|على الرف|الجرد الفعلي|الفرق|الحالة', 'أعمدة الجدول: المقاس · على الرف · الجرد الفعلي · الفرق · الحالة');
    is(await r.page.locator('#confirmBody .cf-trio, #confirmBody .cf-cell').count() === 0, 'اتشالت مربعات الملخّص');
    is(!(await r.page.locator('#confirmBody').innerText()).includes('بيسجّل تاريخ الجرد بس'), 'اتشالت جملة «مظبوط بيسجّل…»');
    is(await r.page.locator('#confirmBody .cf-prod-link').count() === 1 && await r.page.locator('#confirmBody .sku-copy').count() === 1, 'كود المنتج رابط + زرار نسخ');
    is((await r.page.locator('#confirmBody .cf-img').boundingBox()).width >= 150, 'صورة المنتج أكبر');
    is(await r.page.locator('#confirmBody .cf-emp').count() === 1 && await r.page.locator('#confirmBody .cf-prod').count() === 1, 'المنتج بالنص + الموظف');
    const box = await r.page.locator('#confirmOverlay .modal').boundingBox();
    const okb = await r.page.locator('#confirmOkBtn').boundingBox();
    is(box.y >= 0 && box.y + box.height <= 520 && okb.y + okb.height <= 520, 'النافذة جوّه الشاشة وزرار التأكيد ظاهر (viewport قصير)', JSON.stringify({ box, okb }));
    await r.page.waitForTimeout(600);
    if (process.env.SHOTS) await r.page.screenshot({ path: process.env.SHOTS + '/confirm-color.png' });
    await r.ctx.close();
  }
  // v1.88.0 — قايمة ألوان الكود جدول بمخزن + مربع إجمالي المتوقع على الرف
  console.log('\n㉒ جرد لون كامل — جدول الألوان · إجمالي المتوقع (v1.88.0)');
  {
    const r = await openColor();
    await r.page.fill('#colorInput', 'co1'); await r.page.press('#colorInput', 'Enter');
    await r.page.waitForSelector('tr[data-ckey]');
    is(await r.page.locator('#colorGrid table.color-pick-tbl').count() === 1, 'قايمة الألوان جدول');
    const heads = await r.page.locator('#colorGrid thead th').allInnerTexts();
    is(['اللون','الحالة','المقاسات وآخر جرد','المخزون'].every(h => heads.includes(h)), 'أعمدة الجدول', JSON.stringify(heads));
    const first = r.page.locator('tr[data-ckey]').first();
    is(await first.locator('.sug-q').count() === 3, 'المخزن: ٣ مربعات (Available · Committed · On hand) زي قايمة البحث');
    is(await first.locator('.sug-q:visible').count() === 3, 'المربعات ظاهرة');
    is(await first.locator('.item-thumb').count() === 1, 'صورة اللون');
    if (process.env.SHOTS) await r.page.screenshot({ path: process.env.SHOTS + '/color-table.png' });
    await r.page.fill('#colorInput', 'co1 beig'); await r.page.press('#colorInput', 'Enter');
    await r.page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    const tot = await r.page.locator('#colorExpTotal').innerText();
    const sum = await r.page.evaluate(() => colorRows().reduce((a, x) => a + x.expected, 0));
    is(tot.trim() === String(sum), 'إجمالي المتوقع على الرف = مجموع عمود المتوقع', tot + ' / ' + sum);
    const bg = await r.page.locator('#colorExpBox').evaluate(el => getComputedStyle(el).backgroundColor);
    is(bg !== 'rgba(0, 0, 0, 0)' && bg !== 'rgb(255, 255, 255)', 'المربع ملوّن (أصفر)', bg);
    if (process.env.SHOTS) await r.page.screenshot({ path: process.env.SHOTS + '/color-exp.png' });
    await r.ctx.close();
  }

  console.log('\n㉓ جرد لون كامل — زرار/نوافذ حسب المحتوى · مقاسات فعلية · صورة full screen (v1.89.0)');
  {
    const r = await openColor();
    const p = r.page;
    await p.fill('#colorInput', 'co1'); await p.press('#colorInput', 'Enter');
    await p.waitForSelector('tr[data-ckey]');
    if (process.env.SHOTS) await p.locator('#colorGrid').screenshot({ path: process.env.SHOTS + '/picker.png' });
    const heads = await p.locator('#colorGrid thead th').allInnerTexts();
    is(heads.join('|') === ['اللون','الحالة','المقاسات وآخر جرد','المخزون'].join('|'), 'عمود المقاسات وآخر جرد مدموج', heads.join('|'));
    const chips = await p.locator('tr[data-ckey]').first().locator('.color-sz-chip').allInnerTexts();
    is(chips.length > 0 && chips.every(t => t.trim() && !t.includes('مقاس')), 'المقاسات الفعلية chips مش «N مقاس»', chips.join(','));
    // ── v1.91.0: دمج المقاسات + آخر جرد
    {
      const htmlSame = await p.evaluate(() => { const g = [...colorData.groups.values()][0]; g.variants.forEach(v => { v.lastAuditDate = '2026-11-01T10:00:00Z'; v.lastAuditEmployee = 'Abo_Selim'; }); renderColorPicker(); return document.querySelector('tr[data-ckey]').innerText; });
      is((htmlSame.match(/Abo Selim/g) || []).length === 1, 'بيانات جرد متطابقة = مرة واحدة بدون تكرار', htmlSame);
      const n = await p.evaluate(() => { const g = [...colorData.groups.values()][0]; g.variants[0].lastAuditDate = null; g.variants[0].lastAuditEmployee = null; renderColorPicker(); const r = document.querySelector('tr[data-ckey]'); return { lines: r.querySelectorAll('.csa-line').length, total: g.variants.length, txt: r.innerText }; });
      is(n.lines === n.total && n.lines > 1, 'بيانات مختلفة = سطر لكل مقاس', JSON.stringify(n));
      is(n.txt.includes('لم يُجرد') && n.txt.includes('Abo Selim'), 'سطر «لم يُجرد» وسطر بالموظف');
    }
    // ── v1.91.0: زرار «جرد لون كامل» في الأولويات
    {
      const btn = await p.evaluate(() => { priorityShown = [{ sku: 'CO1 / Beige / 42', productId: 1 }]; return typeof openColorFromPriorityIdx === 'function' && /data-prio="color"/.test(document.documentElement.innerHTML + String(renderPriorityTable)); });
      is(btn, 'زرار جرد لون كامل موجود في صف الأولويات');
      await p.evaluate(() => { priorityShown = [{ sku: 'CO1 / Beige / 42', productId: 1 }]; openColorFromPriorityIdx(0); });
      await p.waitForSelector('#colorDetail', { state: 'visible' });
      is(await p.evaluate(() => colorSel && colorData.code.toLowerCase() === 'co1' && colorSel.includes('beige')), 'فتح لون Beige من الأولويات', await p.evaluate(() => String(colorSel)));
      await p.evaluate(() => { colorSel = null; colorResetSession(); renderColorPicker(); });
    }
    // صورة الصف: فتح lightbox بس من غير فتح اللون
    await p.evaluate(() => { for (const g of colorData.groups.values()) g.image = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#94a3b8"/></svg>'); renderColorPicker(); });
    const thumb = p.locator('tr[data-ckey] img.item-thumb').first();
    await thumb.click();
    is(await p.locator('#imageLightboxOverlay.open').count() === 1, 'الضغط على الصورة بيفتح full screen');
    is(await p.evaluate(() => !colorSel), 'ومفتحش اللون');
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/lightbox.png' });
    await p.evaluate(() => closeImageLightbox());
    await p.fill('#colorInput', 'co1 beig'); await p.press('#colorInput', 'Enter');
    await p.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
    await p.evaluate(() => colorSetAll(true));
    const sel = await p.evaluate(() => colorRows().filter(x => x.selected).length);
    let t = (await p.locator('#colorConfirmBtn').innerText()).trim();
    is(t.startsWith('✅ تسجيل الجرد مظبوط') && !(await p.locator('#colorConfirmBtn.is-adjust').count()), 'كله مظبوط ← زرار «مظبوط» أخضر', t);
    if (process.env.SHOTS) await p.locator('#colorBar').screenshot({ path: process.env.SHOTS + '/btn1-ok.png' });
    await p.evaluate(() => { const x = colorRows()[0]; colorApplyCount(x.variantId, x.expected + 2); });
    t = (await p.locator('#colorConfirmBtn').innerText()).trim();
    is(t.includes('تسجيل الجرد وتعديل 1 مقاس') && t.includes('مظبوط') && await p.locator('#colorConfirmBtn.is-adjust').count() === 1, 'مختلط ← «تسجيل الجرد وتعديل…» كهرماني', t);
    is((await p.locator('#colorConfirmEff').innerText()).includes('+2'), 'سطر الأثر بيقول +2');
    if (process.env.SHOTS) await p.locator('#colorBar').screenshot({ path: process.env.SHOTS + '/btn2-mixed.png' });
    await p.evaluate(() => { const x = colorRows()[1]; const l = colorLive.get(x.variantId); colorLive.set(x.variantId, { ...l, available: 5, onHand: 5 + (l.committed || 0) }); colorEdits.set(x.variantId, 4); updateColorButtons(); });
    is(await p.locator('#colorConfirmBtn.is-short').count() === 1, 'عجز ← الزرار أحمر');
    if (process.env.SHOTS) await p.locator('#colorBar').screenshot({ path: process.env.SHOTS + '/btn3-short.png' });
    await p.evaluate(() => { colorRows().forEach(x => colorApplyCount(x.variantId, x.expected + 1)); });
    t = (await p.locator('#colorConfirmBtn').innerText()).trim();
    is(t.startsWith('🔧 تعديل ') && !t.includes('مظبوط'), 'كله تعديل ← «🔧 تعديل N مقاس»', t);
    // 📌 عمود المقاس ثابت: بعد تمرير الجدول أفقيًا مكانه على الشاشة ما يتغيّرش
    await p.setViewportSize({ width: 800, height: 800 });
    const stk = await p.evaluate(async () => {
      const sc = document.querySelector('#colorTbl').closest('.tbl-scroll');
      const cell = document.querySelector('#colorBody tr td:nth-child(2)');
      const before = cell.getBoundingClientRect().right;
      sc.scrollLeft = -200; await new Promise(r => setTimeout(r, 100));
      const after = cell.getBoundingClientRect().right;
      return { before, after, pos: getComputedStyle(cell).position, can: sc.scrollWidth > sc.clientWidth };
    });
    is(stk.can && stk.pos === 'sticky' && Math.abs(stk.before - stk.after) < 2, 'عمود المقاس ثابت مع التمرير الأفقي', JSON.stringify(stk));
    await p.evaluate(() => { colorSugSeq++; colorSugClose(); });
    await p.locator('#colorConfirmBtn').click();
    await p.waitForSelector('#confirmOverlay.open');
    const hdr = await p.locator('#confirmHeader').innerText();
    const ok = (await p.locator('#confirmOkBtn').innerText()).trim();
    is(hdr.includes('تأكيد تعديل الأرصدة') && ok.startsWith('تنفيذ الجرد والتسجيل'), 'نافذة التأكيد بصياغة التعديل', hdr + ' | ' + ok);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/color-confirm-adjust.png' });
    await r.ctx.close();
  }
}

// ══════════════════════════════════════════════════════════════
console.log('\n㉔ أولويات المنتجات — تجميع باللون بمجموع Available (v1.96.0)');
{
  const NOW = new Date().toISOString();
  const row = (pid, sku, a, c, last, st) => ({ variantId: 'gid://shopify/ProductVariant/' + sku.replace(/\W+/g, ''), productId: 'gid://shopify/Product/' + pid, sku, productTitle: sku.split(' / ').slice(0, 2).join(' / '), available: a, committed: c, lastAuditDate: last, inventoryItemId: 'gid://shopify/InventoryItem/' + pid, ...(st ? { productStatus: st } : {}) });
  const EX = [
    row(3001, 'ZZ1 / Green / 42', 0, 0, null, 'ACTIVE'), row(3001, 'ZZ1 / Green / 43', 0, 0, null, 'ACTIVE'),
    row(3002, 'ZZ2 / Red / 42', 1, 0, null, 'ARCHIVED'), row(3002, 'ZZ2 / Red / 43', 0, 0, NOW, 'ARCHIVED'),
    row(3003, 'ZZ3 / Blue / 42', 15, 0, null, 'DRAFT'),
    row(3004, 'ZZ4 / Pink / 42', 0, 0, NOW, 'ACTIVE'),
  ];
  const { ctx, page, calls, errors } = await makePage({ prioExtra: EX });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabProd');
  const names = async () => (await page.locator('#prodBody tr.priority-row .prod-name').allInnerTexts()).map(t => t.trim());
  is((await page.locator('#mainTabProd').innerText()).includes('أولويات المنتجات') && (await page.locator('#mainTabPriority').innerText()).includes('أولويات المقاسات'), 'أسماء التابين');
  await page.click('#mainTabProd');
  await page.waitForSelector('#prodBody tr.priority-row', { timeout: 5000 });
  is(calls.filter(c => c.action === 'get_audit_priorities').length === 1, 'نداء واحد لـ get_audit_priorities (بيانات مشتركة)');
  const n1 = await names();
  is(JSON.stringify(n1.map(t => t.split(' / ')[0])) === JSON.stringify(['ZZ1', 'ZZ2', 'AA1', 'BB2']), 'الترتيب: مجموع Available تصاعدي (٠ ١ ٤ ٩)', JSON.stringify(n1));
  is(!n1.some(t => t.startsWith('ZZ3')) && !n1.some(t => t.startsWith('ZZ4')), 'ZZ3 (15 > الحد 10) وZZ4 (اتجرد حديثًا) مش ظاهرين');
  is(await page.locator('#prodResultsCount').innerText() === '4', 'عدّاد النتائج = ٤');
  const lv = await page.locator('#prodBody tr.priority-row .prod-lvl').allInnerTexts();
  is(lv.join(',') === '0,1,4,9', 'عمود Available = مجموع المقاسات', lv.join(','));
  is(await page.locator('#prodBody tr.priority-row').first().locator('.color-sz-chip').count() === 2, 'مقاسات اللون كلها معروضة (chips) — عمود «المقاسات وآخر جرد» المدمج');
  is(await page.locator('#prodStatsContent .priority-stat-chip').count() === 4, 'شرائح المستوى: ٤ (٠ ١ ٤ ٩)');
  // v1.99.0 — ترتيب الأعمدة · عمود الصورة · شريط التحكم
  const ths = (await page.locator('#prodHeadRow th').allInnerTexts()).map(t => t.trim());
  is(ths[0].includes('الصورة') && ths[1].includes('اللون') && ths[2].includes('حالة') && ths[3].includes('Available') && ths[4].includes('Committed') && ths[5].includes('المقاسات وآخر جرد') && ths[6].includes('إجراءات'), 'ترتيب أعمدة أولويات المنتجات الجديد', ths.join(' | '));
  is(await page.locator('#prodBody tr.priority-row').first().locator('.prod-img').count() === 1, 'عمود الصورة موجود (placeholder لو مفيش صورة)');
  is(await page.locator('.ctl-bar .ctl-left #prodFreshMount').count() === 1 && await page.locator('.ctl-bar .ctl-right #prodThreshold').count() === 1, 'شريط تحكّم منفصل: التحديث شمال والعتبة يمين (المنتجات)');
  is(await page.locator('.ctl-bar .ctl-left #priorityFreshMount').count() === 1 && await page.locator('.ctl-bar .ctl-right #priorityThreshold').count() === 1, 'شريط تحكّم منفصل: التحديث شمال والعتبة يمين (المقاسات)');
  is(await page.locator('.tbl-bar #prodThreshold, .tbl-bar #priorityThreshold, .tbl-bar #prodFreshMount, .tbl-bar #priorityFreshMount').count() === 0, 'العتبة والتحديث مش جوّه شريط النتائج');
  is(await page.locator('#prodHeadRow th[data-fk="available"], #prodHeadRow th[data-fk="committed"]').count() === 2, 'فلتر رأس العمود على Available وCommitted (المنتجات)');
  is(await page.locator('#prodBody .prod-sub').count() === 0 && !(await page.locator('#prodBody').innerText()).includes('محتاج جرد'), 'جملة «N من M مقاس محتاج جرد» اتشالت');
  is(await page.evaluate(() => { const sc = document.querySelector('#prodTbl').closest('.tbl-scroll'); return sc.scrollWidth <= sc.clientWidth + 1; }), 'جدول المنتجات داخل حاوية بلا سكرول أفقي (العمود الأخير ما بيخرجش)');
  // الحالة: Worker بيرجّع حالة → بادج، وغير كده «غير معروف»
  const st = await page.locator('#prodBody tr.priority-row .prod-st').allInnerTexts();
  is(st.join('|') === 'Active|Archived|غير معروف|غير معروف', 'حالة المنتج معروضة (والناقصة «غير معروف»)', st.join('|'));
  // المؤرشف ظاهر (مفيش استبعاد) + فلتر الحالة
  is(n1.some(t => t.startsWith('ZZ2')), 'المؤرشف ظاهر افتراضيًا');
  await page.evaluate(() => { PROD_T.ms.status.add('ARCHIVED'); tblChanged(PROD_T); });
  is(JSON.stringify((await names()).map(t => t.split(' / ')[0])) === JSON.stringify(['ZZ2']), 'فلتر الحالة Archived → ZZ2 بس');
  await page.evaluate(() => { PROD_T.ms.status.clear(); tblChanged(PROD_T); });
  // لحد Available = الكل
  await page.selectOption('#prodCap', 'all');
  is((await names()).some(t => t.startsWith('ZZ3')), '«الكل» → ZZ3 (15) بيظهر');
  await page.selectOption('#prodCap', '10');
  // شريحة مستوى
  await page.evaluate(() => toggleProdChip('1'));
  is(JSON.stringify((await names()).map(t => t.split(' / ')[0])) === JSON.stringify(['ZZ2']), 'شريحة Available = 1 → ZZ2 بس');
  await page.evaluate(() => toggleProdChip('1'));
  // زرار «جرد لون كامل» موجود في كل صف
  is(await page.locator('#prodBody [data-prod="color"]').count() === 4, 'زرار «جرد لون كامل» في كل صف');
  // التزامن بعد تسجيل لون كامل: ZZ1 يختفي + نافذة «التالي»
  await page.evaluate(() => {
    prodMode = { active: true, productId: 'gid://shopify/Product/3001' };
    priorityData.filter(v => v.productId === 'gid://shopify/Product/3001').forEach(v => prodSyncAudit(v.variantId, new Date().toISOString()));
    prodAfterColor(['gid://shopify/Product/3001']);
  });
  is(!(await names()).some(t => t.startsWith('ZZ1')), 'اللون اللي اتجرد اختفى من الطابور محليًا');
  is(await page.locator('#postAuditOverlay.open').count() === 1 && (await page.locator('#btnNextPriorityText').innerText()).includes('ZZ2'), 'نافذة «التالي في الطابور» بتشاور على ZZ2', await page.locator('#btnNextPriorityText').innerText());
  is(await page.locator('#btnSameProduct').isHidden(), 'زرار «باقي المقاسات» مخفي');
  // تاب المقاسات لسه شغّال بنفس البيانات
  await page.evaluate(() => closePostAuditPopup());
  await page.click('#mainTabPriority');
  await page.waitForSelector('#priorityBody .priority-row');
  is(await page.locator('#priorityBody .priority-row').count() > 0, 'تاب أولويات المقاسات شغّال');
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}


// ══════════════════════════════════════════════════════════════
console.log('\n㉕ كاش الأولويات + زرار «تحديث» الموحّد + فحص التغليف بالتوازي (v1.97.0)');
{
  const { ctx, page, calls, errors } = await makePage({ prioCachedAgo: 4, prioDelayMs: 600, shelf: {} });
  await page.goto(`${BASE}/${PAGE}`);
  await page.waitForSelector('#mainTabPriority');
  await page.click('#mainTabPriority');
  await page.waitForSelector('#priorityBody .priority-row', { timeout: 8000 });
  const pr = calls.filter(c => c.action === 'get_audit_priorities'), sh = calls.filter(c => c.action === 'get_audit_shelf');
  is(pr.length === 1 && pr[0].params.refresh === undefined, 'فتح التاب بيطلب من غير refresh (كاش الـ Worker مقبول)');
  is(sh.length === 1, 'مسح التغليف اتنادى (بالتوازي)');
  is(await page.locator('#priorityFresh .eco-qref').count() === 1 && await page.locator('#prodFresh .eco-qref').count() === 1, 'وحدة «آخر تحديث منذ» + زرار «تحديث» في التابين (نفس باقي الأدوات)');
  is(await page.locator('#priorityRefreshBtn.priority-refresh-btn, #prodRefreshBtn.priority-refresh-btn, #priorityTimestamp, #prodTimestamp').count() === 0, 'الزرار والبادج القديمين اتشالوا');
  const txt = await page.locator('#priorityFreshAgo').innerText();
  is(/4|٤/.test(txt), 'العمر بيتحسب من cachedAt بتاع الـ Worker (٤ دقايق)', txt);
  await page.click('#priorityFresh .eco-qref');
  await page.waitForTimeout(1500);
  const pr2 = calls.filter(c => c.action === 'get_audit_priorities');
  is(pr2.length === 2 && pr2[1].params.refresh === '1', 'زرار «تحديث» بيبعت refresh=1', JSON.stringify(pr2.map(c => c.params)));
  is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
  await ctx.close();
}

// ═══════════════════════════════════════════════════
console.log('\n㉖ قطع في المكتب — تنبيه + «المتوقع بعد استبعاد المكتب» (v1.98.0)');
{
  const LINE = (o = {}) => ({ kind: 'cancelled', orderId: '68399', orderName: '#68399', machine: 'S1', qty: 1, delta: -1, since: '2026-12-04T16:43:22Z', unknown: false, note: null, ...o });
  const INFO = (o = {}) => ({ sku: VARIANT.sku, delta: -1, inOffice: 1, addBack: 0, missing: 0, unknownQty: 0, lines: [LINE()], ...o });
  const OFF = { [VARIANT.id]: INFO() };
  const scan = async (page) => {
    await page.goto(`${BASE}/${PAGE}`);
    await page.waitForSelector('#entryInput');
    await page.fill('#entryInput', '12345678');
    await page.press('#entryInput', 'Enter');
    await page.waitForSelector('#results.visible', { timeout: 5000 });
    await page.waitForFunction(() => document.getElementById('qtyShelf').textContent.trim() !== '—', null, { timeout: 5000 });
  };
  // ── فيه قطع في المكتب
  {
    const { ctx, page, calls, errors } = await makePage({ office: OFF });
    await scan(page);
    await page.waitForSelector('#qtyShelfAdj', { state: 'visible', timeout: 5000 });
    is((await page.locator('#qtyShelf').innerText()).trim() === '5', 'الرقم الرسمي ما اتغيّرش (٥)');
    is((await page.locator('#qtyShelfAdj').innerText()).includes('4'), 'سطر «بعد استبعاد المكتب» = ٤ (٥ − ١)', await page.locator('#qtyShelfAdj').innerText());
    const box = await page.locator('#officeBox').innerText();
    is(/قطع مرتجعات موجودة في المكتب/.test(box) && box.includes('#68399') && /ملغي/.test(box), 'صندوق التنبيه بالأوردر ونوعه', box);
    is(await page.locator('#officeBox a[href*="68399"]').count() === 1, 'رقم الأوردر لينك لشوبيفاي');
    const oc = calls.filter(c => c.action === 'get_office_pieces');
    is(oc.length === 1 && oc[0].worker === 'warehouse' && oc[0].auth === `Bearer ${SECRET}` && oc[0].params.refresh === undefined, 'نداء واحد لـ Worker المرتجعات بسر الهب ومن غير refresh', JSON.stringify(oc));
    // نافذة «الجرد مظبوط»
    await page.click('#btnAuditOk');
    await page.waitForSelector('#confirmOverlay.open', { timeout: 3000 });
    const cb = await page.locator('#confirmBody').innerText();
    is(cb.includes('في المكتب') && cb.includes('4'), 'نافذة «الجرد مظبوط» فيها تنبيه المكتب والرقم ٤', cb);
    await page.click('#confirmCancelBtn');
    // تعديل −١ = قطع المكتب بالظبط
    await page.click('#btnWantAdjust');
    await page.fill('#deltaInput', '-1');
    await page.dispatchEvent('#deltaInput', 'input');
    await page.click('#btnApplyAdjust');
    await page.waitForSelector('#confirmOverlay.open', { timeout: 3000 });
    const ab = await page.locator('#confirmBody').innerText();
    is(/هو قطع المكتب بالظبط/.test(ab), 'تعديل −١ = قطع المكتب → «مش عجز حقيقي، متعدّلش»', ab);
    await page.click('#confirmOkBtn');
    await wait(500);
    const adj = calls.find(c => c.action === 'adjust_inventory');
    is(!!adj && /\[قطع في المكتب 1\]/.test(adj.body?.notes || ''), 'سبب التعديل في السجل فيه [قطع في المكتب 1]', JSON.stringify(adj?.body?.notes));
    is(errors.length === 0, 'صفر أخطاء في الكونسول', errors.join(' | '));
    await ctx.close();
  }
  // ── مفيش قطع
  {
    const { ctx, page, errors } = await makePage({ office: {} });
    await scan(page);
    await page.waitForFunction(() => /مفيش قطع في المكتب/.test(document.getElementById('officeBox').textContent), null, { timeout: 5000 });
    is(await page.locator('#qtyShelfAdj').isHidden(), 'مفيش سطر استبعاد لما مفيش قطع');
    is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
    await ctx.close();
  }
  // ── Worker قديم / فاشل: تنبيه صريح مش صفر، والجرد مكمّل
  for (const mode of ['old', 'fail']) {
    const { ctx, page } = await makePage({ officeMode: mode });
    await scan(page);
    await page.waitForFunction(() => document.getElementById('officeBox').classList.contains('is-err'), null, { timeout: 5000 });
    const t = await page.locator('#officeBox').innerText();
    is(mode === 'old' ? t.includes('1.15.0') : t.includes('تعذّر'), `Worker ${mode}: رسالة صريحة`, t);
    is(!/مفيش قطع في المكتب/.test(t) && await page.locator('#qtyShelfAdj').isHidden(), `Worker ${mode}: مش بيتقري «مفيش قطع»`);
    is(await page.locator('#btnAuditOk').isEnabled(), `Worker ${mode}: الجرد مش متحجوب`);
    await page.click('#btnAuditOk');
    await page.waitForSelector('#confirmOverlay.open', { timeout: 3000 });
    is((await page.locator('#confirmBody').innerText()).includes('قطع المكتب'), `Worker ${mode}: نافذة التأكيد فيها تنبيه الفحص`);
    await ctx.close();
  }
  // ── أوردر معدّل بقطعة اتضافت (delta موجب) + بيانات ناقصة
  {
    const add = { [VARIANT.id]: INFO({ delta: 1, inOffice: 0, addBack: 1, lines: [LINE({ kind: 'edited_added', delta: 1 })] }) };
    const { ctx, page } = await makePage({ office: add, officePartial: true });
    await scan(page);
    await page.waitForSelector('#qtyShelfAdj', { state: 'visible', timeout: 5000 });
    is((await page.locator('#qtyShelfAdj').innerText()).includes('6'), 'قطعة اتضافت بعد التغليف: المتوقع بعد التصحيح ٦');
    const t = await page.locator('#officeBox').innerText();
    is(t.includes('محسوبة «مغلّفة»') && t.includes('الفحص ناقص') && t.includes('#9999'), 'تنبيه الإضافة + «الفحص ناقص» بالأوردر اللي فشل', t);
    await ctx.close();
  }
  // ── زرار «تحديث» بيبعت refresh=1
  {
    const { ctx, page, calls } = await makePage({ office: OFF });
    await scan(page);
    await page.waitForSelector('#qtyShelfAdj', { state: 'visible', timeout: 5000 });
    await page.click('#refreshBtn');
    await wait(800);
    const oc = calls.filter(c => c.action === 'get_office_pieces');
    is(oc.length === 2 && oc[1].params.refresh === '1', '«تحديث» بيتخطّى كاش قطع المكتب (refresh=1)', JSON.stringify(oc.map(c => c.params)));
    await ctx.close();
  }
  // ── جرد لون كامل
  {
    const V = (sku, pid, o = {}) => ({ variantId: 'gid://shopify/ProductVariant/' + sku.replace(/\W+/g, ''), productId: 'gid://shopify/Product/' + pid,
      inventoryItemId: 'gid://shopify/InventoryItem/' + sku.replace(/\W+/g, ''), sku, barcode: '1' + Math.abs(sku.length * 7919),
      variantTitle: sku.split('/').pop().trim(), productTitle: 'CO1', productStatus: 'ACTIVE', vendor: 'Columbia', image: null,
      available: 0, committed: 0, onHand: 0, lastAuditDate: null, lastAuditEmployee: null, ...o });
    const COLOR = [
      V('CO1 / Beige / 42', 11, { available: 3, onHand: 3 }),
      V('CO1 / Beige / 43', 11, { available: 2, onHand: 2 }),
      V('CO1 / Beige / 44', 11, { available: 4, onHand: 4 }),
    ];
    const vid = n => 'gid://shopify/ProductVariant/CO1Beige' + n;
    const colorOff = {
      [vid(42)]: INFO({ sku: 'CO1 / Beige / 42', delta: -1, inOffice: 1, lines: [LINE({ sku: 'CO1 / Beige / 42' })] }),
      [vid(43)]: INFO({ sku: 'CO1 / Beige / 43', delta: 0, inOffice: 0, unknownQty: 1, lines: [LINE({ kind: 'edited', delta: 0, unknown: true, qty: 1, note: 'مفيش لقطة تغليف' })] }),
    };
    const open = async (opts) => {
      const r = await makePage({ color: COLOR, ...opts });
      await r.page.goto(`${BASE}/${PAGE}`);
      await r.page.waitForSelector('#mainTabColor');
      await r.page.click('#mainTabColor');
      await r.page.fill('#colorInput', 'co1 beig'); await r.page.press('#colorInput', 'Enter');
      await r.page.waitForSelector('#colorBody tr[data-vid]', { timeout: 5000 });
      await r.page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 5000 });
      return r;
    };
    {
      const { ctx, page, calls, errors } = await open({ office: colorOff });
      await page.waitForFunction(() => document.querySelector('#colorBody .office-chip'), null, { timeout: 5000 });
      const r42 = await page.locator('#colorBody tr[data-vid]').nth(0).locator('.c-exp').innerText();
      is(r42.includes('3') && r42.includes('مكتب') && r42.includes('2'), 'المقاس ٤٢: المتوقع ٣ + شارة «−١ مكتب → ٢»', r42);
      const r43 = await page.locator('#colorBody tr[data-vid]').nth(1).locator('.c-exp').innerText();
      is(r43.includes('مكتب ؟'), 'المقاس ٤٣ (بيانات ناقصة): شارة «مكتب ؟» بلا رقم', r43);
      is((await page.locator('#colorBody tr[data-vid]').nth(2).locator('.c-exp').innerText()).trim() === '4', 'مقاس بلا قطع مكتب = رقمه بس');
      is((await page.locator('#colorExpTotal').innerText()).trim() === '9' && (await page.locator('#colorExpOffice').innerText()).includes('8'), 'إجمالي المتوقع الرسمي ٩ وتحته «بعد استبعاد المكتب: ٨»', await page.locator('#colorExpOffice').innerText());
      const nt = await page.locator('#colorNotices').innerText();
      is(nt.includes('42') && nt.includes('قطع مرتجعات موجودة في المكتب') && nt.includes('مش مؤكد'), 'تنبيهات اللون: المقاس ٤٢ بقطعه والمقاس ٤٣ «مش مؤكد»', nt);
      is(calls.filter(c => c.action === 'get_office_pieces').length === 1, 'نداء واحد لقطع المكتب للون كله');
      // تأكيد: المقاس ٤٢ معدّل −١ = قطع المكتب
      await page.click('#colorSelAllBtn');
      await page.fill('#colorBody tr[data-vid]:nth-child(1) .color-count', '2');
      await page.press('#colorBody tr[data-vid]:nth-child(1) .color-count', 'Enter');
      await page.click('#colorConfirmBtn');
      await page.waitForSelector('#confirmOverlay.open', { timeout: 5000 });
      const cb = await page.locator('#confirmBody').innerText();
      is(/هو قطع المكتب بالظبط/.test(cb) && cb.includes('42'), 'نافذة التأكيد: الفرق −١ في ٤٢ = قطع المكتب «متعدّلش»', cb);
      await page.click('#confirmOkBtn');
      await wait(900);
      const ba = calls.find(c => c.action === 'bulk_adjust');
      const it42 = (ba?.body?.items || []).find(i => /42/.test(i.sku));
      is(/\[قطع في المكتب 1\]/.test(it42?.notes || ''), 'ملاحظة السجل للمقاس ٤٢ فيها [قطع في المكتب 1]', JSON.stringify(it42?.notes));
      is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
      await ctx.close();
    }
    {
      const { ctx, page } = await open({ officeMode: 'old' });
      await page.waitForFunction(() => /1\.15\.0/.test(document.getElementById('colorNotices').textContent), null, { timeout: 5000 });
      is((await page.locator('#colorExpOffice').innerText()).trim() === '', 'Worker قديم: مفيش رقم «بعد استبعاد» كاذب');
      is(await page.locator('#colorBody .office-chip').count() === 0, 'Worker قديم: مفيش شارات');
      await ctx.close();
    }
  }
}

// ═══════════════════════════════════════════════════
console.log('\n㉗ قطع في المكتب — الجرد الجماعي (v1.102.0)');
{
  const V = (n, o = {}) => ({ variantId: 'gid://shopify/ProductVariant/BK' + n, productId: 'gid://shopify/Product/77',
    inventoryItemId: 'gid://shopify/InventoryItem/BK' + n, sku: 'BK1 / Black / ' + n, barcode: '5550000' + n, variantTitle: String(n),
    productTitle: 'BK1', productStatus: 'ACTIVE', vendor: 'Columbia', image: null, available: 3, committed: 0, onHand: 3, lastAuditDate: null, ...o });
  const BK = [V(42), V(43), V(44, { available: 4, onHand: 4 })];
  const vid = n => 'gid://shopify/ProductVariant/BK' + n;
  const LINE = { kind: 'cancelled', orderId: '68399', orderName: '#68399', machine: 'S1', qty: 1, delta: -1, since: '2026-12-04T16:43:22Z', unknown: false, note: null };
  const OFF = { [vid(42)]: { sku: 'BK1 / Black / 42', delta: -1, inOffice: 1, addBack: 0, missing: 0, unknownQty: 0, lines: [LINE] } };
  const run = async (opts) => {
    const r = await makePage({ color: BK, bulkVariants: BK, ...opts });
    await r.page.goto(`${BASE}/${PAGE}`);
    await r.page.waitForSelector('#mainTabBulk');
    await r.page.click('#mainTabBulk');
    await r.page.waitForFunction(() => typeof bulkIndex !== 'undefined' && bulkIndex && !document.getElementById('bulkLoadOverlay').classList.contains('open'), null, { timeout: 8000 });
    // مسح مقاس ٤٢ و٤٤ (٤٣ بيدخل كـ«باقي المقاسات» معدود صفر)
    await r.page.evaluate(() => { for (const n of [42, 42, 42, 44, 44, 44, 44]) addBulkVariant(bulkIndex.byId.get('gid://shopify/ProductVariant/BK' + n)); });
    return r;
  };
  const compare = async (page) => {
    await page.click('#bulkCompareBtn');
    await page.waitForFunction(() => bulkComparedAt && !isUpdatingBulk, null, { timeout: 8000 });
  };
  {
    const { ctx, page, calls, errors } = await run({ office: OFF });
    is(calls.filter(c => c.action === 'get_office_pieces').length === 0, 'قبل «قارن»: صفر نداء لقطع المكتب');
    await compare(page);
    const oc = calls.filter(c => c.action === 'get_office_pieces');
    is(oc.length === 1 && oc[0].worker === 'warehouse' && oc[0].params.refresh === '1', 'المقارنة بتنادي قطع المكتب مرة واحدة (refresh=1)', JSON.stringify(oc));
    const t = await page.locator('#bulkBody').innerText();
    is(await page.locator('#bulkBody .office-chip').count() === 1 && t.includes('مكتب'), 'شارة «بعد استبعاد المكتب» على صنف ٤٢ بس', t);
    is((await page.locator('#bulkBody tr', { hasText: '/ 42' }).locator('td').nth(5).innerText()).trim().startsWith('3'), 'المتوقع الرسمي ما اتغيّرش (٣)');
    const nt = await page.locator('#bulkNotices').innerText();
    is(nt.includes('قطع مرتجعات موجودة في المكتب') && nt.includes('BK1 / Black / 42'), 'تنبيه أحمر فوق الجدول بالـ SKU', nt);
    is(await page.locator('#bulkNotices .office-red').count() >= 1, 'التنبيه بثيم أحمر');
    // التنفيذ: ٤٢ معدود ٣ مقابل متوقع ٣ → خليه −١ بتعديل اليدوي = قطع المكتب
    await page.evaluate(() => setBulkManual('gid://shopify/ProductVariant/BK42', 2));
    await page.evaluate(() => { for (const r of bulkRows) bulkSelOverride.set(r.variantId, r.sku.endsWith('42') || r.sku.endsWith('44')); });
    await page.click('#bulkExecBtn');
    await page.waitForSelector('#confirmOverlay.open', { timeout: 5000 });
    const cb = await page.locator('#confirmBody').innerText();
    is(cb.includes('قطع في المكتب') && /هو قطع المكتب بالظبط/.test(cb) && cb.includes('BK1 / Black / 42'), 'نافذة التأكيد: ٤٢ تعديله = قطع المكتب بالظبط', cb);
    await page.click('#confirmOkBtn');
    await wait(900);
    const ba = calls.find(c => c.action === 'bulk_adjust');
    const it42 = (ba?.body?.items || []).find(i => /42/.test(i.sku)), it44 = (ba?.body?.items || []).find(i => /44/.test(i.sku));
    is(/\[قطع في المكتب 1\]/.test(it42?.notes || ''), 'ملاحظة السجل لصنف ٤٢ فيها [قطع في المكتب 1]', JSON.stringify(it42?.notes));
    is(!!it44 && !/قطع في المكتب/.test(it44.notes || ''), 'صنف ٤٤ بلا قطع مكتب: ملاحظته نضيفة');
    is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
    await ctx.close();
  }
  for (const mode of ['old', 'fail']) {
    const { ctx, page, errors } = await run({ officeMode: mode });
    await compare(page);
    const nt = await page.locator('#bulkNotices').innerText();
    is(mode === 'old' ? nt.includes('1.15.0') : nt.includes('تعذّر فحص قطع المكتب'), `Worker ${mode}: تنبيه صريح`, nt);
    is(await page.locator('#bulkBody .office-chip').count() === 0, `Worker ${mode}: مفيش شارات كاذبة`);
    is(await page.locator('#bulkExecBtn').isEnabled(), `Worker ${mode}: التنفيذ مش متحجوب`);
    await page.click('#bulkExecBtn');
    await page.waitForSelector('#confirmOverlay.open', { timeout: 5000 });
    is((await page.locator('#confirmBody').innerText()).includes('قطع المكتب'), `Worker ${mode}: نافذة التأكيد فيها تنبيه الفحص`);
    const jsErr = errors.filter(e => !/Failed to load resource/.test(e));   // 404/500 المقصودين من الـ Worker الوهمي
    is(jsErr.length === 0, `Worker ${mode}: صفر أخطاء JS`, jsErr.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page } = await run({ office: {} });
    await compare(page);
    is(await page.locator('#bulkBody .office-chip').count() === 0 && !/المكتب/.test(await page.locator('#bulkNotices').innerText()), 'مفيش قطع مكتب: صفر شارات وصفر تنبيه');
    await ctx.close();
  }
}

// ══════════════════════════════════════════════════════════════
console.log('\n㉘ §ARCHIVE + §SUGG (v1.118.0) — أرشفة اللون الصفري واقتراح باقي ألوان الكود');
{
  const SHOTS = process.env.SHOTS || '';
  const IMG = 'https://cdn.example.test/shoe.svg';
  const SVG = ('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#f3efe7"/><path d="M14 78c10-6 18-30 34-30 10 0 14 14 26 18 14 5 30 3 32 16v6H14z" fill="#a98c63"/></svg>');
  let n = 0;
  const V = (sku, pid, o = {}) => ({ variantId: 'gid://shopify/ProductVariant/' + (7000 + ++n), productId: 'gid://shopify/Product/' + pid,
    inventoryItemId: 'gid://shopify/InventoryItem/' + n, sku, barcode: String(60000000 + n), variantTitle: sku.split('/').pop().trim(),
    productTitle: sku.split('/').slice(0, 2).join('/'), productStatus: 'ACTIVE', vendor: 'Columbia', image: null, available: 0, committed: 0, onHand: 0,
    lastAuditDate: '2026-12-20T13:46:00Z', lastAuditEmployee: 'Ahmed_Ibraheem', ...o });
  const sizes = (color, pid, qty, o = {}) => qty.map((q, i) => V(`BL1 / ${color} / ${41 + i}`, pid, { available: q, onHand: q, image: IMG, ...o }));
  const BEIGE = sizes('Beige', 81, [0, 0, 0, 0, 0], { productStatus: 'DRAFT' });
  const BLACK = sizes('Black', 82, [1, 0, 2]);
  const GREEN = sizes('Green', 83, [1, 3]);
  const NAVY  = sizes('Navy', 84, [0, 0]);
  const GONE  = sizes('Red', 85, [0, 0], { productStatus: 'ARCHIVED' });
  const ALL = [...BEIGE, ...BLACK, ...GREEN, ...NAVY, ...GONE];

  const open = async (opts) => {
    const r = await makePage(opts);
    await r.page.setViewportSize({ width: 1440, height: 1000 });
    if (SHOTS && process.env.SHOT_FONTS) await r.page.route(/fonts\.googleapis\.com/, route => route.fulfill({ status: 200, contentType: 'text/css', body: fs.readFileSync(process.env.SHOT_FONTS, 'utf8') }));
    await r.page.route(/cdn\.example\.test/, route => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG }));
    await r.page.goto(`${BASE}/${PAGE}`);
    await r.page.waitForSelector('#mainTabColor');
    return r;
  };
  const shot = async (page, name, sel) => {
    if (!SHOTS) return;
    await wait(600);
    await page.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); colorSugClose(); });
    if (sel) await page.locator(sel).first().screenshot({ path: path.join(SHOTS, name + '.png') });
    else await page.screenshot({ path: path.join(SHOTS, name + '.png') });
  };
  const dialog = page => page.waitForSelector('#confirmOverlay.open', { timeout: 6000 });
  const openColor = async (page, name = 'Beige') => {
    await page.click('#mainTabColor');
    await page.fill('#colorInput', 'BL1'); await page.press('#colorInput', 'Enter');
    await page.click(`tr[data-ckey]:has-text("${name}")`);
    await page.waitForFunction(() => !colorBusy && colorComparedAt, null, { timeout: 6000 });
  };
  const confirmColor = async page => { await page.click('#colorSelAllBtn'); await page.click('#colorConfirmBtn'); await dialog(page); };

  // ── جرد لون كامل
  {
    const { ctx, page, calls, errors } = await open({ color: BEIGE });
    await openColor(page);
    await confirmColor(page);
    const body = await page.locator('#confirmBody').innerText();
    is(body.includes('سيتم تحويل المنتج للأرشيف'), 'لون كله صفر (Draft) → «سيتم تحويل المنتج للأرشيف»');
    is(await page.isChecked('#colorArchChk'), 'العلامة متحددة افتراضيًا');
    is((await page.locator('#confirmOkBtn').innerText()).includes('للأرشيف'), 'زرار التأكيد بيسمّي الأرشفة');
    await shot(page, '01-color-confirm-archive');
    await page.uncheck('#colorArchChk');
    is(!(await page.locator('#confirmOkBtn').innerText()).includes('للأرشيف'), 'شيل العلامة → الزرار رجع تسجيل بس');
    await page.check('#colorArchChk');
    await page.click('#confirmOkBtn');
    await page.waitForFunction(() => !colorBusy && !colorSel, null, { timeout: 8000 });
    const order = calls.filter(c => ['bulk_adjust', 'archive_product'].includes(c.action)).map(c => c.action);
    is(order.join() === 'bulk_adjust,archive_product', 'الجرد اتسجّل الأول وبعدين الأرشفة', order.join());
    is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, calls } = await open({ color: BEIGE });
    await openColor(page); await confirmColor(page);
    await page.uncheck('#colorArchChk'); await page.click('#confirmOkBtn');
    await wait(900);
    is(calls.some(c => c.action === 'bulk_adjust') && !calls.some(c => c.action === 'archive_product'), 'من غير العلامة: تسجيل بس، صفر أرشفة');
    await ctx.close();
  }
  for (const [label, opts] of [
    ['Committed مش صفر', { color: BEIGE.map((v, i) => i ? v : { ...v, committed: 1, onHand: 1, _packed: 1 }) }],
    ['قطعة في المكتب', { color: BEIGE, office: { [BEIGE[0].variantId]: { sku: BEIGE[0].sku, delta: 0, inOffice: 1, addBack: 0, missing: 0, unknownQty: 0, lines: [] } } }],
    ['فحص المكتب فشل', { color: BEIGE, officeMode: 'fail' }],
    ['فحص المكتب ناقص', { color: BEIGE, officePartial: true }],
  ]) {
    const { ctx, page } = await open(opts);
    await openColor(page); await confirmColor(page);
    is(await page.locator('#colorArchChk').count() === 0, `${label}: مفيش أرشفة تلقائية`);
    if (label === 'Committed مش صفر') {
      await page.click('#confirmCancelBtn');
      is(await page.locator('#colorArchiveBtn').isDisabled(), 'Committed: زرار «أرشفة المنتج» مقفول كمان');
    }
    if (label === 'فحص المكتب فشل') await shot(page, '08-color-office-check-failed');
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ color: BEIGE });
    await openColor(page);
    await page.locator('#colorBody input[data-selvid]').first().check();
    await page.click('#colorConfirmBtn'); await dialog(page);
    is(await page.locator('#colorArchChk').count() === 0 && (await page.locator('#confirmBody').innerText()).includes('حدّد'), 'تحديد جزئي: مفيش أرشفة + سطر بيقول السبب');
    await shot(page, '09-color-partial-selection');
    await ctx.close();
  }

  // ── الجرد الجماعي
  const bulk = async (opts = {}) => {
    const r = await open({ color: ALL, bulkVariants: ALL, ...opts });
    await r.page.click('#mainTabBulk');
    await r.page.waitForFunction(() => !!bulkIndex, null, { timeout: 6000 });
    await r.page.click('#bulkScanToggle');
    await r.page.evaluate(codes => codes.forEach(processBulkScanCode), [BLACK[0].barcode, BLACK[2].barcode, BLACK[2].barcode]);
    return r;
  };
  {
    const { ctx, page, calls, errors } = await bulk();
    is(await page.locator('#bulkSuggCard').isHidden() && !calls.some(c => c.action === 'get_color_variants'), 'أثناء المسح: مفيش اقتراحات ولا نداء');
    await page.click('#bulkScanToggle');
    await page.waitForFunction(() => document.getElementById('bulkSuggHdr').innerText.includes('(3)'), null, { timeout: 6000 });
    is(true, '٣ ألوان مقترحة (المؤرشف مستبعد)');
    is(await page.locator('#bulkSuggBody').isHidden(), 'الشريط مطوي افتراضيًا');
    await shot(page, '02-bulk-suggestions-closed');
    await page.click('#bulkSuggHdr');
    const txt = await page.locator('#bulkSuggBody').innerText();
    is(/Beige/.test(txt) && /Green/.test(txt) && /Navy/.test(txt) && !/Red/.test(txt), 'Beige · Green · Navy من غير Red المؤرشف');
    await shot(page, '03-bulk-suggestions-open', '#bulkSuggCard');
    const rowsBefore = await page.evaluate(() => bulkRows.length);
    is(rowsBefore === 3, 'مفيش لون دخل الجرد لوحده', String(rowsBefore));

    // لون عليه رصيد + «الرف فاضي»
    await page.click('.sugg-row:has-text("Green") [data-sg="shelf"]'); await dialog(page);
    await shot(page, '04-bulk-shelf-empty-confirm');
    await page.click('#confirmOkBtn');
    await page.click('#bulkCompareBtn');
    await page.waitForFunction(() => !isUpdatingBulk && bulkRows.every(r => r.compared), null, { timeout: 8000 });
    const green = await page.evaluate(() => bulkRows.filter(r => r.sku.includes('Green')).map(r => [r.state, isBulkSelected(r)]));
    is(green.length === 2 && green.every(([st, sel]) => st === 'short' && !sel), 'صفوف عجز اللون المضاف غير متحددة', JSON.stringify(green));
    await page.click('.sugg-chip:has-text("Green") button');
    is(await page.evaluate(() => !bulkRows.some(r => r.sku.includes('Green'))), '«شيله» بيرجّع اللون للاقتراحات');

    // لون صفر → يتضاف → أرشفة
    await page.click('.sugg-row:has-text("Beige") [data-sg="zero"]');
    await page.click('#bulkCompareBtn');
    await page.waitForFunction(() => !isUpdatingBulk && bulkRows.every(r => r.compared), null, { timeout: 8000 });
    await wait(500);
    is(await page.locator('#bulkBody .bulk-added-tag').first().evaluate(e => e.getBoundingClientRect().width <= e.closest('td').getBoundingClientRect().width), 'عمود الحالة مش مقصوص بعد المقارنة');
    await shot(page, '05-bulk-results-added-color', '#bulkResultsSection');
    await page.click('#bulkExecBtn'); await dialog(page);
    const body = await page.locator('#confirmBody').innerText();
    is(body.includes('سيتم تحويل المنتج للأرشيف') && body.includes('BL1 / Beige'), 'نافذة التأكيد فيها أرشفة Beige');
    is(!body.includes('BL1 / Black / ') && await page.locator('input[data-arch]').count() === 1, 'Black (عليه رصيد) مش في الأرشفة');
    is(await page.locator('input[data-arch]').isChecked(), 'العلامة متحددة (Draft كمان)');
    is(body.includes('من نفس الكود ما اتجردش'), 'سطر الألوان المتبقية');
    await shot(page, '06-bulk-confirm-archive');
    await page.click('#confirmOkBtn');
    await page.waitForSelector('#confirmOverlay.open', { timeout: 8000 });
    await page.waitForFunction(() => document.getElementById('confirmBody').innerText.includes('اتحوّل للأرشيف'), null, { timeout: 8000 });
    await shot(page, '07-bulk-result-archived');
    const arch = calls.filter(c => c.action === 'archive_product');
    is(arch.length === 1 && arch[0].body.scope === 'bulk' && arch[0].body.productIds.join() === 'gid://shopify/Product/81', 'archive_product مرة واحدة لـ Beige بـ scope=bulk', JSON.stringify(arch.map(a => a.body)));
    is(errors.length === 0, 'صفر أخطاء', errors.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, calls } = await bulk({ adjustStale: [BEIGE[2].variantId] });
    await page.click('#bulkScanToggle');
    await page.waitForFunction(() => bulkSuggList().length === 3, null, { timeout: 6000 });
    await page.click('#bulkSuggHdr');
    await page.click('.sugg-row:has-text("Beige") [data-sg="zero"]');
    await page.click('#bulkCompareBtn');
    await page.waitForFunction(() => !isUpdatingBulk && bulkRows.every(r => r.compared), null, { timeout: 8000 });
    await page.click('#bulkExecBtn'); await dialog(page);
    await page.click('#confirmOkBtn');
    await page.waitForFunction(() => document.getElementById('confirmBody').innerText.includes('ما اتأرشفش'), null, { timeout: 8000 });
    is(!calls.some(c => c.action === 'archive_product'), 'صف واحد فشل → مفيش أرشفة');
    await ctx.close();
  }
}

server.close();
await browser.close().catch(() => {});
console.log(`\n${fail ? '❌' : '✅'} ${pass} عدّى · ${fail} فشل`);
process.exit(fail ? 1 : 0);
