// فحص جدولي صفحة الطباعة (الطابور · إعادة الطباعة) على EcoTable v1.1.0، على Worker وهمي (v1.120.0).
//   node docs/print-tables-check.mjs <مسار assets/eco-table في المهارة> [نسخة قديمة من الصفحة للمقارنة]
//   PW_CHROMIUM=<كروميوم مثبّت> لو Playwright ما نزّلش نسخته.
// 🔴 المقارنة قبل/بعد على نفس البيانات: نفس الصفوف بنفس الترتيب ونفس العدّادات (مربعات القنوات · الرقم الكبير ·
//    النتائج · بادج «طباعة الكل» · بادج «طباعة المحدد») مع كل قناة وفلتر وترتيب. اللي اختلف عن قصد مكتوب جنبه.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [KIT, OLD] = process.argv.slice(2), ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { checkTables } = await import(pathToFileURL(path.resolve(KIT, 'suite.mjs'))); const { chromium } = createRequire(import.meta.url)('playwright');
let pass = 0, fail = 0; const is = (ok, m, d = '') => { ok ? pass++ : fail++; console.log(`  ${ok ? '✅' : '❌'} ${m}${ok ? '' : `  ← ${JSON.stringify(d).slice(0, 600)}`}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms)), NOW = Date.now();

// ── بيانات: ٤٢ أوردر بكل القنوات والحالات، أعمار مختلفة، وطباعات سابقة ──
const ST1 = ['Confirmed', 'Confirmed + Edit', 'Pending Edit', 'WhatsApp-Confirmed'], ST2 = ['Confirmed + RETURN', 'Confirmed + EXCHANGE'];
const CUST = ['أحمد', 'منى', 'سيد', 'Karim', 'هبة', 'عمرو', 'نادين'];
const mk = i => {
  const type = i % 5 === 0 ? 'S2' : 'S1', z = i % 7;
  const zone = z === 0 ? 'Show_Room' : z === 1 ? null : z === 2 ? 'Cairo_X' : z < 5 ? 'Other_Regions' : 'Cairo';
  const channel = z === 0 ? 'invoice' : z === 1 || z === 2 ? null : z < 5 ? 'awb' : 'invoice';
  const printed = i % 4 === 1;
  const tags = []; if (channel === 'awb' && i % 6 !== 3) tags.push(type === 'S1' ? 'Bosta_Uploaded_S1' : 'Bosta_Uploaded_S2');
  if (printed) tags.push(`Printed(${type})`);
  return { id: `gid://shopify/Order/${100 + i}`, orderId: String(100 + i), name: `#${54000 + i}`, createdAt: new Date(NOW - (i * 13 + 3) * 3600e3).toISOString(),
    customer: CUST[i % 7], type, status: type === 'S1' ? ST1[i % 4] : ST2[i % 2], zone, zoneKnown: !!channel, channel,
    total: 300 + (i * 137) % 2400, totalOriginal: 300 + (i * 137) % 2400, printingTimeS1: printed && type === 'S1' ? new Date(NOW - 30 * 3600e3).toISOString() : null,
    packingTimeS1: printed && i % 8 === 1 ? new Date(NOW - 20 * 3600e3).toISOString() : null, tags, isPrinted: printed, itemsQty: 1 + i % 4, printedAny: printed,
    ...(printed ? { items: [{ qty: 1 + i % 2, sku: `SKU-${i} / Black / 4${i % 6}`, title: 'حذاء' }] } : {}) };
};
const ORDERS = Array.from({ length: 42 }, (_, i) => mk((i * 11) % 42));
ORDERS[3].customer = '<img src=x onerror="window.pwn=1">';
const LOGS = ORDERS.filter(o => o.isPrinted).flatMap((o, j) => Array.from({ length: 1 + j % 3 }, (_, k) => ({ orderNumber: o.name.slice(1), type: j % 3 === 2 ? 'AWB' : o.type, timestamp: new Date(NOW - (40 + k * 5) * 3600e3).toISOString(), employee: 'Abo_Selim' })));
const J = b => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
function worker(url, body) {
  const a = url.searchParams.get('action') || '';
  if (a === 'get_config') return { ok: true, version: '9.9.9' };
  if (a === 'print_summary') { const summary = {}; for (const e of [...LOGS].sort((x, y) => y.timestamp.localeCompare(x.timestamp))) { if (!(body.orders || []).includes(e.orderNumber)) continue; const x = summary[e.orderNumber] ||= { count: 0, lastS1: null, lastDoc: null }; x.count++; if (e.type === 'S1' && !x.lastS1) x.lastS1 = { timestamp: e.timestamp, employee: e.employee }; if (!x.lastDoc) x.lastDoc = { doc: e.type, timestamp: e.timestamp, employee: e.employee }; } return { ok: true, summary }; }
  if (a === 'hold_list') return { ok: true, holds: [] };
  if (a === 'get_print_log_export') return { ok: true, entries: [], total: 0, truncated: false };
  if (a === 'get_print_log' || a === 'get_print_log_meta') return { ok: true, entries: [], total: 0, kpis: {}, employees: [] };
  if (url.pathname === '/orders') return { ok: true, orders: ORDERS, total: ORDERS.length, zoneExcluded: 0, allZones: true, fetchedAt: new Date().toISOString() };
  if (url.pathname === '/lookup-many') return { ok: true, rows: [], missing: [] };
  return { ok: true };
}
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), errs = [];
async function open(file, q = '') {
  const p = await (await b.newContext({ viewport: { width: +(process.env.VW || 1440), height: 1000 } })).newPage(); p.on('pageerror', e => errs.push(`${path.basename(file)}: ${e.message}`));
  await p.route('**/*', r => { const u = new URL(r.request().url());
    if (u.hostname === 't.local') { const f = u.pathname.endsWith('Order-Printer.html') ? file : path.join(ROOT, u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ contentType: (TYPES[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); }
    if (/workers\.dev$/.test(u.hostname)) { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch {} return r.fulfill(J(worker(u, body))); }
    return r.abort(); });
  await p.addInitScript(() => { localStorage.setItem('warehouse_ops_worker_secret', 'x'.repeat(40)); sessionStorage.setItem('woc_session', JSON.stringify({ v: 1, username: 'tester', displayName: 'مختبر', loginAt: new Date().toISOString() })); });
  await p.goto(`http://t.local/Order-Printer.html${q}`); await p.waitForSelector('#printTableBody tr td'); await sleep(500); return p;
}
// صف = خريطة «عنوان العمود ← النص». الأعمدة المشتركة بس هي اللي بتتقارن؛ «الحالة» القديمة فيها chips التنبيهات
// اللي بقت عمود «تنبيهات» — فبتتقارن على أول سطر (الحالة نفسها)، والتنبيهات بتتقارن لوحدها.
const COMMON = ['رقم الأوردر', 'تاريخ الأوردر', 'العميل', 'نوع الأوردر', 'نوع الفاتورة', 'عدد القطع', 'الإجمالي', 'الأصناف', 'مرات الطباعة'];
const table = p => p.evaluate(C => {
  const b = document.getElementById('printTableBody'), hs = [...b.closest('table').querySelectorAll('thead th')].map(t => (t.querySelector('.et-th-label') || t).textContent.replace(/[▲▼]/g, '').trim());
  return [...b.querySelectorAll('tr')].filter(t => t.cells.length > 5).map(tr => { const o = {}; hs.forEach((h, i) => { const c = tr.cells[i]; if (c) o[h] = c; });
    const t = c => (c ? c.innerText : '').replace(/\s+/g, ' ').trim();
    const st = o['الحالة'], fl = o['تنبيهات'], chips = el => el ? [...el.querySelectorAll('.flag-chip')].map(x => x.textContent.trim()).join('+') : '';
    return [...C.map(h => t(o[h])), (st ? (st.querySelector('.status-badge') || st).textContent.trim() : ''), chips(fl) || chips(st),
      !!tr.querySelector('input[type=checkbox][disabled]'), tr.classList.contains('row-locked')].join(' ‖ '); });
}, COMMON);
const nums = p => p.evaluate(() => ['invoice', 'awb', 'showroom', 'none'].map(k => document.getElementById(`chanN-${k}`).textContent + (document.getElementById(`chanBtn-${k}`).classList.contains('active') ? '*' : '')).join(',')
  + '|' + document.getElementById('prtCountTotal').textContent + '|' + (document.querySelector('[data-et-id="print-queue"] .et-results-count') || document.getElementById('filteredCount-print')).textContent
  + '|all=' + document.getElementById('pbAllCount').textContent + '|sel=' + document.getElementById('pbSelCount').textContent
  + '|' + ['printAllBtn', 'printSelectedBtn', 'clearSelBtn'].map(i => +document.getElementById(i).disabled).join(''));
const n = await open(path.join(ROOT, 'Order-Printer.html'));
const gq = v => `{const i=document.querySelector('[data-et-id="print-queue"] [data-gsearch]');i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input',{bubbles:true}))}`;
const typeQ = (k, v) => `document.querySelector('[data-et-id="print-queue"] [data-flt="${k}"]').click();{const i=document.querySelector('.et-pop [data-q]');i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input',{bubbles:true}))}EcoTable.closeAll()`;
const pick = (k, sel) => `document.querySelector('[data-et-id="print-queue"] [data-flt="${k}"]').click();document.querySelector('.et-pop ${sel}').click();EcoTable.closeAll()`;
if (OLD) {
  const o = await open(OLD);
  console.log('— الطابور: قبل/بعد على نفس البيانات');
  const same = async (m, fo, fn) => { await o.evaluate(fo); await n.evaluate(fn); await sleep(450); const A = await table(o), B = await table(n), x = await nums(o), y = await nums(n);
    is(A.length > 0 && JSON.stringify(A) === JSON.stringify(B), `${m}: نفس الصفوف بنفس الترتيب (${B.length})`, [A.length, B.length, A.find((r, i) => r !== B[i]), B.find((r, i) => r !== A[i])]); is(x === y, `${m}: نفس العدّادات والأزرار`, [x, y]); };
  await same('الفتح', '0', '0');
  for (const ch of ['invoice', 'awb', 'showroom', 'none']) { await same(`قناة ${ch}`, `setChannel('${ch}')`, `setChannel('${ch}')`); await same(`قناة ${ch} — إطفاء`, `setChannel('${ch}')`, `setChannel('${ch}')`); }
  await same('قناة مناديب', "setChannel('invoice')", "setChannel('invoice')");
  await same('+ تحديد الكل', "toggleSelectAll(true)", "selectAllVisible()");
  await same('+ إلغاء التحديد', 'clearSelection()', 'clearSelection()');
  await same('+ النوع عادي', "msToggleItem('pType','S1')", "queueTable.setFilter('type',['S1'])");
  await same('+ تحديد الكل بعد الفلتر', "toggleSelectAll(true)", "selectAllVisible()");
  await same('+ تبديل القناة بيمسح التحديد', "setChannel('awb')", "setChannel('awb')");
  await same('مسح الكل', "setChannel('awb');clearAllFilters('print')", "setChannel('awb');queueTable.clear()");
  await same('الحالة Confirmed', "msToggleItem('pStatus','Confirmed')", "queueTable.setFilter('status',['Confirmed'])");
  await same('مسح', "clearAllFilters('print')", 'queueTable.clear()');
  await same('التنبيهات: فاتورة لاغية', "msToggleItem('pFlag','void')", "queueTable.setFilter('flag',['void'])");
  await same('مسح', "clearAllFilters('print')", 'queueTable.clear()');
  // البحث: مربع واحد على الرقم **أو** العميل زي القديم (`search` في المحرّك) — بيتكتب في المربع نفسه.
  for (const q of ['5401', 'منى', '54'])
  { await same(`بحث «${q}»`, `{const e=document.getElementById('searchInput-print');e.value=${JSON.stringify(q)};onSearchInput('print',e)}`, gq(q));
    await sleep(300); await same('مسح', "clearAllFilters('print')", 'queueTable.clear()'); }
  // وقمع عمود رقم الأوردر/العميل لسه شغّال لوحده.
  await same('قمع رقم الأوردر 5401', "{const e=document.getElementById('searchInput-print');e.value='5401';onSearchInput('print',e)}", typeQ('name', '5401'));
  await sleep(300); await same('مسح', "clearAllFilters('print')", 'queueTable.clear()');
  await same('تاريخ الأوردر آخر 7 أيام', "applyRangePreset('print','last7')", pick('date', '[data-preset="last7"]'));
  await same('مسح', "clearAllFilters('print')", 'queueTable.clear()');
  // ⚠️ الضغطة التالتة: القديم بيرجّع ترتيب الـ Worker، والجديد بيرجّع الترتيب الافتراضي (تاريخ الأوردر ▲) — مقصود.
  for (const k of ['name', 'date', 'customer', 'qty', 'total', 'count']) for (const d of ['▲', '▼']) await same(`ترتيب ${k} ${d}`, `toggleSort('print','${k}')`, `document.querySelector('[data-et-id="print-queue"] [data-sort="${k}"]').click()`);
  await o.evaluate("toggleSort('print','date')"); await n.evaluate(() => { const s = document.querySelector('[data-et-id="print-queue"] [data-sort="count"]'); s.click(); });
  await same('رجوع للترتيب الافتراضي (تاريخ ▲)', '0', '0');
  if (process.env.SHOT) { await o.evaluate("clearAllFilters('print');activeChannel=null;applyPrintFilters()"); await sleep(300); await o.screenshot({ path: process.env.SHOT + '-queue-old.png' }); }
  await o.close();
}
console.log('— السلوك العام (suite)'); let s = await checkTables(n, { ids: ['print-queue'] }); pass += s.pass; fail += s.fail;
console.log('— الخاص بالأداة');
await n.evaluate(() => { queueTable.clear(); activeChannel = null; setChannel('invoice'); }); await sleep(200);
is(await n.evaluate(() => queueTable.rows().every(o => o.chan === 'invoice')), 'قناة مناديب: الجدول فيه مناديب بس');
is(await n.evaluate(() => [...document.querySelectorAll('#printTableBody tr.row-locked')].every(tr => tr.querySelector('input[data-selrow]').disabled)), 'الصف المقفول مربع تحديده متعطّل');
await n.evaluate(() => selectAllVisible()); await sleep(150);
is(await n.evaluate(() => queueTable.selected().length === queueTable.rows().filter(o => o.printable).length && queueTable.selected().length > 0), '«تحديد كل النتائج» = كل القابل للطباعة الظاهر');
is(await n.evaluate(() => document.querySelectorAll('#printTableBody tr.et-selected').length === queueTable.selected().length), 'الصفوف المحددة متلوّنة (et-selected من المحرّك)');
await n.evaluate(() => queueTable.setFilter('type', ['S2'])); await sleep(200);
is(await n.evaluate(() => queueTable.selected().every(o => o.type === 'S2')), '🔴 صف اتحدد وبعدين اتخفى بفلتر مايدخلش الطباعة (selected = الظاهر بس)');
is(await n.evaluate(() => document.getElementById('pbSelCount').textContent === String(queueTable.selected().length)), 'بادج «طباعة المحدد» = المحدد الظاهر');
await n.evaluate(() => { queueTable.clear(); queueTable.clearSelection(); activeChannel = null; setChannel('invoice'); }); await sleep(150);
// «طباعة الكل» بتاخد الظاهر القابل للطباعة — بنعترض المسار قبل الورق.
is(await n.evaluate(() => { let got = null; const real = window.startPrintInvoice; window.startPrintInvoice = l => { got = l.map(o => o.name); }; printAll(); window.startPrintInvoice = real;
  return Array.isArray(got) && got.length === queueTable.rows().filter(o => o.printable).length; }), '«طباعة الكل» = كل القابل للطباعة الظاهر');
is(!(await n.evaluate(() => window.pwn)), 'اسم العميل متهرّب');
await n.evaluate(() => prtTick()); is(await n.evaluate(() => document.querySelectorAll('#printTableBody [data-prt-age]').length === queueTable.rows().length), 'بادج العمر في كل صف وبيتحدّث في مكانه');
await n.evaluate(() => { activeChannel = 'invoice'; setChannel('invoice'); }); // إطفاء
// ?order= — فلتر رقم الأوردر من الرابط
const q = await open(path.join(ROOT, 'Order-Printer.html'), `?order=${ORDERS[5].name.slice(1)}`); await sleep(700);
is(await q.evaluate(n => queueTable.rows().length >= 1 && queueTable.rows().every(o => o.name.includes(n)), ORDERS[5].name.slice(1)), '?order= بيفلتر الجدول على الأوردر', await q.evaluate(() => queueTable.rows().map(o => o.name)));
await q.close();
if (process.env.SHOT) { await n.evaluate(() => { queueTable.clear(); activeChannel = null; renderPrintRows(); }); await sleep(300); await n.screenshot({ path: process.env.SHOT + '-queue.png', fullPage: false }); }
is(!errs.length, 'صفر أخطاء JS', errs); await b.close(); console.log(`\n${fail ? '❌' : '✅'} ${pass} نجح · ${fail} فشل`); process.exit(fail ? 1 : 0);
