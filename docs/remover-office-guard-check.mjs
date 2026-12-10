// docs/remover-office-guard-check.mjs — فحص متصفح فعلي لحارس «قطع في المكتب» (§OFFICE-GUARD) في `Order-Item-Remover.html` (v1.101.0)
// Worker وهمي للحذف + Worker وهمي لـ«مرتجعات + لواغي المكتب» (`get_office_pieces`).
// التشغيل:  npm i playwright --no-save && node docs/remover-office-guard-check.mjs
// 🟡 اتكتب 10-12-2026 واتشغّل على Workers وهمية بس — ما اتجرّبش على شوبيفاي/Worker حقيقي.
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
let pass = 0, fail = 0;
const is = (c, m, d = '') => { c ? pass++ : fail++; console.log(c ? '  ✅' : '  ❌', m, !c && d ? `\n       ${d}` : ''); };
const RM = 'https://order-item-remover-worker.ecommoda-dev.workers.dev';
const WH = 'https://package-transfer-to-warehouse-worker.ecommoda-dev.workers.dev';
const hdr = { 'access-control-allow-origin': '*' };
const cors = { ...hdr, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const j = (route, status, o) => route.fulfill({ status, contentType: 'application/json', headers: hdr, body: JSON.stringify(o) });
const G = n => 'gid://shopify/ProductVariant/' + n;
const info = (o) => ({ inOffice: 0, unknownQty: 0, missing: 0, addBack: 0, delta: 0, lines: [], ...o });
const SCEN = {
  office:  { ok: true, byVariant: { [G(111)]: info({ inOffice: 3, delta: -3, lines: [{ kind: 'cancelled', orderId: 'gid://shopify/Order/6001', orderName: '#67195', qty: 2 }] }) } },
  sameOrder: { ok: true, byVariant: { [G(111)]: info({ inOffice: 1, delta: -1, lines: [{ kind: 'returned', orderId: 'gid://shopify/Order/1', orderName: '#70001', qty: 1 }] }) } },
  unknown: { ok: true, byVariant: { [G(111)]: info({ unknownQty: 1, lines: [{ kind: 'edited', orderName: '#69001', qty: 1, unknown: true }] }) } },
  partial: { ok: true, byVariant: {}, partial: true, failedOrders: ['#69555'] },
  clean:   { ok: true, byVariant: { [G(111)]: info({ missing: 2, addBack: 1 }) } },
  otherVariant: { ok: true, byVariant: { [G(999)]: info({ inOffice: 5 }) } },
};
let mode = 'clean', pieceCalls = [], removeCalls = 0, hold = null;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(() => {
  sessionStorage.setItem('woc_session', JSON.stringify({ v: 1, username: 'Abo_Selim', displayName: 'Abo Selim', loginAt: new Date().toISOString() }));
  sessionStorage.setItem('woc_last_activity', String(Date.now()));
  localStorage.setItem('warehouse_ops_worker_secret', 'test-secret');
});
await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
const item = (id, v, sku, extra = {}) => ({ lineItemId: 'gid://shopify/LineItem/' + id, title: 'Sneaker Classic', variantTitle: sku.split(' / ').slice(1).join(' / '), sku, unfulfilledQuantity: 1, unitPrice: '625 EGP', removable: true, variantId: v, productId: '5', ...extra });
await ctx.route(`${RM}/**`, async route => {
  const req = route.request(), u = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const a = u.searchParams.get('action');
  if (a === 'get_config') return j(route, 200, { ok: true, version: '1.7.0' });
  if (a === 'lookup_order') return j(route, 200, { ok: true, order: { id: 'gid://shopify/Order/1', numericId: '1', name: '#70001', displayFinancialStatus: 'PENDING', displayFulfillmentStatus: 'UNFULFILLED',
    customerName: 'عميل تجربة', totalPrice: '1,250 EGP', orderEligible: true, bostaUpload: { uploaded: false },
    unfulfilledItems: [item(9, '111', 'SD1 / Black / 43'), item(10, '112', 'SD1 / Black / 44'), item(11, null, 'NOVAR / X / 1', { variantId: undefined })] } });
  if (a === 'remove_item') { removeCalls++; return j(route, 200, { ok: true, result: 'success' }); }
  return j(route, 200, { ok: true });
});
await ctx.route(`${WH}/**`, async route => {
  const req = route.request(), u = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const a = u.searchParams.get('action');
  if (a === 'get_config') return j(route, 200, { ok: true, version: '1.15.0' });
  if (a === 'get_office_pieces') {
    pieceCalls.push(Object.fromEntries(u.searchParams));
    if (hold) await hold;
    if (mode === 'old') return j(route, 404, { error: 'Unknown action: get_office_pieces' });
    if (mode === 'net') return route.abort();
    return j(route, 200, { at: new Date().toISOString(), counts: {}, unmatched: [], ...SCEN[mode] });
  }
  return j(route, 200, { ok: true });
});
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto(`${BASE}/Order-Item-Remover.html`); await page.waitForTimeout(400);
await page.fill('#entryInput', '70001'); await page.press('#entryInput', 'Enter');
await page.waitForSelector('.btn-remove'); await page.waitForTimeout(200);
const blockOpen = () => page.$eval('#removeOutcomeOverlay', e => e.classList.contains('open'));
const confirmOpen = () => page.$eval('#confirmRemoveOverlay', e => e.classList.contains('open'));
const body = () => page.$eval('#rocBody', e => e.innerText);
const click = async (n) => { await page.click(`.btn-remove >> nth=${n}`); await page.waitForTimeout(500); };
const reset = async () => { await page.evaluate(() => { closeRemoveOutcome?.(); document.getElementById('confirmRemoveOverlay')?.classList.remove('open'); }); pieceCalls = []; await page.waitForTimeout(100); };

console.log('── ① قطع في المكتب = ممنوع');
mode = 'office'; await click(0);
is(await blockOpen() && !await confirmOpen(), 'نافذة المنع اتفتحت ونافذة التأكيد لأ');
is(pieceCalls.length === 1 && pieceCalls[0].refresh === '1', 'نداء get_office_pieces واحد بـ refresh=1', JSON.stringify(pieceCalls));
is((await page.$eval('#rocTitle', e => e.textContent)).includes('الحذف ممنوع'), 'العنوان «الحذف ممنوع»');
let t = await body();
is(t.includes('SD1 / Black / 43') && !t.includes('Sneaker Classic'), 'الـ SKU ظاهر واسم المنتج لأ', t);
is(t.includes('يجب استلام القطع من المكتب أولاً قبل تعطيل الأوردر'), 'جملة المطلوب موجودة');
is(!t.includes('إعادة الفحص') && !t.includes('لم يُمس') && !t.includes('#67195'), 'مفيش «إعادة الفحص» ولا «لم يُمس» ولا جدول أوردرات');
is(await page.$eval('.oc-must', e => { const c = getComputedStyle(e); return parseInt(c.fontWeight) >= 700 && c.color !== 'rgb(0, 0, 0)' && c.backgroundColor !== 'rgba(0, 0, 0, 0)'; }), 'الجملة بولد وملوّنة ومظلّلة');
is(await page.$eval('#rocCloseBtn', e => e.textContent.trim() === 'إلغاء' && e.classList.contains('is-neutral-outline')), 'زرار «إلغاء» بإطار محايد');
is(await page.$eval('#rocRetryBtn', e => getComputedStyle(e).display !== 'none'), 'زرار «إعادة الفحص» ظاهر');
is(removeCalls === 0, 'صفر remove_item');
await reset();

console.log('── ② نفس الأوردر + unknownQty = ممنوع برضه');
mode = 'sameOrder'; await click(0);
is(await blockOpen() && !await confirmOpen(), 'قطعة من نفس الأوردر ← ممنوع');
await reset();
mode = 'unknown'; await click(0);
is(await blockOpen() && !await confirmOpen() && (await body()).includes('يجب استلام'), 'unknownQty ← ممنوع');
await reset();

console.log('── ③ مش بيمنع: missing/addBack · variant تاني · variant من غير قطع');
mode = 'clean'; await click(0);
is(!await blockOpen() && await confirmOpen(), 'missing + addBack بس ← نافذة التأكيد العادية');
await reset();
mode = 'otherVariant'; await click(0);
is(!await blockOpen() && await confirmOpen(), 'قطع في المكتب لـ variant تاني ← مسموح');
await reset();
mode = 'clean'; await click(1);
is(!await blockOpen() && await confirmOpen(), 'البند التاني (variant بلا سجل) ← مسموح');
await reset();

console.log('── ④ مش متأكد = متوقف');
mode = 'partial'; await click(0);
is(await blockOpen() && !await confirmOpen(), 'partial ← متوقف');
t = await body(); is(t.includes('تعذّر فحص'), 'رسالة «تعذّر فحص قطع المكتب»', t);
is(await page.$eval('#rocRetryBtn', e => getComputedStyle(e).display !== 'none'), 'زرار إعادة الفحص ظاهر');
await reset();
mode = 'old'; await click(0);
is(await blockOpen() && !await confirmOpen() && (await body()).includes('تعذّر فحص'), 'Worker قديم (404) ← متوقف');
is(await page.$('#rocBody .banner-amber') !== null, 'بانر «Worker قديم» ظاهر');
await reset();
mode = 'net'; await click(0);
is(await blockOpen() && !await confirmOpen(), 'فشل شبكة ← متوقف');
await reset();
mode = 'clean'; await click(2);
is(await blockOpen() && !await confirmOpen() && (await body()).includes('تعذّر فحص'), 'بند بلا variantId ← متوقف');
is(pieceCalls.length >= 1, 'بند بلا variantId لسه بينادي الفحص (أو بيتوقف قبله) بلا كتابة');
is(removeCalls === 0, 'لسه صفر remove_item');
await reset();

console.log('── ⑤ إعادة الفحص + الإلغاء');
mode = 'office'; await click(0); pieceCalls = [];
mode = 'clean'; await page.click('#rocRetryBtn'); await page.waitForTimeout(500);
is(pieceCalls.length === 1 && !await blockOpen() && await confirmOpen(), 'إعادة الفحص بعد الاستلام ← نداء جديد وبيفتح التأكيد');
await reset();
mode = 'office'; await click(0);
await page.click('#rocCloseBtn'); await page.waitForTimeout(200);
is(!await blockOpen() && !await confirmOpen() && removeCalls === 0, '«إلغاء» بيقفل من غير أي كتابة');
await reset();

console.log('── ⑥ حماية من الضغط المزدوج');
mode = 'clean'; let release; hold = new Promise(r => release = r); pieceCalls = [];
const p1 = page.click('.btn-remove >> nth=0'); await page.waitForTimeout(150);
const disabledDuring = await page.$$eval('.btn-remove', bs => bs.every(b => b.disabled));
await page.evaluate(() => confirmRemove('gid://shopify/LineItem/9'));
release(); hold = null; await p1.catch(() => {}); await page.waitForTimeout(400);
is(disabledDuring, 'الأزرار متعطّلة أثناء الفحص');
is(pieceCalls.length === 1, 'نداء واحد بس رغم الضغط المزدوج', JSON.stringify(pieceCalls));
is(await page.$$eval('.btn-remove', bs => bs.every(b => !b.disabled)), 'الأزرار رجعت بعد الفحص');
await reset();

is(errs.length === 0, 'صفر أخطاء JS في الصفحة', errs.join(' | '));
console.log(`\n${fail ? '❌' : '✅'} ${pass} عدّى · ${fail} فشل`);
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
