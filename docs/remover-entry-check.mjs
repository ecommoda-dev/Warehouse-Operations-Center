// docs/remover-entry-check.mjs — فحص متصفح فعلي لمربع الإدخال الموحّد في `Order-Item-Remover.html` (Worker وهمي)
// 🔴 v1.84.0: نفس مربع `Orders-Packing-Checker.html` — النوع بالطول · chip بيتبع · Enter فقط · صندوق أحمر بلا نداء.
// التشغيل:  npm i playwright --no-save && node docs/remover-entry-check.mjs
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
const W = 'https://order-item-remover-worker.ecommoda-dev.workers.dev';
const hdr = { 'access-control-allow-origin': '*' };
let lookups = [];
async function worker(route) {
  const req = route.request(), url = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...hdr, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS' } });
  const action = url.searchParams.get('action');
  const j = (status, o) => route.fulfill({ status, contentType: 'application/json', headers: hdr, body: JSON.stringify(o) });
  if (action === 'get_config') return j(200, { ok: true, version: '1.7.0' });
  if (action === 'lookup_order') {
    const p = Object.fromEntries(url.searchParams); lookups.push(p);
    return j(200, { ok: true, order: { id: 'gid://shopify/Order/1', numericId: '1', name: '#62403', displayFinancialStatus: 'PENDING', displayFulfillmentStatus: 'UNFULFILLED',
      orderEligible: true, unfulfilledItems: [], bostaUpload: { uploaded: false } } });
  }
  return j(200, { ok: true });
}
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
  sessionStorage.setItem('woc_session', JSON.stringify({ v: 1, username: 'Abo_Selim', displayName: 'Abo Selim', loginAt: new Date().toISOString() }));
  sessionStorage.setItem('woc_last_activity', String(Date.now()));
  localStorage.setItem('warehouse_ops_worker_secret', 'test-secret');
});
await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
await ctx.route(`${W}/**`, worker);
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto(`${BASE}/Order-Item-Remover.html`); await page.waitForTimeout(500);
const view = () => page.$eval('#entryBar', e => e.dataset.view);
const chipOn = () => page.$eval('.entry-chip.is-on', e => e.dataset.m);
const type = async (v) => { await page.fill('#entryInput', v); };
const enter = async () => { await page.press('#entryInput', 'Enter'); await page.waitForTimeout(150); };

console.log('── الشكل');
is(await page.$$eval('.entry-chip', c => c.length) === 3, 'تلات chips (فاتورة · بوسطة · رقم الأوردر)');
is(await chipOn() === 'manual', 'الافتراضي «رقم الأوردر»');
is(await page.$eval('#entryInput', e => !e.placeholder && e.getAttribute('aria-label') === 'رقم الأوردر'), 'صفر placeholder + aria-label');
is(await page.$eval('#entryInput', e => e.offsetHeight >= 50), 'الحقل ≥ 52px');
is(await page.$('#searchBtn') === null && await page.$('#orderInput') === null, 'الحقل والزرار القدام اتشالوا');
is(await page.$eval('.entry-bar', e => e.nextElementSibling.id === 'entryFails' && e.nextElementSibling.nextElementSibling.id === 'orderResultArea'), 'مفيش أي حاجة تحت المربع (الصندوق الأحمر ثم النتيجة)');

console.log('── الكشف بالطول + نوع النداء');
await type('62403'); is(await view() === 'manual', '٥ أرقام ← رقم أوردر');
await enter();
is(lookups.at(-1)?.order === '62403' && !lookups.at(-1).id && !lookups.at(-1).tracking, 'رقم الأوردر ← ?order= بس', JSON.stringify(lookups.at(-1)));
await type('1234567890'); is(await view() === 'bosta', '١٠ أرقام ← أحمر بوسطة (تلقائي)');
is(await page.$$eval('.entry-chip.is-on .entry-chip-auto', x => x.length) === 1, 'بادج «تلقائي» ظاهر');
await enter();
is(lookups.at(-1)?.tracking === '1234567890' && !lookups.at(-1).order, 'التراكينج ← ?tracking= بس', JSON.stringify(lookups.at(-1)));
is(await chipOn() === 'bosta', 'الـ chip فضل على بوسطة بعد الإضافة');
await type('6239812345678'); is(await view() === 'shopify', '١٣ رقم ← أزرق فاتورة شوبيفاي');
await enter();
is(lookups.at(-1)?.id === '6239812345678' && !lookups.at(-1).order, 'الفاتورة ← ?id= بس', JSON.stringify(lookups.at(-1)));
await type('٦٢٣٩٨١٢٣٤٥٦٧٨٩');
is(await page.$eval('#entryInput', e => e.value) === '62398123456789' && await view() === 'shopify', 'أرقام عربي ← إنجليزي لحظيًا (١٤ رقم)');
await enter();
is(lookups.at(-1)?.id === '62398123456789', 'اتبعت ?id= بالأرقام الإنجليزي');

console.log('── الرفض (بلا نداء)');
const before = lookups.length;
for (const [v, why] of [['12345678', 'باركود منتج'], ['12345678901', 'غير معروف'], ['1234567890123456', 'ملزوقين'], ['abc / red / 42', 'مش رقم'], ['111 222', 'أوردر واحد']]) {
  await type(v); await enter();
  const box = await page.$eval('#entryFails', e => ({ h: e.hidden, t: e.innerText }));
  is(!box.h && /—/.test(box.t), `«${v}» ← صندوق أحمر بسطر قصير`, box.t);
}
is(lookups.length === before, 'صفر نداء للـ Worker على كل المرفوض');
is(await page.$$eval('#orderResultArea .card', c => c.length) <= 1, 'مفيش صف فشل في منطقة النتيجة');
await type('62403'); await enter();
is(await page.$eval('#entryFails', e => e.hidden), 'إدخال سليم بيفضّي الصندوق الأحمر');

console.log('── Enter فقط (مفيش مؤقّت) + chip');
const n0 = lookups.length;
await type('62404'); await page.waitForTimeout(900);
is(lookups.length === n0, 'كتابة من غير Enter ما بتفتحش أوردر');
await page.click('#chip-bosta');
is(await chipOn() === 'bosta' && await page.$eval('#entryInput', e => e.value) === '', 'ضغطة chip بتفضّي الحقل وتحدد نقطة البداية');
await page.fill('#entryInput', '77'); await page.click('#btnLookup'); await page.waitForTimeout(150);
is(lookups.at(-1)?.order === '77' && await chipOn() === 'manual', 'زرار «بحث» بيشتغل والـ chip اتبع النوع');
await page.goto(`${BASE}/Order-Item-Remover.html?order=62999&from=pack`); await page.waitForTimeout(600);
is(lookups.at(-1)?.order === '62999', '?order= من الرابط بيفتح الأوردر');

is(errs.length === 0, 'صفر خطأ JS في الكونسول', errs.join(' | '));
console.log(`\n${pass} عدّى · ${fail} فشل`);
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
