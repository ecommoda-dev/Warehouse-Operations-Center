/* ECO-TABLE:js BEGIN v1.0.0 sha:bf18d542b809685b — ⛔ منسوخ آليًا من ecommoda-html-builder/assets/eco-table، ممنوع التعديل هنا */
/* محرّك الجدول الموحّد — EcomModa. ⛔ ممنوع التعديل جوه أي أداة: التعديل في المهارة وبعدين sync.mjs.
   العقد الكامل (الإعدادات والدوال): references/table-engine.md */
(function (G) {
'use strict';
if (G.EcoTable) return;
const VERSION = '1.0.0';

/* ═══ أدوات ═══ */
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const pad = n => String(n).padStart(2, '0');
const int = n => Number(n).toLocaleString('en-US');
const _fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
function cairo(d) { const o = {}; for (const p of _fmt.formatToParts(d)) o[p.type] = p.value; if (o.hour === '24') o.hour = '00'; return o; }
const today = () => { const p = cairo(new Date()); return `${p.year}-${p.month}-${p.day}`; };
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const monthRange = (y, m) => [`${y}-${pad(m)}-01`, `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`];
const fmtD = v => { if (!v) return '—'; const p = v.split('-'); return `${p[2]}/${p[1]}/${p[0]}`; };
const hm2m = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const m2hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const fmtT = v => { const [h, m] = v.split(':').map(Number); return `${pad(h % 12 || 12)}:${pad(m)} ${h >= 12 ? 'مساءً' : 'صباحاً'}`; };
const fT = v => { const [h, m] = v.split(':').map(Number); return `${pad(h % 12 || 12)}:${pad(m)} ${h < 12 ? 'ص' : 'م'}`; };
const mLbl = m => m >= 1440 ? 'نهاية اليوم' : fmtT(m2hm(m));
const latin = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const norm = s => latin(String(s ?? '').toLowerCase()).replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
const digitParts = v => latin(v).split(/\D+/).filter(Boolean);
const PRESETS = { today: 'اليوم', yesterday: 'أمس', last3: 'آخر 3 أيام', last7: 'آخر 7 أيام', last14: 'آخر 14 يوم', last21: 'آخر 21 يوم', last30: 'آخر 30 يوم', last60: 'آخر 60 يوم', last90: 'آخر 90 يوم', thisMonth: 'الشهر الحالي', lastMonth: 'الشهر السابق', thisYear: 'العام الحالي', lastYear: 'العام السابق' };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function presetRange(p) {
  const t = today(), Y = +t.slice(0, 4), M = +t.slice(5, 7), last = /^last(\d+)$/.exec(p);
  if (last) return [addDays(t, 1 - last[1]), t];
  if (p === 'today') return [t, t];
  if (p === 'yesterday') { const y = addDays(t, -1); return [y, y]; }
  if (p === 'thisMonth') return monthRange(Y, M);
  if (p === 'lastMonth') return M === 1 ? monthRange(Y - 1, 12) : monthRange(Y, M - 1);
  if (p === 'thisYear') return [`${Y}-01-01`, `${Y}-12-31`];
  return [`${Y - 1}-01-01`, `${Y - 1}-12-31`];
}
const FUNNEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>';
const ICO = p => `<svg class="et-dt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICO_CAL = ICO('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>');
const ICO_CLK = ICO('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
const CLEAR = act => `<button class="et-clear-btn" type="button" data-act="${act}">✕ مسح الاختيار</button>`;
const TYPES = ['list', 'number', 'text', 'date', 'time', 'datetime'];
const SEARCH_MIN = 10, MIN_W = 64, MAX_W = 700, INIT_CAP = 260, SOFT_MIN = 90;
const EMPTY = '\u2014';
const instances = [];

function EcoTable(cfg) {
  const mount = typeof cfg.mount === 'string' ? document.querySelector(cfg.mount) : cfg.mount;
  if (!mount) throw new Error(`EcoTable: مفيش عنصر ${cfg.mount}`);
  if (!cfg.id) throw new Error('EcoTable: id إلزامي (مفتاح حفظ عرض الأعمدة)');
  const server = cfg.mode === 'server';
  if (server && typeof cfg.fetch !== 'function') throw new Error('EcoTable: وضع server محتاج fetch');
  const warn = m => console.warn(`EcoTable[${cfg.id}]: ${m}`);
  const ac = new AbortController();
  const on = (el, ev, fn, cap) => el.addEventListener(ev, fn, { signal: ac.signal, capture: !!cap });

  /* ═══ الأعمدة ═══ */
  const seen = new Set();
  const COLS = cfg.columns.map(c => {
    if (seen.has(c.key)) throw new Error(`EcoTable: مفتاح عمود مكرر ${c.key}`);
    seen.add(c.key);
    if (c.type && !TYPES.includes(c.type)) throw new Error(`EcoTable: نوع غير معروف ${c.type}`);
    return Object.assign({}, c);
  });
  if (cfg.select) COLS.unshift({ key: '__sel', label: '', sel: true });
  const BY = Object.fromEntries(COLS.map(c => [c.key, c]));
  const usedParams = new Set();
  COLS.forEach(c => {
    const two = c.type === 'date' || c.type === 'time' || c.type === 'number' || c.type === 'datetime';
    let ok = !!c.type && c.filter !== false;
    if (ok && server) {          // 🔴 عمود الـ Worker مش بيفلتره = من غير قمع. قمع بيفلتر الصفحة بس = جدول بيكدب
      ok = two ? Array.isArray(c.param) && c.param.length === 2 : typeof c.param === 'string';
      if (c.param && !ok) warn(`param غلط في العمود ${c.key}`);
      if (ok) [].concat(c.param, c.timeParam || []).forEach(p => { if (usedParams.has(p)) warn(`الباراميتر ${p} متكرر في عمودين`); usedParams.add(p); });
    }
    c.flt = ok; c.fl = c.filterLabel || c.label;      // filterLabel: لما الفلتر بيدوّر في أكتر من عمود
    c.kind = c.type;
    c.hasTime = c.type === 'time' || (c.type === 'datetime' && (!server || Array.isArray(c.timeParam)));
    c.hasDate = c.type === 'date' || c.type === 'datetime';
    c.multiTok = c.type === 'text' && (!server || c.multi === true);
    c.sortable = server ? typeof c.sort === 'string' : c.sort !== false && !!(c.type || c.sortValue);
  });
  const FLT = COLS.filter(c => c.flt);

  /* ═══ البيانات ═══ */
  let rows = [], view = [], total = null, page = 1, loaded = false, cache = new WeakMap(), dead = false;
  const pageSize = cfg.pageSize || 100;
  const val = (c, r) => c.value ? c.value(r) : r[c.key];
  const listOf = (c, r) => { const v = val(c, r); return (Array.isArray(v) ? v : [v]).map(x => x == null ? '' : String(x)); };
  const lbl = (c, v) => {
    if (c.labels && Object.prototype.hasOwnProperty.call(c.labels, v)) return c.labels[v];
    if (server && c.items) { const i = c.items.find(x => String(x.value) === v); if (i) return i.label; }
    return v === '' ? 'غير محدد' : v;
  };
  function memo(c, r) {     // حساب مكلف (Intl/تطبيع) مرة لكل صف
    let m = cache.get(r); if (!m) cache.set(r, m = {});
    if (m[c.key]) return m[c.key];
    const v = val(c, r); let o;
    if (c.type === 'text') o = { n: c.digits ? latin(v) : norm(v) };
    else {
      const d = v == null || v === '' ? null : v instanceof Date ? v : new Date(v);
      if (!d || isNaN(d)) o = { day: '', hm: '', t: null };
      else { const p = cairo(d); o = { day: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, t: d.getTime() }; }
    }
    return m[c.key] = o;
  }
  const num = (c, r) => { const v = val(c, r); return v == null || v === '' || isNaN(v) ? null : +v; };

  /* ═══ حالة الفلاتر ═══ */
  const blank = () => ({ sel: new Set(), mode: 'list', from: '', to: '', q: '', tok: [], d: { preset: '', month: '', from: '', to: '' }, t: { from: '', to: '' } });
  const st = {}; FLT.forEach(c => { st[c.key] = blank(); });
  let sort = { key: null, dir: null };
  const qClean = c => c.digits ? digitParts(st[c.key].q).join(' ') : norm(st[c.key].q);
  const rangeOn = a => a.from !== '' || a.to !== '';
  function count(c) {
    const s = st[c.key];
    if (c.type === 'list') return s.sel.size;
    if (c.type === 'number') return s.sel.size || (rangeOn(s) ? 1 : 0);
    if (c.type === 'text') return s.tok.length + (qClean(c) ? 1 : 0);
    return (c.hasDate && rangeOn(s.d) ? 1 : 0) + (c.hasTime && rangeOn(s.t) ? 1 : 0);
  }
  const anyActive = () => FLT.some(c => count(c) > 0);
  const inRange = (v, a) => v !== '' && (!a.from || v >= a.from) && (!a.to || v <= a.to);
  function pass(r, tests) { for (const t of tests) if (!t(r)) return false; return true; }
  function buildTests() {
    return FLT.filter(c => count(c)).map(c => {
      const s = st[c.key];
      if (c.type === 'list') return r => listOf(c, r).some(v => s.sel.has(v));
      if (c.type === 'number') {
        if (s.sel.size) return r => { const n = num(c, r); return s.sel.has(n === null ? '' : String(n)); };
        const f = s.from !== '' ? +s.from : -Infinity, t = s.to !== '' ? +s.to : Infinity;
        return r => { const n = num(c, r); return n !== null && n >= f && n <= t; };
      }
      if (c.type === 'text') {
        if (c.digits) { const p = [...s.tok, ...digitParts(s.q)]; return r => p.some(x => memo(c, r).n.includes(x)); }
        const g = [...s.tok, s.q].map(x => norm(x).split(' ').filter(Boolean)).filter(a => a.length);
        return r => { const n = memo(c, r).n; return g.some(ws => ws.every(w => n.includes(w))); };
      }
      return r => { const m = memo(c, r); return (!(c.hasDate && rangeOn(s.d)) || inRange(m.day, s.d)) && (!(c.hasTime && rangeOn(s.t)) || inRange(m.hm, s.t)); };
    });
  }
  /* مصدر واحد للعرض والعدّ والتصدير */
  function params() {
    const p = {};
    if (!server) return p;
    FLT.filter(c => count(c)).forEach(c => {
      const s = st[c.key];
      if (c.type === 'list') { if ([...s.sel].some(v => v.includes(','))) warn(`قيمة فيها فاصلة في ${c.key} — الـ CSV هيقسمها`); p[c.param] = [...s.sel].join(','); }
      else if (c.type === 'text') {
        const parts = c.digits ? digitParts(s.q) : [s.q.replace(/,/g, ' ').trim()].filter(Boolean);
        p[c.param] = c.multiTok ? [...new Set([...s.tok, ...parts])].join(',') : latin(s.q).trim();
      } else {
        const put = (a, names) => { if (a.from !== '') p[names[0]] = a.from; if (a.to !== '') p[names[1]] = a.to; };
        if (c.type === 'number' ) put(s, c.param);
        else if (c.type === 'time') put(s.t, c.param);
        else { put(s.d, c.param); if (c.hasTime) put(s.t, c.timeParam); }
      }
    });
    return p;
  }
  const sortParams = () => server && sort.key ? { sortBy: BY[sort.key].sort, sortDir: sort.dir } : {};
  function sortVal(c, r) {
    if (c.sortValue) return c.sortValue(r);
    if (c.type === 'number') return num(c, r);
    if (c.type === 'date' || c.type === 'time' || c.type === 'datetime') return memo(c, r).t;
    if (c.type === 'list') return listOf(c, r).map(v => v === '' ? '' : lbl(c, v)).join('، ') || null;
    const v = val(c, r); return v == null || v === '' ? null : c.digits ? +digitParts(v).join('') || 0 : v;
  }
  function sorted(a) {
    if (!sort.key) return cfg.defaultSort ? [...a].sort(cfg.defaultSort) : a;
    const c = BY[sort.key], d = sort.dir === 'asc' ? 1 : -1;
    return a.map(r => [sortVal(c, r), r]).sort(([x], [y]) => {
      if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;      // الفاضي آخر الجدول في الاتجاهين
      return (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y), 'ar', { numeric: true }) : x - y) * d;
    }).map(p => p[1]);
  }

  /* ═══ الهيكل ═══ */
  const root = document.createElement('div');
  root.className = 'et'; root.dir = 'rtl'; root.dataset.ecoNotable = ''; root.dataset.etId = cfg.id;
  root.innerHTML = '<div class="et-unified-section"><div class="et-tbl-bar"><div class="et-tbl-bar-right"><button type="button" class="et-tbl-toggle et-open" aria-label="طي أو فتح الجدول" aria-expanded="true">▲</button>' +
    '<div class="et-results-wrap"><span class="et-results-label">النتائج:</span><span class="et-results-count">—</span></div><span class="et-sel-n"></span><span class="et-upd"></span></div>' +
    `<div class="et-tbl-bar-left">${cfg.actionsHtml || ''}${FLT.length ? '<button class="et-clear-btn et-inactive" type="button" data-clearall>✕ مسح كل الفلاتر</button>' : ''}</div></div>` +
    '<div class="et-banner"></div><div class="et-chips-zone et-pad"></div><div class="et-tbl-body-wrap"><div><div class="et-tbl-scroll"><table class="et-data-table et-auto" data-eco-notable><colgroup>' +
    COLS.map(c => `<col data-c="${esc(c.key)}">`).join('') + '</colgroup><thead><tr>' +
    COLS.map(c => `<th data-col="${esc(c.key)}"><div class="et-th-in">` + (c.sel ? '<input type="checkbox" class="et-chk" data-selall aria-label="تحديد كل الظاهر">' :
      (c.sortable ? `<span class="et-th-label" data-sort="${esc(c.key)}" tabindex="0" role="button">${esc(c.label)}<span class="et-sort-icon"></span></span>` : `<span>${esc(c.label)}</span>`) +
      (c.flt ? `<button class="et-th-flt" type="button" data-flt="${esc(c.key)}" aria-label="فلتر ${esc(c.fl)}">${FUNNEL}<b class="et-th-cnt"></b></button>` : '')) +
      `</div><span class="et-col-rz" data-rz="${esc(c.key)}"></span></th>`).join('') +
    '</tr></thead><tbody></tbody></table></div><div class="et-pager" hidden><button type="button" data-pg="-1">→ السابق</button><span></span><button type="button" data-pg="1">التالي ←</button></div></div></div></div>';
  mount.replaceChildren(root);
  const $ = s => root.querySelector(s);
  const qAll = s => [...root.querySelectorAll(s)];
  const tbl = $('table'), tb = $('tbody'), scr = $('.et-tbl-scroll'), wrap = $('.et-tbl-body-wrap'), togB = $('.et-tbl-toggle');
  if (cfg.maxHeight) scr.style.maxHeight = cfg.maxHeight;

  /* ═══ رسم الصفوف — الصف اللي ما اتغيّرش بيفضل نفس العنصر (فوكس · قيم مكتوبة · سكرول) ═══ */
  let live = new Map(), trRow = new WeakMap(), dupWarned = false;
  const selKeys = new Set();
  const keyOf = r => String(cfg.rowKey ? cfg.rowKey(r) : '');
  function cell(c, r) {
    if (c.sel) return '<input type="checkbox" class="et-chk" data-selrow aria-label="تحديد الصف">';
    if (c.html) return c.html(r);
    const v = val(c, r);
    if (c.type === 'list') return listOf(c, r).map(x => x === '' ? EMPTY : esc(lbl(c, x))).join('، ');
    if (v == null || v === '') return EMPTY;
    if (c.type === 'number') return isNaN(v) ? esc(v) : int(v);
    if (c.hasDate || c.type === 'time') {
      const m = memo(c, r); if (m.t === null) return EMPTY;
      return [c.hasDate ? `📅 ${fmtD(m.day)}` : '', c.type !== 'date' ? `🕐 ${fmtT(m.hm)}` : ''].filter(Boolean).join(' ');
    }
    return esc(v);
  }
  function rowHtml(r) {
    const cls = cfg.rowClass ? cfg.rowClass(r) : '', d = cfg.detail ? cfg.detail(r) : '';
    return `<tr${cls ? ` class="${esc(cls)}"` : ''}>` + COLS.map(c => `<td class="${c.type === 'number' ? 'et-col-num ' : ''}${esc(c.cls || '')}">${cell(c, r)}</td>`).join('') + '</tr>' +
      (d ? `<tr class="et-detail"><td colspan="${COLS.length}">${d}</td></tr>` : '');
  }
  function stateRow(html, err) {
    live = new Map();
    tb.innerHTML = `<tr class="et-state${err ? ' et-err' : ''}"><td colspan="${COLS.length}">${html}</td></tr>`;
  }
  function draw(list) {
    if (!list.length) { stateRow(esc(anyActive() ? 'مفيش نتايج مطابقة للفلاتر' : cfg.emptyText || 'لا توجد بيانات')); return; }
    if (tb.querySelector('.et-state')) { tb.replaceChildren(); live = new Map(); }
    const next = new Map(), nodes = [], tpl = document.createElement('template');
    list.forEach((r, i) => {
      let k = cfg.rowKey ? keyOf(r) : `#${i}`;
      if (next.has(k)) { if (!dupWarned) { dupWarned = true; warn(`rowKey مكرر: ${k}`); } k += `\u0000${i}`; }
      const html = rowHtml(r), old = live.get(k); let e = old;
      if (!old || old.html !== html) { tpl.innerHTML = html; e = { html, nodes: [...tpl.content.children] }; }
      e.nodes.forEach(n => { trRow.set(n, r); nodes.push(n); });
      next.set(k, e);
    });
    live.forEach((e, k) => { if (next.get(k) !== e) e.nodes.forEach(n => n.remove()); });
    let cur = tb.firstChild;
    nodes.forEach(n => { if (n === cur) cur = cur.nextSibling; else tb.insertBefore(n, cur); });
    while (cur) { const n = cur.nextSibling; cur.remove(); cur = n; }
    live = next;
  }

  /* ═══ التحديد — صف مخفي بفلتر عمره ما يدخل في selected() ═══ */
  const canSel = r => !(cfg.select && cfg.select.disabled && cfg.select.disabled(r));
  const selected = () => view.filter(r => selKeys.has(keyOf(r)) && canSel(r));
  function syncSel() {
    if (!cfg.select) return;
    [...tb.children].forEach(tr => { const b = tr.querySelector('[data-selrow]'), r = trRow.get(tr); if (b && r) { b.disabled = !canSel(r); b.checked = canSel(r) && selKeys.has(keyOf(r)); } });
    const n = selected().length, all = view.filter(canSel).length, h = $('[data-selall]');
    h.checked = all > 0 && n === all; h.indeterminate = n > 0 && n < all; h.disabled = !all;
    $('.et-sel-n').textContent = n ? `محدد: ${int(n)}` : '';
  }
  function selChanged() { syncSel(); if (cfg.select.onChange) cfg.select.onChange(selected()); }

  /* ═══ التحديث ═══ */
  let selSig = '';
  function paint() {
    hideTip();
    if (server) view = rows;
    else { const t = buildTests(); view = sorted(rows.filter(r => pass(r, t))); }
    draw(view); paintHead();
    $('.et-results-count').textContent = server ? (total === null ? '—' : int(total)) : int(view.length);
    if (cfg.select) {
      const has = new Set(rows.map(keyOf)); selKeys.forEach(k => { if (!has.has(k)) selKeys.delete(k); });
      syncSel();
      const sig = selected().map(keyOf).join('\u0000'); if (sig !== selSig) { selSig = sig; if (cfg.select.onChange) cfg.select.onChange(selected()); }
    }
    if (server) paintPager();
    initW(); applyW();
    if (cfg.onRender) cfg.onRender(view, api);
  }
  function paintPager() {
    const pages = Math.max(1, Math.ceil((total || 0) / pageSize)), p = $('.et-pager');
    p.hidden = pages <= 1;
    p.querySelector('span').textContent = `صفحة ${int(page)} من ${int(pages)}`;
    p.querySelector('[data-pg="-1"]').disabled = page <= 1; p.querySelector('[data-pg="1"]').disabled = page >= pages;
  }
  let seq = 0, ctl = null, timer = 0;
  async function load() {
    if (dead || !server) return false;
    clearTimeout(timer);
    const my = ++seq; if (ctl) ctl.abort(); ctl = new AbortController();
    root.classList.add('et-loading');
    if (!rows.length) stateRow('⏳ جاري التحميل…');
    try {
      const res = await cfg.fetch({ params: params(), sort: sortParams(), limit: pageSize, offset: (page - 1) * pageSize, page, signal: ctl.signal });
      if (my !== seq) return false;             // رد قديم وصل بعد طلب أحدث
      if (!res || !Array.isArray(res.rows) || !Number.isFinite(+res.total)) throw new Error('رد غير متوقع من السيرفر');
      const pages = Math.max(1, Math.ceil(+res.total / pageSize));
      if (page > pages) { page = pages; return load(); }
      rows = res.rows; total = +res.total; loaded = true; cache = new WeakMap();
      scr.scrollTop = 0; paint();
      return true;
    } catch (e) {
      if (my !== seq) return false;
      rows = []; view = []; total = null; paintHead(); paintPager(); if (cfg.select) selChanged();
      $('.et-results-count').textContent = '—';
      stateRow(`تعذّر التحميل — ${esc(e && e.message || e)}<button type="button" class="et-retry" data-retry>إعادة المحاولة</button>`, true);   // 🔴 فشل القراءة مش «مفيش بيانات»
      if (cfg.onError) cfg.onError(e);
      return false;
    } finally { if (my === seq) root.classList.remove('et-loading'); }
  }
  function changed(delay) {
    if (server) { page = 1; paintHead(); clearTimeout(timer); timer = setTimeout(load, delay === undefined ? 250 : delay); }
    else paint();
    if (cfg.onFilterChange) cfg.onFilterChange(api);
  }
  function toggleSort(k) {
    if (sort.key !== k) sort = { key: k, dir: 'asc' }; else if (sort.dir === 'asc') sort.dir = 'desc'; else sort = { key: null, dir: null };
    if (server) { page = 1; paintHead(); load(); } else paint();
  }

  /* ═══ الشيبس وحالة الرؤوس ═══ */
  const tmTxt = a => `من 🕐 ${a.from ? fmtT(a.from) : 'بداية اليوم'} إلى 🕐 ${a.to ? fmtT(a.to) : 'نهاية اليوم'}`;
  const rngTxt = a => `من ${a.from || '—'} إلى ${a.to || '—'}`;
  const dRange = d => `من 📅 ${fmtD(d.from)} إلى 📅 ${fmtD(d.to)}`;
  const dTxt = d => d.preset ? PRESETS[d.preset] : d.month ? (d.month.length === 4 ? `عام ${d.month}` : `${MONTHS[+d.month.slice(5) - 1]} ${d.month.slice(0, 4)}`) : dRange(d);
  const byNum = (a, b) => a - b;
  function chipsOf(c) {
    const s = st[c.key], out = [];
    if (c.type === 'list') s.sel.forEach(v => out.push([lbl(c, v), 'v', v]));
    else if (c.type === 'number') { if (s.sel.size) [...s.sel].sort(byNum).forEach(v => out.push([v === '' ? 'غير محدد' : v, 'v', v])); else if (rangeOn(s)) out.push([rngTxt(s), 'r', '']); }
    else if (c.type === 'text') { s.tok.forEach(t => out.push([t, 'k', t])); if (qClean(c)) out.push([s.q.trim(), 'q', '']); }
    else { if (c.hasDate && rangeOn(s.d)) out.push([dTxt(s.d), 'd', '']); if (c.hasTime && rangeOn(s.t)) out.push([tmTxt(s.t), 't', '']); }
    return out;
  }
  function paintHead() {
    $('.et-chips-zone').innerHTML = FLT.map(c => { const a = chipsOf(c); return a.length ? `<div class="et-ms-chips-row"><span class="et-chips-label">${esc(c.fl)}:</span>${a.map(([t, k, v]) => `<span class="et-ms-chip">${esc(t)}<button type="button" data-rm="${k}" data-k="${esc(c.key)}" data-v="${esc(v)}" aria-label="إزالة ${esc(t)}">✕</button></span>`).join('')}</div>` : ''; }).join('');
    const ca = $('[data-clearall]'); if (ca) ca.classList.toggle('et-inactive', !anyActive());
    qAll('th').forEach(th => {
      const c = BY[th.dataset.col], n = c.flt ? count(c) : 0, act = sort.key === c.key;
      th.classList.toggle('et-flt-on', n > 0);
      const b = th.querySelector('.et-th-cnt'); if (b) b.textContent = n > 1 ? n : n ? '●' : '';
      th.classList.toggle('et-sorted', act);
      if (c.sortable) th.setAttribute('aria-sort', act ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      const i = th.querySelector('.et-sort-icon'); if (i) { i.textContent = act ? (sort.dir === 'asc' ? '▲' : '▼') : ''; i.classList.toggle('et-active', act); }
    });
  }
  function removeChip(k, kind, v) {
    const c = BY[k], s = st[k];
    if (kind === 'v') s.sel.delete(v); else if (kind === 'r') s.from = s.to = ''; else if (kind === 'k') s.tok = s.tok.filter(t => t !== v);
    else if (kind === 'q') s.q = ''; else if (kind === 'd') s.d = blank().d; else s.t = blank().t;
    changed(0); return c;
  }
  function clearAll() { closePop(); FLT.forEach(c => { st[c.key] = blank(); }); changed(0); }

  /* ═══ النافذة ═══ */
  let pop = null, pk = null, anchor = null, pq = '', py = 0, si = -1, tp = null, tw = null, ta = null, tmMin = null;
  const pc = () => BY[pk];
  function closePop() { closeTp(); if (pop) pop.remove(); pop = pk = anchor = null; pq = ''; si = -1; }
  function openPop(k, a) {
    hideTip(); if (pk === k) { closePop(); return; }
    instances.forEach(i => i.closePopups());
    pk = k; anchor = a; pop = document.createElement('div'); pop.className = 'et-pop'; pop.style.zIndex = cfg.zIndex || 200;
    document.body.appendChild(pop);
    const m = st[k].d.month; py = m ? +m.slice(0, 4) : +today().slice(0, 4);
    buildPop(); focusPop();
  }
  const focusPop = () => { const f = pop && pop.querySelector('[data-autofocus]'); if (f) f.focus(); };
  function placeAt(el, a, gap, alignRight) {
    const r = a.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.max(8, Math.min(alignRight ? r.right - w : r.left, innerWidth - w - 8)) + 'px';
    let top = r.bottom + gap; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - gap);
    el.style.top = top + 'px';
  }
  function place() { if (!pop) return; if (!document.contains(anchor) || !anchor.offsetParent) { closePop(); return; } placeAt(pop, anchor, 6, true); }
  function itemsOf(c) {
    if (server) return (c.items || []).map(i => ({ v: String(i.value), l: String(i.label) }));
    const m = new Map();
    rows.forEach(r => new Set(c.type === 'number' ? [String(num(c, r) ?? '')] : listOf(c, r)).forEach(v => m.set(v, (m.get(v) || 0) + 1)));
    const a = [...m].map(([v, n]) => ({ v, l: String(lbl(c, v)), n }));
    return a.sort((x, y) => c.type === 'number' ? x.v - y.v : x.l.localeCompare(y.l, 'ar', { numeric: true }));
  }
  const visItems = c => { const q = norm(pq); return itemsOf(c).filter(i => !q || norm(i.l).includes(q)); };
  function listHtml(c) {
    return visItems(c).map(i => `<div class="et-ms-item ${st[c.key].sel.has(i.v) ? 'et-on' : ''}" data-ms="${esc(i.v)}" role="checkbox" tabindex="0" aria-checked="${st[c.key].sel.has(i.v)}"><span class="et-cb"></span><span>${esc(i.l)}</span>${i.n ? `<span class="et-ms-cnt">${int(i.n)}</span>` : ''}</div>`).join('') || '<div class="et-empty" style="padding:14px">لا نتائج</div>';
  }
  const srch = c => itemsOf(c).length >= SEARCH_MIN ? `<input class="et-inp" data-msq placeholder="بحث..." aria-label="بحث في ${esc(c.label)}" ${c.type === 'list' ? 'data-autofocus' : ''}>` : '';
  const dim = (c, w) => { const s = st[c.key]; return w === 'range' ? s.sel.size > 0 : rangeOn(s); };
  function suggest(c) {
    const s = st[c.key];
    if (c.digits) {
      const ps = digitParts(s.q), p = ps[ps.length - 1]; if (!p) return [[], 0];
      const done = new Set(s.tok), m = new Set(server ? (c.suggest ? c.suggest(p) : []).map(latin) : rows.map(r => memo(c, r).n));
      const a = [...m].filter(v => v.includes(p) && !done.has(digitParts(v).join(''))).sort((x, y) => y.localeCompare(x, 'en', { numeric: true }));
      return [a.slice(0, 10).map(v => ({ v: digitParts(v).join(''), l: v })), Math.max(0, a.length - 10)];
    }
    const q = norm(s.q); if (!q) return [[], 0];
    const ws = q.split(' '), done = new Set(s.tok.map(norm)), m = new Map();
    (server ? (c.suggest ? c.suggest(s.q.trim()) : []) : rows.map(r => val(c, r))).forEach(v => { if (v != null && v !== '' && ws.every(w => norm(v).includes(w)) && !done.has(norm(v))) m.set(String(v), (m.get(String(v)) || 0) + 1); });
    const a = [...m].sort((x, y) => x[0].localeCompare(y[0], 'ar'));
    return [a.slice(0, 10).map(([v, n]) => ({ v, l: v, n: server ? 0 : n })), Math.max(0, a.length - 10)];
  }
  function suggHtml(c) {
    if (!qClean(c) || (server && !c.suggest)) return '';
    const [a, more] = suggest(c);
    if (!a.length) return `<div class="et-sg-empty">مفيش اقتراحات${c.multiTok ? ' — Enter بيضيف اللي كتبته كبحث جزئي' : ''}</div>`;
    return a.map((i, n) => `<div class="et-ms-item et-sg ${n === si ? 'et-act' : ''}" data-sg="${n}" data-sgv="${esc(i.v)}"><span>${esc(i.l)}</span>${i.n ? `<span class="et-ms-cnt">${int(i.n)}</span>` : ''}</div>`).join('') + (more ? `<div class="et-sg-more">+${int(more)} أخرى — كمّل الكتابة لتضييق النتائج</div>` : '');
  }
  function buildPop() {
    closeTp();
    const c = pc(), s = st[c.key], id = `et-${cfg.id}-${c.key}`; let h = `<div class="et-pop-hd et-has-act"><span>${esc(c.fl)}</span>${CLEAR('clear')}</div>`;
    const ALL = '<button class="et-lnk" type="button" data-act="all">تحديد الكل</button>';
    if (c.type === 'list') {
      const x = srch(c);
      h = `<div class="et-pop-hd">${esc(c.fl)}</div><div class="et-ms-ftr-top">${CLEAR('clear')}${ALL}</div>${x ? `<div class="et-pop-srch">${x}</div>` : ''}<div class="et-ms-list">${listHtml(c)}</div>`;
    } else if (c.type === 'number') {
      const f = (w, t) => `<div><label for="${id}-${w}">${t}</label><input id="${id}-${w}" type="number" class="et-inp" data-r="${w}" value="${esc(s[w])}"></div>`;
      h += `<div class="et-pop-body"><div class="et-sec ${dim(c, 'range') ? 'et-dim' : ''}" data-sec="range"><div class="et-sec-t">نطاق (من — إلى)</div><div class="et-rng">${f('from', 'من')}${f('to', 'إلى')}</div></div>` +
        (server ? '' : `<div class="et-sec ${dim(c, 'list') ? 'et-dim' : ''}" data-sec="list"><div class="et-sec-h"><span class="et-sec-t">أو اختار قيم</span>${ALL}</div>${srch(c)}<div class="et-ms-list">${listHtml(c)}</div></div>`) + '</div>';
    } else if (c.type === 'text') {
      h += `<div class="et-pop-body"><div class="et-search-wrap"><input id="${id}" class="et-inp ${qClean(c) ? 'et-has-value' : ''}" data-q aria-label="${esc(c.label)}" value="${esc(s.q)}" ${c.digits ? 'inputmode="numeric"' : ''} placeholder="${c.multiTok ? 'اكتب واضغط Enter' : 'اكتب للبحث'}" autocomplete="off" data-autofocus><span class="et-search-icon">🔍</span></div><div class="et-sugg">${suggHtml(c)}</div>` +
        `<div class="et-tok-row">${s.tok.map(t => `<span class="et-ms-chip">${esc(t)}<button type="button" data-tokrm="${esc(t)}" aria-label="إزالة ${esc(t)}">✕</button></span>`).join('')}</div>` +
        (c.multiTok ? `<div class="et-hint">${c.digits ? 'تقدر تلزق كذا رقم مع بعض.' : 'الكلمات بأي ترتيب.'} تقدر تضيف أكتر من قيمة، والنتيجة أي واحدة منهم.</div>` : '') + '</div>';
    } else {
      const d = s.d, cy = +today().slice(0, 4); h += '<div class="et-pop-body">';
      if (c.hasDate) {
        const pb = p => `<button type="button" data-preset="${p}" class="${d.preset === p ? 'et-on' : ''}">${PRESETS[p]}</button>`;
        const di = (w, t) => `<div><label for="${id}-${w}">${t}</label><div class="et-dt-wrap"><input type="date" class="et-inp" id="${id}-${w}" data-d="${w}" value="${d[w]}">${ICO_CAL}</div></div>`;
        h += `<div class="et-sec"><div class="et-pills et-c3">${['today', 'yesterday', 'last3', 'last7', 'last14', 'last21', 'last30', 'last60', 'last90'].map(pb).join('')}</div></div>` +
          `<div class="et-sec"><div class="et-pills et-c4">${['thisMonth', 'lastMonth', 'thisYear', 'lastYear'].map(pb).join('')}</div></div>` +
          `<div class="et-sec"><div class="et-yr-step"><button type="button" data-yr="-1" aria-label="السنة السابقة" ${py <= cy - 10 ? 'disabled' : ''}>›</button><button type="button" class="et-yr-lbl ${d.month === String(py) ? 'et-on' : ''}" data-mon="${py}" aria-label="العام كله">${py}</button><button type="button" data-yr="1" aria-label="السنة التالية" ${py >= cy ? 'disabled' : ''}>‹</button></div>` +
          `<div class="et-pills et-c6">${MONTHS.map((n, i) => { const v = `${py}-${pad(i + 1)}`; return `<button type="button" data-mon="${v}" class="${d.month === v ? 'et-on' : ''}">${n}</button>`; }).join('')}</div></div>` +
          `<div class="et-sec"><div class="et-rng">${di('from', 'من تاريخ')}${di('to', 'إلى تاريخ')}</div></div>`;
      }
      if (c.hasTime) {
        const tf = (w, t) => `<div><label>${t}</label><div class="et-dt-wrap"><button type="button" class="et-inp et-tf-btn" data-tf="${w}" aria-label="${t}"><span class="et-tf-v"></span>${ICO_CLK}</button></div></div>`;
        h += `<div class="et-sec"><div class="et-sl-lbl"></div><div class="et-dual"><div class="et-dual-track"><div class="et-dual-fill"></div></div><input type="range" min="0" max="1440" step="1" data-sl aria-label="من وقت"><input type="range" min="0" max="1440" step="1" data-sl aria-label="إلى وقت"></div></div>` +
          `<div class="et-sec"><div class="et-rng">${tf('from', 'من وقت')}${tf('to', 'إلى وقت')}</div><div class="et-tf-warn"></div></div>`;
      }
      h += '</div>';
    }
    pop.innerHTML = h; pop.classList.toggle('et-wide', !!(c.hasDate || c.hasTime));
    if (c.hasTime) syncTime(false);
    place();
  }
  const renderList = () => { const l = pop && pop.querySelector('.et-ms-list'); if (l) l.innerHTML = listHtml(pc()); };
  const markDim = () => { if (pop) pop.querySelectorAll('[data-sec]').forEach(e => e.classList.toggle('et-dim', dim(pc(), e.dataset.sec))); };
  const syncNum = () => { if (pop) pop.querySelectorAll('[data-r]').forEach(i => { i.value = st[pk][i.dataset.r]; }); };
  function addTok(c, vals) {
    const s = st[c.key]; vals.forEach(v => { v = server ? v.replace(/,/g, ' ').trim() : v; if (v && !s.tok.some(t => norm(t) === norm(v))) s.tok.push(v); });
    s.q = ''; si = -1; buildPop(); focusPop(); changed();
  }
  function pickSugg(c, v) {
    if (!c.multiTok) { st[c.key].q = v; changed(0); closePop(); return; }
    addTok(c, c.digits ? digitParts(st[c.key].q).slice(0, -1).concat(v) : [v]);
  }
  function setMonth(k, v) {
    const d = st[k].d; if (d.month === v) { st[k].d = blank().d; return; }
    const r = v.length === 4 ? [`${v}-01-01`, `${v}-12-31`] : monthRange(+v.slice(0, 4), +v.slice(5)); st[k].d = { preset: '', month: v, from: r[0], to: r[1] };
  }
  function popClick(t) {
    const c = pc(), s = st[pk], q = x => t.closest(x); let e;
    if (tp && !q('[data-tf]')) closeTp();
    if ((e = q('[data-tf]'))) { toggleTp(e.dataset.tf, e); return; }
    if ((e = q('[data-sg]'))) { pickSugg(c, e.dataset.sgv); return; }       // قبل فرع .ms-item
    if ((e = q('[data-ms]'))) { const v = e.dataset.ms; s.sel.has(v) ? s.sel.delete(v) : s.sel.add(v); s.from = s.to = ''; renderList(); syncNum(); markDim(); changed(); return; }
    if ((e = q('[data-tokrm]'))) { s.tok = s.tok.filter(x => x !== e.dataset.tokrm); buildPop(); focusPop(); changed(); return; }
    if ((e = q('[data-yr]'))) { py += +e.dataset.yr; buildPop(); return; }
    if ((e = q('[data-mon]'))) { setMonth(pk, e.dataset.mon); buildPop(); changed(0); return; }
    if ((e = q('[data-preset]'))) { const p = e.dataset.preset, r = presetRange(p); s.d = { preset: p, month: '', from: r[0], to: r[1] }; buildPop(); changed(0); return; }
    if (!(e = q('[data-act]'))) return;
    if (e.dataset.act === 'clear') { st[pk] = blank(); pq = ''; buildPop(); changed(0); }
    else { visItems(c).forEach(i => s.sel.add(i.v)); s.from = s.to = ''; renderList(); syncNum(); markDim(); changed(); }
  }

  /* ═══ الوقت ═══ */
  function syncTime(fromSlider) {
    const a = st[pk].t, lo = a.from ? hm2m(a.from) : 0, hi = a.to ? hm2m(a.to) : 1440, L = Math.min(lo, hi), H = Math.max(lo, hi), f = pop.querySelector('.et-dual-fill');
    f.style.right = L / 14.4 + '%'; f.style.left = 100 - H / 14.4 + '%';
    pop.querySelector('.et-sl-lbl').innerHTML = `من <b>${mLbl(L)}</b> إلى <b>${mLbl(H)}</b>`;
    if (!fromSlider) { const x = pop.querySelectorAll('[data-sl]'); x[0].value = lo; x[1].value = hi; }
    ['from', 'to'].forEach(w => { const v = pop.querySelector(`[data-tf="${w}"] .et-tf-v`); v.textContent = a[w] ? fT(a[w]) : '--:--'; v.classList.toggle('et-ph', !a[w]); });
    pop.querySelector('.et-tf-warn').textContent = lo > hi ? 'وقت «من» بعد وقت «إلى» — مفيش نتايج' : '';
  }
  function slide(t) {
    t.value = Math.round(t.value / 5) * 5;
    const v = [...pop.querySelectorAll('[data-sl]')].map(i => +i.value), a = Math.min(...v), b = Math.max(...v);
    st[pk].t = { from: a > 0 ? m2hm(a) : '', to: b < 1440 ? m2hm(b) : '' }; syncTime(true); changed();
  }
  function closeTp() { if (tp) tp.remove(); if (ta) ta.classList.remove('et-open'); tp = tw = ta = tmMin = null; }
  function toggleTp(w, a) {
    if (tp && tw === w) { closeTp(); return; }
    closeTp(); tw = w; ta = a; a.classList.add('et-open');
    const col = (t, s, n, at, f) => `<div class="et-tp-col"><div class="et-tp-hd">${t} <small>${s}</small></div><div class="et-tp-list">${Array.from({ length: n }, (_, i) => `<button type="button" class="et-tp-it" data-${at}="${i}">${f(i)}</button>`).join('')}</div></div>`;
    tp = document.createElement('div'); tp.className = 'et-tp'; tp.style.zIndex = (cfg.zIndex || 200) + 5; tp.setAttribute('role', 'dialog');
    tp.innerHTML = `<div class="et-tp-cols">${col('ساعة', 'HH', 24, 'tph', h => `${pad(h % 12 || 12)} ${h < 12 ? 'ص' : 'م'}`)}<div class="et-tp-sep">:</div>${col('دقيقة', 'MM', 60, 'tpm', pad)}</div><div class="et-tp-ft"><button class="et-lnk" type="button" data-tpclear>مسح</button><button class="et-tp-done" type="button" data-tpdone>تم</button></div>`;
    document.body.appendChild(tp); placeAt(tp, a, 4, false); markTp();
    tp.querySelectorAll('.et-tp-it.et-on').forEach(b => { const l = b.parentElement; l.scrollTop = b.offsetTop - l.clientHeight / 2 + b.offsetHeight / 2; });
  }
  function markTp() {
    const v = st[pk].t[tw], h = v ? +v.slice(0, 2) : -1, m = v ? +v.slice(3) : tmMin ?? -1;
    tp.querySelectorAll('[data-tph]').forEach(b => b.classList.toggle('et-on', +b.dataset.tph === h)); tp.querySelectorAll('[data-tpm]').forEach(b => b.classList.toggle('et-on', +b.dataset.tpm === m));
  }
  function tpClick(t) {
    if (t.closest('[data-tpdone]')) { closeTp(); return; }
    const a = st[pk].t, cur = a[tw], b = t.closest('.et-tp-it');
    if (t.closest('[data-tpclear]')) { a[tw] = ''; tmMin = null; }
    else if (!b) return;
    else if (b.dataset.tph !== undefined) a[tw] = `${pad(b.dataset.tph)}:${cur ? cur.slice(3) : pad(tmMin ?? 0)}`;
    else if (cur) a[tw] = `${cur.slice(0, 2)}:${pad(b.dataset.tpm)}`;
    else { tmMin = +b.dataset.tpm; markTp(); return; }                      // دقيقة قبل الساعة → بتستنى
    syncTime(false); markTp(); changed();
  }

  /* ═══ تولتيب ═══ */
  let tip = null;
  function hideTip() { if (tip) tip.remove(); tip = null; }
  function showTip(b) {
    hideTip(); const c = BY[b.dataset.flt]; if (!count(c) || pk === c.key) return;
    const s = st[c.key].d, x = c.hasDate && rangeOn(s) && (s.preset || s.month);
    tip = document.createElement('div'); tip.className = 'et-tip';
    tip.textContent = chipsOf(c).map(([t, k]) => k === 'd' && x ? `${t}: ${dRange(s)}` : t).join(c.type === 'text' ? ' أو ' : c.type === 'list' || c.type === 'number' ? '، ' : ' · ');
    document.body.appendChild(tip); placeAt(tip, b, 6, true);
  }

  /* ═══ الأحداث ═══ */
  on(document, 'click', e => {
    const t = e.target;
    if (!(t instanceof Element) || !document.contains(t)) return;           // الهدف اتشال بإعادة رسم → مفيش قرار قفل
    if (tp && tp.contains(t)) { tpClick(t); return; }
    if (pop && pop.contains(t)) { if (t.matches('.et-dt-wrap input')) { try { t.showPicker(); } catch (_) { /* iframe */ } } popClick(t); return; }
    const mine = root.contains(t), f = mine && t.closest('[data-flt]');
    if (f) { openPop(f.dataset.flt, f); return; }
    if (pop) closePop();
    if (!mine) return;
    let x;
    if ((x = t.closest('[data-rm]')) && x.closest('.et-chips-zone')) { removeChip(x.dataset.k, x.dataset.rm, x.dataset.v); return; }
    if (t.closest('[data-clearall]')) { if (anyActive()) clearAll(); return; }
    if ((x = t.closest('th [data-sort]'))) { toggleSort(x.dataset.sort); return; }
    if ((x = t.closest('[data-pg]'))) { page += +x.dataset.pg; load(); return; }
    if (t.closest('[data-retry]')) { load(); return; }
    if ((x = t.closest('[data-et-act]'))) { const tr = x.closest('tr'); if (cfg.onAction) cfg.onAction(x.dataset.etAct, tr && tb.contains(tr) ? trRow.get(tr) : null, x, e); return; }
    if (t.closest('.et-tbl-toggle') || (t.closest('.et-tbl-bar') && !t.closest('button,a,input,select,label'))) toggleBody();
  });
  function toggleBody() { const c = wrap.classList.toggle('et-collapsed'); togB.classList.toggle('et-open', !c); togB.setAttribute('aria-expanded', String(!c)); }
  on(document, 'change', e => {
    const t = e.target; if (!cfg.select || !root.contains(t)) return;
    if (t.matches('[data-selrow]')) { const k = keyOf(trRow.get(t.closest('tr'))); t.checked ? selKeys.add(k) : selKeys.delete(k); }
    else if (t.matches('[data-selall]')) view.filter(canSel).forEach(r => t.checked ? selKeys.add(keyOf(r)) : selKeys.delete(keyOf(r)));
    else return;
    selSig = selected().map(keyOf).join('\u0000'); selChanged();
  });
  on(document, 'input', e => {
    const t = e.target; if (!pop || !pop.contains(t)) return;
    const s = st[pk], D = t.dataset;
    if (D.q !== undefined) { s.q = t.value; t.classList.toggle('et-has-value', !!t.value.trim()); si = -1; pop.querySelector('.et-sugg').innerHTML = suggHtml(pc()); place(); changed(server ? 400 : 0); }
    else if (D.d) { s.d[D.d] = t.value; s.d.preset = s.d.month = ''; pop.querySelectorAll('.et-pills .et-on,.et-yr-lbl').forEach(b => b.classList.remove('et-on')); changed(); }
    else if (D.r) { s[D.r] = t.value; if (s.sel.size) { s.sel.clear(); renderList(); } markDim(); changed(server ? 400 : 0); }
    else if (D.sl !== undefined) slide(t);
    else if (D.msq !== undefined) { pq = t.value; renderList(); }
  });
  on(document, 'keydown', e => {
    if (e.target instanceof Element && e.target.matches('[data-sort]') && root.contains(e.target) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleSort(e.target.dataset.sort); return; }
    if (!pop) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (tp) closeTp(); else { const a = anchor; closePop(); a.focus(); } return; }
    if (!pop.contains(e.target) || e.isComposing) return;
    const c = pc();
    if (e.target.matches('[data-ms]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const v = e.target.dataset.ms; popClick(e.target); const n = [...pop.querySelectorAll('[data-ms]')].find(i => i.dataset.ms === v); if (n) n.focus(); return; }
    if (e.target.matches('[data-q]')) {
      const sg = [...pop.querySelectorAll('[data-sg]')];
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sg.length) {
        e.preventDefault(); si = e.key === 'ArrowDown' ? (si + 1) % sg.length : si <= 0 ? sg.length - 1 : si - 1;
        sg.forEach((b, n) => b.classList.toggle('et-act', n === si)); sg[si].scrollIntoView({ block: 'nearest' }); return;
      }
      if (e.key === 'Enter') {
        e.preventDefault(); if (si >= 0 && sg[si]) { pickSugg(c, sg[si].dataset.sgv); return; }
        if (c.multiTok && qClean(c)) { addTok(c, c.digits ? digitParts(st[pk].q) : [st[pk].q.trim().replace(/\s+/g, ' ')]); return; }
        closePop();
      }
    } else if (e.key === 'Enter' && e.target.matches('[data-r],[data-d]')) { e.preventDefault(); closePop(); }
  }, true);
  on(document, 'scroll', e => { hideTip(); if (pop && !(e.target instanceof Node && pop.contains(e.target))) place(); if (tp && !tp.contains(e.target)) closeTp(); }, true);
  on(window, 'resize', () => { hideTip(); closeTp(); place(); kick(); });
  on(root, 'mouseover', e => { const b = e.target.closest('[data-flt]'); if (b) showTip(b); else hideTip(); });
  on(root, 'mouseleave', hideTip);

  /* ═══ عرض الأعمدة — كل الأعمدة متماثلة بالتناسب (W المفضّل · E المعروض) ═══ */
  const LS = `eco_table_w:${location.pathname}:${cfg.id}`, SIG = COLS.map(c => c.key).join('|'), W = {};
  let ready = false, drag = null, badge = null, raf = 0, badgeT = 0;
  const avail = () => scr.clientWidth;
  const sum = o => COLS.reduce((a, c) => a + o[c.key], 0);
  function saveW() { try { localStorage.setItem(LS, JSON.stringify({ sig: SIG, w: W })); } catch (_) { /* تخزين معطّل */ } }
  function loadW() {      // توقيع الأعمدة بيبطّل المحفوظ لوحده لو عمود اتضاف أو اتشال
    try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); return s && s.sig === SIG && COLS.every(c => s.w[c.key] >= MIN_W && s.w[c.key] <= MAX_W) && sum(s.w) <= Math.max(2 * avail(), 2000) ? s.w : null; } catch (_) { return null; }
  }
  function effective(av, pin) {
    const E = Object.assign({}, W), free = drag && drag.free; if (pin === undefined) pin = drag && !drag.free ? drag.k : null;
    const S = sum(E);
    if (S > av && !free) {
      for (const lim of [SOFT_MIN, MIN_W]) {
        const need = sum(E) - av; if (need <= 0) break;
        const ex = COLS.reduce((a, c) => a + (c.key !== pin ? E[c.key] - Math.min(E[c.key], lim) : 0), 0); if (ex <= 0) continue;
        const r = Math.min(1, need / ex);
        COLS.forEach(c => { if (c.key !== pin) { const w = E[c.key], f = Math.min(w, lim); E[c.key] = Math.max(f, Math.floor(w - (w - f) * r)); } });
      }
      if (sum(E) > av) Object.assign(E, W);
    } else if (S < av) {
      const o = COLS.filter(c => c.key !== pin); if (!o.length) return E;
      const target = av - (pin ? W[pin] : 0), so = o.reduce((a, c) => a + W[c.key], 0);
      o.forEach(c => { E[c.key] = Math.floor(W[c.key] * target / so); }); E[o[o.length - 1].key] += target - o.reduce((a, c) => a + E[c.key], 0);
    }
    return E;
  }
  function applyW() {
    if (!ready || avail() <= 0) return;
    const E = effective(avail()); qAll('col').forEach(c => { c.style.width = E[c.dataset.c] + 'px'; }); tbl.style.width = sum(E) + 'px';
  }
  function initW() {      // القياس بيستنى الجدول يبقى ظاهر وفيه صفوف — تاب مخفي عرضه صفر
    if (ready || avail() <= 0 || !fontsOk) return;
    const saved = loadW(); if (!saved && !live.size) return;
    if (saved) Object.assign(W, saved);
    else {
      tbl.classList.add('et-measuring');
      qAll('th').forEach(th => { const c = BY[th.dataset.col]; W[c.key] = c.width || Math.min(INIT_CAP, Math.max(MIN_W, Math.round(th.getBoundingClientRect().width))); });
      tbl.classList.remove('et-measuring');
    }
    tbl.classList.remove('et-auto'); ready = true;
  }
  let fontsOk = !(document.fonts && document.fonts.ready);
  if (!fontsOk) document.fonts.ready.then(() => { fontsOk = true; initW(); applyW(); });
  function kick() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!dead) { initW(); applyW(); if (pop) place(); } }); }
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(kick); if (ro) ro.observe(scr);
  function showBadge(t, ms) { clearTimeout(badgeT); if (!badge) { badge = document.createElement('div'); badge.className = 'et-w-badge'; document.body.appendChild(badge); } badge.textContent = t; if (ms) badgeT = setTimeout(hideBadge, ms); }
  function hideBadge() { if (badge) badge.remove(); badge = null; }
  const bake = pin => Object.assign(W, effective(avail(), pin));
  function capFor(k) { const room = avail() - COLS.reduce((a, c) => a + (c.key !== k ? Math.min(W[c.key], SOFT_MIN) : 0), 0); return room < W[k] ? { cap: MAX_W, free: true } : { cap: Math.min(MAX_W, room), free: false }; }
  on(root, 'pointerdown', e => {
    const h = e.target.closest('[data-rz]'); if (!h || !ready || e.button) return;
    e.preventDefault(); e.stopPropagation(); closePop(); hideTip();
    const k = h.dataset.rz, prev = Object.assign({}, W); bake(null); const c = capFor(k);
    drag = { k, prev, moved: false, x: e.clientX, w: W[k], cap: c.cap, free: c.free, sign: getComputedStyle(tbl).direction === 'rtl' ? -1 : 1, h };
    try { h.setPointerCapture(e.pointerId); } catch (_) { /* متصفح قديم */ }
    h.classList.add('et-active'); document.body.classList.add('et-col-resizing'); qAll('col').forEach(x => x.classList.toggle('et-hl', x.dataset.c === k)); showBadge(W[k] + ' px');
  });
  on(document, 'pointermove', e => {
    if (!drag) return;
    const raw = Math.round(drag.w + drag.sign * (e.clientX - drag.x)); if (raw === drag.w && !drag.moved) return;
    drag.moved = true; W[drag.k] = Math.max(MIN_W, Math.min(drag.cap, raw)); applyW(); showBadge(W[drag.k] + ' px' + (raw > drag.cap && !drag.free ? ' · أقصى مساحة متاحة' : ''));
  });
  function endDrag() {
    if (!drag) return; const d = drag;
    d.h.classList.remove('et-active'); document.body.classList.remove('et-col-resizing'); qAll('col').forEach(c => c.classList.remove('et-hl'));
    if (d.moved) bake(d.k); else Object.assign(W, d.prev);
    drag = null; hideBadge(); applyW(); if (d.moved) saveW();
  }
  on(document, 'pointerup', endDrag); on(document, 'pointercancel', endDrag);
  on(root, 'dblclick', e => {
    const h = e.target.closest('[data-rz]'); if (!h || !ready) return;
    const k = h.dataset.rz, i = COLS.findIndex(c => c.key === k); tbl.classList.add('et-measuring');
    let w = qAll('th')[i].querySelector('.et-th-in').getBoundingClientRect().width;
    [...tb.children].forEach(tr => { if (tr.children.length !== COLS.length) return; const g = document.createRange(); g.selectNodeContents(tr.children[i]); w = Math.max(w, g.getBoundingClientRect().width); });
    tbl.classList.remove('et-measuring');
    const want = Math.max(MIN_W, Math.min(MAX_W, Math.ceil(w + 16))); bake(null); const c = capFor(k);
    W[k] = Math.max(MIN_W, Math.min(c.cap, want)); bake(k); applyW(); saveW();
    if (want > c.cap && !c.free) showBadge('العمود وصل لأقصى مساحة متاحة في الكارت', 2500);
  });

  /* ═══ الواجهة ═══ */
  const need = k => { if (!st[k]) throw new Error(`EcoTable: مفيش فلتر على العمود ${k}`); return BY[k]; };
  const api = {
    id: cfg.id, root, body: tb, mode: server ? 'server' : 'client',
    setRows: (a) => {
      rows = Array.isArray(a) ? a : []; cache = new WeakMap(); loaded = true;
      if (!server && rows.length) FLT.filter(c => st[c.key].sel.size).forEach(c => { const ok = new Set(itemsOf(c).map(i => i.v)); st[c.key].sel.forEach(v => { if (!ok.has(v)) st[c.key].sel.delete(v); }); });
      paint();
    },
    refresh: () => { cache = new WeakMap(); paint(); },
    reload: (o) => { if (o && o.firstPage) page = 1; return load(); },
    rows: () => view.slice(), allRows: () => rows.slice(), total: () => server ? total : view.length, isLoaded: () => loaded,
    params, sortParams, anyActive, selected,
    clearSelection: () => { selKeys.clear(); if (cfg.select) selChanged(); },
    getFilter: k => { need(k); return [...st[k].sel]; },
    setFilter: (k, v) => { const c = need(k); if (c.type !== 'list') throw new Error('EcoTable: setFilter للأعمدة list بس'); st[k].sel = new Set([].concat(v || []).map(String)); if (pk === k) renderList(); changed(0); },
    filterText: (skip = []) => FLT.filter(c => count(c) && !skip.includes(c.key)).map(c => `${c.fl}: ${chipsOf(c).map(x => x[0]).join('، ')}`).join(' · '),
    setItems: (k, items) => { need(k).items = items || []; if (pk === k) buildPop(); paintHead(); },
    items: k => itemsOf(need(k)).map(i => ({ value: i.v, label: i.l, count: i.n })),
    clear: clearAll, setUpdated: (t) => { $('.et-upd').textContent = t || ''; }, banner: (html) => { $('.et-banner').innerHTML = html || ''; },
    closePopups: () => { closePop(); hideTip(); },
    reset: () => {       // خروج الموظف: فلاتر + ترتيب + صفوف + أي رد لسه في الطريق
      seq++; clearTimeout(timer); if (ctl) ctl.abort(); closePop(); hideTip(); root.classList.remove('et-loading');
      FLT.forEach(c => { st[c.key] = blank(); }); sort = { key: null, dir: null }; page = 1; rows = []; view = []; total = null; loaded = false; selKeys.clear();
      api.banner(''); api.setUpdated(''); paint(); $('.et-results-count').textContent = '—';
    },
    destroy: () => { api.reset(); dead = true; ac.abort(); if (ro) ro.disconnect(); instances.splice(instances.indexOf(api), 1); root.remove(); },
  };
  instances.push(api);
  paintHead(); stateRow(esc(cfg.emptyText || 'لا توجد بيانات'));
  if (cfg.rows) api.setRows(cfg.rows);
  return api;
}
EcoTable.version = VERSION; EcoTable.instances = instances; EcoTable.closeAll = () => instances.forEach(i => i.closePopups());
G.EcoTable = EcoTable;
})(typeof window !== 'undefined' ? window : globalThis);
/* ECO-TABLE:js END */
