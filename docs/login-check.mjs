// فحص شاشة الدخول (index.html) — متصفح فعلي (Playwright) + Worker وهمي. جديد v1.102.1.
//   npm i playwright --no-save && node docs/login-check.mjs
//   PW_CHROMIUM=<مسار كروميوم مثبّت> لو Playwright ما نزّلش نسخته.
// بيغطي: إرشاد واحد (بلا .login-desc/#pinLabel وبلا "PIN" في النص) · رسالة «الحساب موقوف» ما بتتمسحش ·
// قفل الـ busy (القائمة + الكيباد + chips) وزرار الإعدادات والرجوع **مش** مقفولين · الاختيار السريع (آخر موظفين
// موجودين في القائمة بس) · فحص «غير متطابق» جوّه القفل · Enter في وضع اختيار الموظف · غير مضبوط · فشل تحميل القائمة.
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f));
}).listen(0);
const base = `http://localhost:${srv.address().port}`;
const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] } : { args: ['--no-sandbox'] });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✅' : '  ❌', m); };

const EMP = [['a1', 'أحمد'], ['s1', 'سارة'], ['x1', 'موقوف'], ['n1', 'جديد'], ['g1', 'محذوف']].map(([username, display_name]) => ({ username, display_name }));
const CHECK = {
  a1: { exists: true, isActive: true, hasPin: true }, s1: { exists: true, isActive: true, hasPin: true },
  x1: { exists: true, isActive: false, hasPin: true }, n1: { exists: true, isActive: true, hasPin: false }, g1: { exists: false },
};
async function mk({ secret = true, recent = null, listFail = false, delays = {} } = {}) {
  const ctx = await b.newContext(); const p = await ctx.newPage(); const calls = [];
  await p.route(/workers\.dev/, async rt => {
    const u = new URL(rt.request().url()); const action = u.searchParams.get('action'); const body = rt.request().postData();
    calls.push({ action, user: u.searchParams.get('username'), body });
    if (delays[action]) await new Promise(r => setTimeout(r, delays[action]));
    const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    let res = { ok: true, version: '99.9.9', orders: [], rows: [], entries: [] };
    if (action === 'get_employees') {
      if (listFail) return rt.fulfill({ status: 500, contentType: 'application/json', headers: H, body: JSON.stringify({ error: 'boom' }) });
      res = { employees: EMP };
    } else if (action === 'check_employee') res = CHECK[u.searchParams.get('username')] || { exists: false };
    else if (action === 'verify_employee') { const j = JSON.parse(body); res = { ok: j.pin === '1234' || (j.username === 'n1' && j.pin === '1111'), displayName: 'اسم', logged: true }; }
    rt.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(res) });
  });
  await p.addInitScript(o => {
    if (o.secret) localStorage.setItem('warehouse_ops_worker_secret', 'x');
    if (o.recent) localStorage.setItem('warehouse_ops_recent_users', JSON.stringify(o.recent));
  }, { secret, recent });
  await p.goto(base + '/index.html');
  return { p, calls };
}
const ready = p => p.waitForFunction(() => document.getElementById('loginSelect').options.length > 1 && !document.getElementById('loginSelect').disabled, null, { timeout: 8000 }).catch(() => {});
const alertText = p => p.evaluate(() => { const a = document.getElementById('loginAlert'); return a.classList.contains('visible') ? a.textContent : ''; });

console.log('① الإرشاد واحد + النصوص + مصدر الـ HTML');
{ const { p } = await mk(); await ready(p);
  ok(await p.evaluate(() => document.getElementById('loginSelect').options.length === 6 && !document.getElementById('loginSelect').disabled), 'القائمة اتملّت (٥ موظفين + placeholder) ومفتوحة');
  ok(await p.evaluate(() => document.getElementById('loginSub').textContent === ''), '#loginSub فاضي في وضع اختيار الموظف');
  ok(await p.evaluate(() => !document.querySelector('.login-desc') && !document.getElementById('pinLabel')), 'مفيش .login-desc ولا #pinLabel');
  ok(await p.evaluate(() => !/\bPIN\b/.test(document.getElementById('loginOverlay').textContent)), 'مفيش كلمة PIN في نص شاشة الدخول');
  ok(await p.evaluate(() => document.getElementById('loginSelect').getAttribute('aria-label') === 'اختيار الموظف'), 'aria-label على القائمة');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('quickPick')).display === 'none'), 'الاختيار السريع مخفي لما مفيش سجل');
  ok(SRC.includes('class="login-primary visible"'), 'زرار الدخول بنفس كلاسات القالب (login-primary visible)');
  ok(!/function showLoginAlert[^\n]*\.replace\(/.test(SRC), 'showLoginAlert بلا regex بيغيّر النص');
  ok(!/key === 'Enter' *&& *loginMode/.test(SRC), 'Enter من غير شرط زيادة');
  ok(!/function setLoginBusy[\s\S]{0,400}(loginSecondaryBtn|loginSettingsBtn)/.test(SRC), 'setLoginBusy ما بتلمسش زرار الرجوع ولا الإعدادات');
}
console.log('② حساب موقوف / غير موجود — الرسالة لازم تفضل ظاهرة');
{ const { p } = await mk(); await ready(p);
  await p.selectOption('#loginSelect', 'x1'); await p.waitForFunction(() => document.getElementById('loginAlert').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  ok((await alertText(p)).includes('الحساب موقوف'), 'رسالة «الحساب موقوف» ظاهرة');
  ok(await p.evaluate(() => document.getElementById('loginSelect').value === '' && !document.getElementById('pinZone').classList.contains('visible')), 'القائمة اترجعت ومنطقة الرقم السري مخفية');
  await p.selectOption('#loginSelect', 'g1'); await p.waitForFunction(() => /غير موجود/.test(document.getElementById('loginAlert').textContent), null, { timeout: 5000 }).catch(() => {});
  ok((await alertText(p)).includes('المستخدم غير موجود'), 'رسالة «المستخدم غير موجود» ظاهرة'); }
console.log('③ قفل الـ busy أثناء check_employee — والإعدادات/الرجوع مش مقفولين');
{ const { p } = await mk({ delays: { check_employee: 700 } }); await ready(p);
  await p.selectOption('#loginSelect', 'a1'); await p.waitForFunction(() => isLoginBusy === true, null, { timeout: 3000 }).catch(() => {});
  const s = await p.evaluate(() => ({ busy: isLoginBusy, sel: document.getElementById('loginSelect').disabled, keys: [...document.querySelectorAll('#pinKeypad .pin-key')].every(k => k.disabled), set: document.getElementById('loginSettingsBtn').disabled, sec: document.getElementById('loginSecondaryBtn').disabled }));
  ok(s.busy && s.sel && s.keys, 'القائمة والكيباد مقفولين أثناء النداء');
  ok(!s.set, 'زرار الإعدادات شغّال أثناء النداء'); ok(!s.sec, 'وزرار الرجوع مش مقفول');
  await p.waitForFunction(() => document.getElementById('pinZone').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  const e = await p.evaluate(() => ({ busy: isLoginBusy, sel: document.getElementById('loginSelect').disabled, keys: [...document.querySelectorAll('#pinKeypad .pin-key')].some(k => k.disabled), btn: document.getElementById('loginPrimaryBtn').textContent, sub: document.getElementById('loginSub').textContent, vis: document.getElementById('loginPrimaryBtn').classList.contains('visible') }));
  ok(!e.busy && !e.sel && !e.keys, 'بعد النداء: القفل اتفك'); ok(e.btn === 'دخول' && e.vis, 'نص زرار الدخول «دخول» وظاهر (مفيش prevText قديم)'); ok(e.sub === 'أدخل الرقم السري', 'السطر الإرشادي: أدخل الرقم السري'); }
console.log('④ رقم سري غلط ثم صح');
{ const { p, calls } = await mk(); await ready(p);
  await p.selectOption('#loginSelect', 'a1'); await p.waitForFunction(() => document.getElementById('pinZone').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => document.getElementById('loginPrimaryBtn').disabled), 'زرار الدخول مقفول قبل ٤ أرقام');
  await p.keyboard.type('0000'); await p.waitForFunction(() => document.getElementById('loginAlert').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  const t = await alertText(p); ok(t.includes('الرقم السري غير صحيح') && !/\bPIN\b/.test(t), 'رسالة الخطأ بالعربي بلا PIN');
  await p.waitForTimeout(1000); ok(await p.evaluate(() => document.querySelectorAll('.pin-slot.filled').length === 0 && !isLoginBusy), 'الخانات اتفضّت بعد الاهتزاز والقفل اتفك');
  await p.keyboard.type('1234'); await p.waitForFunction(() => document.getElementById('loginOverlay').classList.contains('hidden'), null, { timeout: 6000 }).catch(() => {});
  ok(await p.evaluate(() => document.getElementById('loginOverlay').classList.contains('hidden')), 'الدخول اتم والشاشة اتخفّت');
  ok(await p.evaluate(() => JSON.parse(sessionStorage.getItem('woc_session') || '{}').username === 'a1'), 'الجلسة اتكتبت');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('warehouse_ops_recent_users') || '[]')[0]?.username === 'a1'), 'a1 اتحفظ في آخر الموظفين');
  ok(calls.some(c => c.action === 'verify_employee'), 'verify_employee اتنادى'); }
console.log('⑤ الاختيار السريع');
{ const { p, calls } = await mk({ recent: [{ username: 'a1', displayName: 'أحمد' }, { username: 's1', displayName: 'سارة' }] }); await ready(p);
  ok(await p.evaluate(() => document.querySelectorAll('#quickPickRow .qp-chip').length === 2 && getComputedStyle(document.getElementById('quickPick')).display !== 'none'), 'chip لكل موظف من آخر اتنين');
  await p.click('#quickPickRow .qp-chip >> nth=0'); await p.waitForFunction(() => document.getElementById('pinZone').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  ok(calls.some(c => c.action === 'check_employee' && c.user === 'a1'), 'الضغط على chip عدّى على check_employee العادي');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('quickPick')).display === 'none'), 'الـ chips اختفت بعد اختيار موظف'); }
{ const { p } = await mk({ recent: [{ username: 'zz', displayName: 'ضايع' }, { username: 'a1', displayName: 'أحمد' }] }); await ready(p);
  ok(await p.evaluate(() => [...document.querySelectorAll('#quickPickRow .qp-chip')].map(c => c.textContent).join('|').includes('أحمد') && document.querySelectorAll('#quickPickRow .qp-chip').length === 1), 'موظف مش في القائمة بيتتخطّى'); }
console.log('⑥ موظف جديد: عدم تطابق جوّه القفل ثم نجاح');
{ const { p, calls } = await mk(); await ready(p);
  await p.selectOption('#loginSelect', 'n1'); await p.waitForFunction(() => document.getElementById('pinZone').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => document.getElementById('loginSub').textContent.includes('رقم سري من 4 أرقام')), 'وضع جديد: «أنشئ رقم سري من 4 أرقام»');
  await p.keyboard.type('1111'); await p.waitForFunction(() => document.getElementById('loginSub').textContent.includes('للتأكيد'), null, { timeout: 3000 }).catch(() => {});
  ok(await p.evaluate(() => document.getElementById('loginSub').textContent === 'أعد إدخال الرقم السري للتأكيد'), 'وضع التأكيد');
  await p.keyboard.type('2222'); await p.waitForFunction(() => document.getElementById('loginAlert').classList.contains('visible'), null, { timeout: 5000 }).catch(() => {});
  ok((await alertText(p)).includes('الرقم السري غير متطابق'), 'رسالة عدم التطابق ظاهرة');
  ok(await p.evaluate(() => isLoginBusy && [...document.querySelectorAll('#pinKeypad .pin-key')].every(k => k.disabled)), 'الكيباد مقفول أثناء اهتزاز الخطأ');
  await p.waitForFunction(() => !isLoginBusy && document.getElementById('loginSub').textContent.includes('أول مرة'), null, { timeout: 3000 }).catch(() => {});
  ok(await p.evaluate(() => !isLoginBusy && document.getElementById('loginSub').textContent.includes('أول مرة') && document.getElementById('loginPrimaryBtn').textContent === 'متابعة'), 'رجع لوضع «جديد» والقفل اتفك ونص الزرار «متابعة»');
  await p.keyboard.type('1111'); await p.waitForFunction(() => document.getElementById('loginSub').textContent.includes('للتأكيد'), null, { timeout: 3000 }).catch(() => {});
  await p.keyboard.type('1111'); await p.waitForFunction(() => document.getElementById('loginOverlay').classList.contains('hidden'), null, { timeout: 6000 }).catch(() => {});
  ok(calls.some(c => c.action === 'register_pin') && calls.some(c => c.action === 'verify_employee'), 'register_pin ثم verify_employee اتنادوا');
  ok(await p.evaluate(() => document.getElementById('loginOverlay').classList.contains('hidden')), 'الدخول اتم'); }
console.log('⑦ Enter في وضع اختيار الموظف');
{ const { p, calls } = await mk(); await ready(p); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  ok(!calls.some(c => c.action === 'verify_employee' || c.action === 'register_pin'), 'Enter بلا موظف = صفر نداء');
  ok(await p.evaluate(() => !document.getElementById('loginAlert').classList.contains('visible') && !document.getElementById('loginOverlay').classList.contains('hidden')), 'ولا خطأ ولا خروج من الشاشة'); }
console.log('⑧ الإعدادات غير مكتملة · فشل تحميل القائمة');
{ const { p, calls } = await mk({ secret: false }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById('loginStatus').textContent.includes('الإعدادات غير مكتملة') && document.getElementById('loginSelect').disabled), 'بلا سر: رسالة والقائمة مقفولة');
  ok(!calls.some(c => c.action === 'get_employees'), 'ومفيش نداء get_employees'); }
{ const { p } = await mk({ listFail: true }); await p.waitForFunction(() => /تعذّر/.test(document.getElementById('loginStatus').textContent), null, { timeout: 8000 }).catch(() => {});
  ok(await p.evaluate(() => /تعذّر تحميل قائمة الموظفين/.test(document.getElementById('loginStatus').textContent) && document.getElementById('loginSelect').disabled), 'فشل التحميل: رسالة والقائمة فاضية ومقفولة');
  ok(await p.evaluate(() => !isLoginBusy && !document.getElementById('loginSettingsBtn').disabled), 'والقفل اتفك وزرار الإعدادات شغّال'); }

console.log(`\n${fail ? '❌' : '✅'} ${pass} عدّى · ${fail} فشل`);
await b.close(); srv.close(); process.exit(fail ? 1 : 0);
