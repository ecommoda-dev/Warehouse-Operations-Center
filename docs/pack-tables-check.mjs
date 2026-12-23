// فحص جدولي صفحة التغليف (الطابور client · السجل server) على Worker وهمي.
//   node docs/pack-tables-check.mjs <مسار assets/eco-table في المهارة> [نسخة قديمة من الصفحة للمقارنة]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [KIT, OLD] = process.argv.slice(2), ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { checkTables } = await import(pathToFileURL(path.resolve(KIT, 'suite.mjs'))); const { chromium } = createRequire(import.meta.url)('playwright');
let pass = 0, fail = 0; const is = (ok, m, d = '') => { ok ? pass++ : fail++; console.log(`  ${ok ? '✅' : '❌'} ${m}${ok ? '' : `  ← ${JSON.stringify(d).slice(0, 500)}`}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms)), NOW = Date.now(), C = ['Bosta', 'محمد علي', '', 'Showroom', 'كريم'];
const mk = i => ({ orderId: String(9000 + i), orderNumber: `#${63700 + i}`, orderType: i % 4 ? 'S1' : 'S2', courier: C[i % 5], isRepeatAttempt: i % 4 ? i % 6 === 0 : null, createdAt: new Date(NOW - (i * 9 + 2) * 3600e3).toISOString(), printingTime: i % 7 === 3 ? null : new Date(NOW - (i * 5 + 1) * 3600e3).toISOString() });
let ready = Array.from({ length: 46 }, (_, i) => mk((i * 17) % 46));
const LOGS = Array.from({ length: 214 }, (_, i) => ({ id: i + 1, type: 'packed', order_name: `#${63000 + i}`, order_id: String(5000 + i), employee: ['ahmed', 'sara'][i % 2], timestamp: new Date(NOW - i * 5 * 3600e3).toISOString(), notes: i % 3 ? null : `ملاحظة ${i}`,
  extra: JSON.stringify({ stage: i % 5 ? 'S1' : 'S2', packedBy: 'منى', itemCount: i % 4 + 1, items: `SKU-${i} ×1`, result: ['success', 'warning', undefined][i % 3], editReason: i % 11 ? '' : 'تعديل' }) }));
LOGS[1].notes = '<img src=x onerror="window.pwn=1">';
const calls = [];
function worker(u) {
  const q = u.searchParams, a = q.get('action'); if (/^get_logs/.test(a)) calls.push([a, Object.fromEntries([...q].filter(([k]) => k !== 'action'))]);
  if (a === 'get_ready_orders') return { ok: true, total: ready.length, orders: ready, partial: false, s2Failed: [], s2Truncated: [] };
  if (a === 'get_employees') return { ok: true, employees: [{ username: 'ahmed', display_name: 'أحمد' }, { username: 'sara', display_name: 'سارة' }] };
  if (/^get_logs/.test(a)) { const em = (q.get('employees') || '').split(',').filter(Boolean), s = q.get('search'), f = q.get('dateFrom'), t = q.get('dateTo');
    const r = LOGS.filter(e => (!em.length || em.includes(e.employee)) && (!s || e.order_name.includes(s) || (e.notes || '').includes(s)) && (!f || e.timestamp.slice(0, 10) >= f) && (!t || e.timestamp.slice(0, 10) <= t));
    return a === 'get_logs_count' ? { ok: true, total: r.length } : a === 'get_logs' ? { ok: true, entries: r.slice(+q.get('offset'), +q.get('offset') + +q.get('limit')) } : { ok: true, entries: r, cap: 10000, total: r.length, truncated: false }; }
  return { ok: true, version: '99.0.0' };
}
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }, b = await chromium.launch(), errs = [];
async function open(file) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 't.local') { const f = u.pathname.endsWith('Orders-Packing-Checker.html') ? file : path.join(ROOT, u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ contentType: (TYPES[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); }
    return /workers\.dev$/.test(u.hostname) ? r.fulfill({ json: worker(u), headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }) : r.abort(); });
  await p.addInitScript(() => { localStorage.setItem('warehouse_ops_worker_secret', 'TEST'); sessionStorage.setItem('woc_session', JSON.stringify({ v: 1, username: 'tester', displayName: 'مختبر', loginAt: new Date().toISOString() })); });
  await p.goto('http://t.local/Orders-Packing-Checker.html'); await p.waitForSelector('#rdyTblBody tr'); await sleep(300); return p;
}
const cells = (p, body) => p.evaluate(s => [...document.querySelectorAll(`${s} tr`)].filter(t => t.cells.length > 5).map(t => [...t.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim() || '—')), body);
const n = await open(path.join(ROOT, 'Orders-Packing-Checker.html'));
const pick = (k, sel) => `document.querySelector('[data-et-id="ID"] [data-flt="${k}"]').click(); document.querySelector('.et-pop ${sel}').click(); EcoTable.closeAll();`;
if (OLD) {
  const o = await open(OLD), num = async p => p.evaluate(() => (document.querySelector('[data-et-id="pack-ready"] .et-results-count') || document.getElementById('rdyFilteredCount')).textContent + '|' + document.getElementById('pmBtnN').textContent + '|' + [...document.querySelectorAll('#rdyCourierChips .zchip')].map(e => e.classList.contains('active') + e.innerText.replace(/\s+/g, ' ')).join(','));
  console.log('— الطابور: قبل/بعد على نفس البيانات');
  const same = async (m, fo, fn) => { await o.evaluate(fo); await n.evaluate(fn); await sleep(450); const A = await cells(o, '#rdyTblBody'), B = await cells(n, '#rdyTblBody'), x = await num(o), y = await num(n); is(A.length > 0 && JSON.stringify(A) === JSON.stringify(B), `${m}: نفس الصفوف بنفس الترتيب (${B.length})`, [A.find((r, i) => JSON.stringify(r) !== JSON.stringify(B[i])), B.find((r, i) => JSON.stringify(r) !== JSON.stringify(A[i]))]); is(x === y, `${m}: نفس العدّادات والمربعات`, [x, y]); };
  await same('الفتح', '0', '0');
  await same('مربع مناديب', "document.querySelectorAll('#rdyCourierChips .zchip')[1].click()", "document.querySelectorAll('#rdyCourierChips .zchip')[1].click()");
  await same('+ النوع عادي', "rdyMsToggleItem('orderType','S1')", "rdyTable.setFilter('orderType',['S1'])");
  await same('مسح', 'rdyClearAllFilters()', 'rdyTable.clear()');
  await same('بحث رقم', "document.getElementById('rdySearchInput').value='6371';rdyOnSearchInput(document.getElementById('rdySearchInput'))", "document.querySelector('[data-flt=\"orderNumber\"]').click();{const i=document.querySelector('.et-pop [data-q]');i.value='6371';i.dispatchEvent(new Event('input',{bubbles:true}))}EcoTable.closeAll()");
  await same('مسح', 'rdyClearAllFilters()', 'rdyTable.clear()');
  await same('تاريخ الأوردر آخر 7 أيام', "rdyApplyPreset('last7')", pick('createdDate', '[data-preset="last7"]').replace('ID', 'pack-ready'));
  await same('مسح', 'rdyClearAllFilters()', 'rdyTable.clear()');
  for (const k of ['orderNumber', 'createdDate']) for (const d of ['▲', '▼', 'أصلي']) await same(`ترتيب ${k} ${d}`, `rdyToggleSort('${k}')`, `document.querySelector('[data-et-id="pack-ready"] [data-sort="${k}"]').click()`);
  await same('ترتيب sincePrint ▲ (الفاضي آخر)', "rdyToggleSort('sincePrint')", "document.querySelector('[data-et-id=\"pack-ready\"] [data-sort=\"sincePrint\"]').click()");
  console.log('— السجل: قبل/بعد'); for (const p of [o, n]) { await p.evaluate(() => switchMainTab('log')); } await sleep(700);
  const last = () => calls.filter(c => c[0] === 'get_logs').at(-1)[1];
  const sameL = async (m, fo, fn) => { await o.evaluate(fo); await sleep(700); const pa = last(), A = await cells(o, '#logBody'); await n.evaluate(fn); await sleep(700); const pb = last(), B = await cells(n, '#logTableMount tbody'); const fix = a => a.map(r => r.slice(0, 10)); is(A.length > 0 && JSON.stringify(fix(A)) === JSON.stringify(fix(B)), `${m}: نفس الصفوف (${B.length})`, [A[0], B[0]]); is(JSON.stringify(Object.entries(pa).sort()) === JSON.stringify(Object.entries(pb).sort()), `${m}: نفس الطلب للـ Worker`, [pa, pb]); };
  await sameL('من غير فلاتر', 'fetchLog()', 'logTable.reload()'); await sameL('صفحة 2', 'goPage(1)', "document.querySelector('[data-et-id=\"pack-log\"] [data-pg=\"1\"]').click()");
  await sameL('آخر 7 أيام', "applyPreset('last7')", pick('date', '[data-preset="last7"]').replace('ID', 'pack-log'));
  await n.evaluate(() => { logTable.reset(); rdyTable.clear(); switchMainTab('scan'); }); await n.evaluate(() => { const s = document.querySelector('[data-et-id="pack-ready"] [data-sort="sincePrint"]'); s.click(); s.click(); });
}
if (process.env.SHOT) await n.screenshot({ path: process.env.SHOT + '-ready.png' });
console.log('— السلوك العام'); let s = await checkTables(n, { ids: ['pack-ready'] }); pass += s.pass; fail += s.fail; await n.evaluate(() => switchMainTab('log')); await sleep(400); s = await checkTables(n, { ids: ['pack-log'] }); pass += s.pass; fail += s.fail;
if (process.env.SHOT) await n.screenshot({ path: process.env.SHOT + '-log.png' });
console.log('— الخاص بالأداة');
is(await n.evaluate(() => logTable.items('employee').length) === 2, 'فلتر الموظف متعبّي (كان فاضي)'); is(!(await n.evaluate(() => window.pwn)), 'ملاحظات السجل متهربة');
await n.evaluate(() => { switchMainTab('scan'); rdyTable.setFilter('courier', ['كريم']); }); is(await n.evaluate(() => pmFilterText()) === 'كريم', 'وصف فلتر المانفست', await n.evaluate(() => pmFilterText()));
await n.evaluate(() => rdyTick()); ready = ready.filter(o => o.courier !== 'كريم'); await n.evaluate(() => rdyLoadOrders({ silent: true })); await sleep(300);
is(await n.evaluate(() => rdyTable.getFilter('courier').length === 0 && rdyTable.rows().length === rdyAllOrders.length), 'تحديث شال مندوب → فلتره اتشال وما فضلش جدول فاضي');
is(await n.evaluate(() => document.activeElement.id === 'entryInput' || document.activeElement === document.body), 'مربع السكانر ما اتسرقش منه الفوكس');
is(!errs.length, 'صفر أخطاء JS', errs); await b.close(); console.log(`\n${fail ? '❌' : '✅'} ${pass} نجح · ${fail} فشل`); process.exit(fail ? 1 : 0);
