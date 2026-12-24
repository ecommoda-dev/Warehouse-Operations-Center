// فحص §TABS — الجلسة بين تابات نفس الهب (متصفح فعلي + Workers وهمية).
//   npm i playwright --no-save && node docs/tabs-check.mjs
//   PW_CHROMIUM=<مسار كروميوم مثبّت> لو Playwright ما نزّلش نسخته.
// 🔴 الملف متطابق في الهبّات التلاتة — مفاتيح الهب بيقراها من الصفحة نفسها.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' });
  r.end(fs.readFileSync(f));
}).listen(0);
const base = `http://localhost:${srv.address().port}`;
const browser = await chromium.launch(process.env.PW_CHROMIUM
  ? { executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] } : { args: ['--no-sandbox'] });
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✅' : '  ❌', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await fn()) return true; } catch {} await sleep(100); }
  return false;
};

async function mkHub() {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const calls = []; const hold = { post: null }; const errors = [];
  await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.fulfill({ status: 200, body: '' }));
  await ctx.route(/workers\.dev/, async rt => {
    const action = new URL(rt.request().url()).searchParams.get('action');
    calls.push(action);
    if (rt.request().method() === 'POST' && hold.post) await hold.post;
    await rt.fulfill({ status: 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      body: JSON.stringify({ ok: true, orders: [], rows: [], entries: [], employees: [], version: '99.9.9' }) }).catch(() => {});
  });
  ctx.on('page', p => p.on('pageerror', e => { if (e.message !== 'no session') errors.push(e.message); }));   // `requireSession` بترمي عن قصد
  return { ctx, calls, hold, errors };
}
const has = p => p.evaluate(() => !!getSession());
const loginShown = p => p.evaluate(() => {
  const o = document.getElementById('loginOverlay');
  return !!o && !o.classList.contains('hidden') && getComputedStyle(o).visibility !== 'hidden';
});
const isHome = p => /\/(index\.html)?(\?.*)?$/.test(p.url());
async function login(ctx, username = 'u', displayName = 'أحمد') {
  const p = await ctx.newPage();
  await p.goto(base + '/index.html');
  await p.evaluate(([u, d]) => { localStorage.setItem(LS_SECRET, 'x'); setSession(u, d); }, [username, displayName]);
  await p.reload();
  await p.waitForSelector('#activeUserBtn');
  return p;
}
async function openInNewTab(ctx, page, selector, opts) {
  const popup = ctx.waitForEvent('page', { timeout: 5000 });
  await page.click(selector, opts);
  const p = await popup; await p.waitForLoadState();
  return p;
}

console.log('① كل روابط الرئيسية بتتفتح في تاب جديد من غير دخول');
let toolPage;
{ const { ctx, errors } = await mkHub();
  const home = await login(ctx);
  await home.click('[data-fold-all="open"]').catch(() => {});
  await sleep(900);
  const hrefs = await home.$$eval('#appRoot a.eco-row, #appRoot a.eco-tool', as => [...new Set(as.map(a => a.getAttribute('href')))]);
  ok(hrefs.length > 0, `لقينا ${hrefs.length} رابط أداة`);
  toolPage = hrefs[0];
  for (const href of hrefs) {
    const sel = await home.locator(`#appRoot a.eco-row[href="${href}"]`).count() ? 'a.eco-row' : 'a.eco-tool';
    const tab = await openInNewTab(ctx, home, `#appRoot ${sel}[href="${href}"] >> nth=0`, { modifiers: ['Control'], position: { x: 8, y: 8 } });
    const good = await until(async () => tab.url().includes(href.split('?')[0]) && await has(tab) && await tab.locator('#activeUserBtn').count() === 1);
    ok(good, `Ctrl+ضغطة → ${href} فتح والموظف داخل`);
    await tab.close();
  }
  ok(/index\.html/.test(home.url()), 'الرئيسية فضلت مكانها');
  ok(errors.length === 0, 'صفر أخطاء JS ' + errors.join(' | '));
  await ctx.close(); }

console.log('② زرار 🏠 الرئيسية رابط حقيقي');
{ const { ctx } = await mkHub();
  const home = await login(ctx);
  await home.goto(base + '/' + toolPage);
  await home.waitForSelector('a.hbtn-home');
  ok(await home.getAttribute('a.hbtn-home', 'href') === 'index.html', 'الزرار `<a href="index.html">`');
  for (const [name, opts] of [['Ctrl+ضغطة', { modifiers: ['Control'] }], ['ضغطة العجلة', { button: 'middle' }]]) {
    const tab = await openInNewTab(ctx, home, 'a.hbtn-home', opts);
    ok(await until(async () => await has(tab) && await tab.locator('#activeUserBtn').count() === 1 && !await loginShown(tab)), `${name}: الرئيسية في تاب جديد والموظف داخل`);
    ok(home.url().includes(toolPage.split('?')[0]), `${name}: التاب الأصلي ما اتحركش`);
    await tab.close();
  }
  await home.click('a.hbtn-home');
  ok(await until(() => isHome(home)), 'ضغطة عادية: نفس التاب راح للرئيسية');
  await ctx.close(); }

console.log('③ كل التابات اتقفلت → الدخول مطلوب من جديد');
{ const { ctx } = await mkHub();
  const home = await login(ctx); await home.close();
  const tab = await ctx.newPage(); await tab.goto(base + '/' + toolPage);
  ok(await until(async () => /next=/.test(tab.url()) && await loginShown(tab)), 'شاشة الدخول ظهرت ومعاها next');
  ok(!await has(tab), 'مفيش جلسة');
  await ctx.close(); }

console.log('④ الخروج من تاب بيقفل كل تابات نفس الموظف — وموظف تاني ما يتأثرش');
{ const { ctx, calls } = await mkHub();
  const a = await login(ctx);
  const b = await ctx.newPage(); await b.goto(base + '/' + toolPage);
  ok(await until(async () => b.url().includes(toolPage.split('?')[0]) && await has(b)), 'تاب تاني بالعنوان مباشرة أخد الجلسة');
  const c = await login(ctx, 'other', 'منى');
  calls.length = 0;
  await a.click('#activeUserBtn');
  ok(await until(async () => isHome(b) && await loginShown(b)), 'التاب التاني خرج');
  ok(await until(async () => await loginShown(a)), 'التاب اللي ضغطت فيه على شاشة الدخول');
  await sleep(900);
  ok(!await has(a) && !await has(b), 'وما أخدش الجلسة تاني من أي تاب');
  ok(await has(c), 'تاب الموظف التاني لسه داخل');
  ok(calls.filter(x => x === 'log_logout').length === 1, 'صف خروج واحد بس');
  await ctx.close(); }

console.log('⑤ تاب فيه دفعة أو كتابة شغّالة ما بيتقفلش وسطها');
for (const [name, start, stop] of [
  ['دفعة', b => b.evaluate(() => { window.shellIsBusy = () => true; }), b => b.evaluate(() => { window.shellIsBusy = () => false; })],
  ['كتابة POST', b => b.evaluate(() => { ecoApi(ECO_WORKERS.auth).apiPost('slow').catch(() => {}); }), null],
]) {
  const { ctx, hold } = await mkHub();
  const a = await login(ctx);
  const b = await ctx.newPage(); await b.goto(base + '/' + toolPage);
  await until(async () => b.url().includes(toolPage.split('?')[0]) && await has(b)); await sleep(600);
  let release; hold.post = new Promise(r => { release = r; });
  await start(b); await sleep(200);
  await a.click('#activeUserBtn'); await sleep(2000);
  ok(b.url().includes(toolPage.split('?')[0]) && await has(b), `${name}: التاب فضل مكانه`);
  const c = await ctx.newPage(); await c.goto(base + '/index.html'); await sleep(900);
  ok(!await has(c), `${name}: ومابيدّيش الجلسة لتاب جديد`);
  if (stop) await stop(b); release();
  ok(await until(() => isHome(b)), `${name}: خلصت → اتقفل`);
  await ctx.close();
}

console.log('⑥ الخروج التلقائي: النشاط في أي تاب بيتحسب للكل');
{ const { ctx, calls } = await mkHub();
  const a = await login(ctx);
  const b = await ctx.newPage(); await b.goto(base + '/' + toolPage);
  await until(async () => b.url().includes(toolPage.split('?')[0]) && await has(b));
  const stale = p => p.evaluate(() => { idleLast = Date.now() - 61 * 60000; sessionStorage.setItem(ECO_IDLE_KEY, String(idleLast)); });
  await stale(a); await a.evaluate(() => idleTick()); await sleep(900);
  ok(await has(a), 'تاب قديم + تاب تاني شغّال → ما خرجش');
  ok(await a.evaluate(() => Date.now() - idleLast < 60000), 'ووقت النشاط اتحدّث');
  await stale(a); await stale(b);
  const c = await ctx.newPage(); await c.goto(base + '/index.html'); await sleep(900);
  ok(!await has(c), 'تابات منتهية مابتورّثش جلستها');
  calls.length = 0;
  await a.evaluate(() => idleTick());
  ok(await until(async () => /reason=idle/.test(a.url()) && /reason=idle/.test(b.url())), 'الكل منتهي → الاتنين خرجوا بإشعار الخمول');
  ok(calls.filter(x => x === 'log_logout').length === 1, 'صف خروج واحد بس');
  await ctx.close(); }

console.log('⑦ الخروج التلقائي شغّال بعد الدخول على الرئيسية من غير تحديث');
{ const { ctx, calls, errors } = await mkHub();
  const p = await ctx.newPage();
  await p.clock.install();
  await p.goto(base + '/index.html');
  await p.evaluate(() => localStorage.setItem(LS_SECRET, 'x'));
  await until(() => loginShown(p));   // الدخول من الشاشة نفسها — قبلها الصفحة لسه بتسأل التابات
  await p.evaluate(() => { window.__noReload = 1; return finishLogin('u', 'أحمد', true); });
  await p.waitForSelector('#activeUserBtn');
  calls.length = 0;
  ok(await p.evaluate(() => window.__noReload === 1), 'نفس الصفحة من غير تحديث');
  await p.clock.fastForward('59:30');
  ok(await until(() => p.locator('#idleWarn.visible').count().then(n => n === 1), 3000), 'بعد ٥٩ دقيقة ونص: بانر التحذير ظهر');
  await p.clock.fastForward('01:00');
  await p.clock.resume();
  ok(await until(async () => /reason=idle/.test(p.url()) && await loginShown(p)), 'بعد ٦٠ دقيقة: خرج بإشعار الخمول');
  ok(!await has(p), 'والجلسة اتمسحت');
  ok(calls.filter(x => x === 'log_logout').length === 1, 'صف خروج واحد');
  ok(errors.length === 0, 'صفر أخطاء JS ' + errors.join(' | '));
  await ctx.close(); }

console.log(`\nالنتيجة: ${pass} عدّى · ${fail} فشل`);
await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
