/* ECO-TABLE:js BEGIN v1.1.1 sha:0df13f617dad9469 — ⛔ منسوخ آليًا من ecommoda-html-builder/assets/eco-table، ممنوع التعديل هنا */
/* محرّك الجدول الموحّد — EcomModa. ⛔ ممنوع التعديل جوه أي أداة: التعديل في المهارة وبعدين sync.mjs.
   العقد الكامل (الإعدادات والدوال): references/table-engine.md */
(function (G) {
'use strict';
if (G.EcoTable) return;
const VERSION = '1.1.1';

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
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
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
/* تنسيقات الأرقام — نفس النص في الخلية والفلتر والـ chips والإجمالي. السالب بعلامة U+2212 */
const NEG = '\u2212';
const FORMATS = { int: { dec: 0 }, money: {}, money0: { dec: 0 }, money2: { dec: 2 }, signed: { sign: true }, percent: { dec: 1, suffix: '%' } };
function fmtNum(v, o) {
  let n = +v; if (!Number.isFinite(n)) return String(v ?? '');
  if (o.minor) n /= o.minor;
  const a = Math.abs(n), d = o.dec !== undefined ? o.dec : Math.round(a * 100) % 100 ? 2 : 0;
  const s = a.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  return (n < 0 && Math.round(a * 10 ** d) ? NEG : o.sign && n > 0 ? '+' : '') + s + (o.suffix || '');
}
const FUNNEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>';
const ICO = p => `<svg class="et-dt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICO_CAL = ICO('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>');
const ICO_CLK = ICO('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
const CLEAR = act => `<button class="et-clear-btn" type="button" data-act="${act}">✕ مسح الاختيار</button>`;
const TYPES = ['list', 'number', 'text', 'date', 'time', 'datetime'];
const SEARCH_MIN = 10, MIN_W = 64, MAX_W = 700, INIT_CAP = 260, SOFT_MIN = 90, NARROW = 40;
const EMPTY = '\u2014';
const INTERACTIVE = 'a,button,input,select,label,textarea,[data-et-act]';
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
  const SEL = cfg.select || null, GRP = cfg.group || null;
  const SRC_ORDER = cfg.order === 'source';                  // ترتيب المصدر: مفيش ترتيب مستخدم خالص (طابور طباعة، ورقة شغل)
  const DEF = cfg.defaultSort && typeof cfg.defaultSort === 'object' ? { key: cfg.defaultSort.key, dir: cfg.defaultSort.dir || 'asc' } : null;
  const defCmp = typeof cfg.defaultSort === 'function' ? cfg.defaultSort : null;
  const PM = Object.assign({ sortBy: 'sortBy', sortDir: 'sortDir' }, cfg.paramNames || {});
  const TOG = cfg.detail && cfg.detailToggle ? cfg.detailToggle : null;      // true = سهم · 'row' = الضغط على الصف كمان
  if ((cfg.select || TOG || cfg.columns.some(c => c.edit)) && !cfg.rowKey) warn('rowKey إلزامي مع select/detailToggle/edit');

  /* ═══ الأعمدة ═══ */
  const seen = new Set(), src = cfg.columns.slice();
  if (cfg.search) {          // بحث شامل فوق الجدول — عمود فلتر من غير عرض
    const s = cfg.search;
    src.push({ key: '__q', label: s.label || 'بحث', filterLabel: s.label || 'بحث', type: 'text', digits: s.digits, param: s.param, show: false, funnel: false, sort: false, multi: s.multi,
      value: s.value || (r => (s.keys || []).map(k => r[k] ?? '').join(' ')) });
  }
  if (SEL && SEL.filter) src.push({ key: '__selst', label: SEL.filterLabel || 'التحديد', type: 'list', show: false, funnelIn: '__sel', sort: false,
    value: r => (SEL.state && SEL.state(r)) || (isSel(r) ? 'on' : 'off'), labels: Object.assign({ on: 'محدد', off: 'مش محدد' }, SEL.stateLabels || {}) });
  const COLS = src.map(c => {
    if (seen.has(c.key)) throw new Error(`EcoTable: مفتاح عمود مكرر ${c.key}`);
    seen.add(c.key);
    if (c.type && !TYPES.includes(c.type)) throw new Error(`EcoTable: نوع غير معروف ${c.type}`);
    return Object.assign({}, c);
  });
  if (SEL) COLS.unshift({ key: '__sel', label: '', sel: true, width: NARROW, minWidth: 36, resize: false });
  if (TOG) COLS.push({ key: '__exp', label: '', exp: true, width: NARROW, minWidth: 36, resize: false });
  const BY = Object.fromEntries(COLS.map(c => [c.key, c]));
  const usedParams = new Set();
  COLS.forEach(c => {
    if (c.param && typeof c.param === 'object' && !Array.isArray(c.param)) { c.pList = c.param.list; c.param = c.param.from || c.param.to ? [c.param.from, c.param.to] : null; }
    c.pRange = Array.isArray(c.param) && c.param.length === 2;
    const two = c.type === 'date' || c.type === 'time' || c.type === 'number' || c.type === 'datetime';
    let ok = !!c.type && c.filter !== false;
    if (ok && server) {          // 🔴 عمود الـ Worker مش بيفلتره = من غير قمع. قمع بيفلتر الصفحة بس = جدول بيكدب
      ok = c.type === 'number' ? c.pRange || !!c.pList : two ? c.pRange : typeof c.param === 'string';
      if (c.param && !ok) warn(`param غلط في العمود ${c.key}`);
      if (ok) [].concat(c.pRange ? c.param : c.param || [], c.pList || [], c.timeParam || []).forEach(p => { if (usedParams.has(p)) warn(`الباراميتر ${p} متكرر في عمودين`); usedParams.add(p); });
    }
    c.flt = ok; c.fl = c.filterLabel || c.label;      // filterLabel: لما الفلتر بيدوّر في أكتر من عمود
    c.kind = c.type;
    c.show = c.show !== false;                         // show:false = عمود فلتر بس (من غير خانة)
    c.hide = typeof c.hidden === 'function' ? !!c.hidden() : !!c.hidden;
    c.fIn = c.funnel === false ? null : c.funnelIn !== undefined ? c.funnelIn || null : c.show ? c.key : 'bar';
    c.hasTime = c.type === 'time' || (c.type === 'datetime' && (!server || Array.isArray(c.timeParam)));
    c.hasDate = c.type === 'date' || c.type === 'datetime';
    c.multiTok = c.type === 'text' && (!server || c.multi === true);
    c.sortable = SRC_ORDER || !c.show || c.sel || c.exp ? false : server ? typeof c.sort === 'string' : c.sort !== false && !!(c.type || c.sortValue);
    c.firstDir = c.firstDir === 'desc' ? 'desc' : 'asc';
    c.fmt = typeof c.format === 'function' ? c.format : c.format ? Object.assign({}, FORMATS[typeof c.format === 'string' ? c.format : c.format.type] || {}, typeof c.format === 'object' ? c.format : {}) : null;
  });
  const FLT = COLS.filter(c => c.flt);
  const VIS = () => COLS.filter(c => c.show && !c.hide);

  /* ═══ البيانات ═══ */
  let rows = [], view = [], seq = [], total = null, page = 1, more = 1, loaded = false, cache = new WeakMap(), dead = false;
  let scope = null, scopeLbl = '', scopeClr = true, stOv = null, locked = false, active = null, srvFacets = {}, srvTotals = null;
  let pageSize = cfg.pageSize || 100;
  const CP = !server && cfg.paging ? Object.assign({ size: 100, mode: 'pages' }, cfg.paging) : null;   // صفحات في client: الفلترة والعدّ على الكل، الرسم صفحة
  /* عدد الصفوف في الصفحة: المستخدم يكتب أي رقم، والجدول بيفتح دايمًا على الافتراضي (مش بيتحفظ) */
  const PSE = (server || (CP && CP.mode === 'pages')) && cfg.sizeEdit !== false
    ? Object.assign({ min: 10, max: server ? (cfg.pageSize || 100) : 2000, step: 10, presets: [25, 50, 100, 200, 500] }, typeof cfg.sizeEdit === 'object' ? cfg.sizeEdit : {}) : null;
  const PS0 = server ? pageSize : CP ? CP.size : 0;
  const curSize = () => server ? pageSize : CP ? CP.size : Infinity;
  const val = (c, r) => c.value ? c.value(r) : r[c.key];
  const listOf = (c, r) => { const v = val(c, r), a = Array.isArray(v) ? v : [v]; return (a.length ? a : ['']).map(x => x == null ? '' : String(x)); };
  const fmtCol = (c, v) => v == null || v === '' ? EMPTY : typeof c.fmt === 'function' ? String(c.fmt(v)) : c.fmt ? fmtNum(v, c.fmt) : c.type === 'number' && !isNaN(v) ? int(v) : String(v);
  const toneOf = (c, v) => c.fmt && c.fmt.tone && +v ? (+v < 0 ? 'et-neg' : 'et-pos') : '';
  const lbl = (c, v) => {
    if (c.labels && hasOwn(c.labels, v)) return c.labels[v];
    if (c.labelOf) { const x = c.labelOf(v); if (x != null) return String(x); }
    const it = c.items && c.items.find(x => String(x.value) === v); if (it) return String(it.label);
    if (v === '__any') return c.any || 'أي قيمة';
    if (v === '') return c.none || 'غير محدد';
    return c.type === 'number' && c.fmt ? fmtCol(c, v) : v;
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
  const base = () => scope && !server ? rows.filter(scope) : rows;     // النطاق قبل الفلاتر والعدّ

  /* ═══ حالة الفلاتر ═══ */
  const blank = () => ({ sel: new Set(), mode: 'list', from: '', to: '', q: '', tok: [], d: { preset: '', month: '', from: '', to: '' }, t: { from: '', to: '' } });
  const st = {}; FLT.forEach(c => { st[c.key] = blank(); });
  let sort = DEF ? Object.assign({}, DEF) : { key: null, dir: null };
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
  function buildTests(skip) {     // skip: عدّ القايمة من غير فلترها هي (أعداد متقاطعة)
    return FLT.filter(c => c.key !== skip && count(c)).map(c => {
      const s = st[c.key];
      if (c.type === 'list') { const any = s.sel.has('__any'); return r => listOf(c, r).some(v => s.sel.has(v) || (any && v !== '')); }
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
  function params(skip) {
    const p = {};
    if (!server) return p;
    if (cfg.params) Object.assign(p, cfg.params() || {});
    FLT.filter(c => c.key !== skip && count(c)).forEach(c => {
      const s = st[c.key], sep = c.sep || ',', enc = v => v === '' && c.noneValue !== undefined ? c.noneValue : v;
      if (c.type === 'list') { if ([...s.sel].some(v => v.includes(sep))) warn(`قيمة فيها الفاصل في ${c.key} — هتتقسم`); p[c.param] = [...s.sel].map(enc).join(sep); }
      else if (c.type === 'number' && s.sel.size) p[c.pList] = [...s.sel].map(enc).join(sep);
      else if (c.type === 'text') {
        const parts = c.digits ? digitParts(s.q) : [s.q.replace(/,/g, ' ').trim()].filter(Boolean);
        p[c.param] = c.multiTok ? [...new Set([...s.tok, ...parts])].join(',') : latin(s.q).trim();
      } else {
        const put = (a, names) => { if (a.from !== '') p[names[0]] = a.from; if (a.to !== '') p[names[1]] = a.to; };
        if (c.type === 'number') put(s, c.param);
        else if (c.type === 'time') put(s.t, c.param);
        else { put(s.d, c.param); if (c.hasTime) put(s.t, c.timeParam); }
      }
    });
    return p;
  }
  const sortParams = () => server && sort.key ? { [PM.sortBy]: BY[sort.key].sort, [PM.sortDir]: sort.dir } : {};
  function sortVal(c, r) {
    if (c.sortValue) return c.sortValue(r);
    if (c.type === 'number') return num(c, r);
    if (c.type === 'date' || c.type === 'time' || c.type === 'datetime') return memo(c, r).t;
    if (c.type === 'list') return listOf(c, r).map(v => v === '' ? '' : lbl(c, v)).join('، ') || null;
    const v = val(c, r); return v == null || v === '' ? null : c.digits ? +digitParts(v).join('') || 0 : v;
  }
  function sorted(a, s = sort) {
    let top = [], bot = [], mid = a;
    if (cfg.pin) { mid = []; a.forEach(r => { const p = cfg.pin(r); (p === 'top' ? top : p === 'bottom' ? bot : mid).push(r); }); }
    let out;
    if (SRC_ORDER || !s.key) out = defCmp && !SRC_ORDER ? [...mid].sort(defCmp) : mid;
    else {
      const c = BY[s.key], d = s.dir === 'asc' ? 1 : -1, tie = cfg.tieSort;
      out = mid.map(r => [sortVal(c, r), r]).sort(([x, rx], [y, ry]) => {
        if (x == null || y == null) return x == null && y == null ? (tie ? tie(rx, ry) : 0) : x == null ? 1 : -1;      // الفاضي آخر الجدول في الاتجاهين
        return (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y), 'ar', { numeric: true }) : x - y) * d || (tie ? tie(rx, ry) : 0);
      }).map(p => p[1]);
    }
    return top.length || bot.length ? top.concat(out, bot) : out;
  }

  /* ═══ الهيكل ═══ */
  const root = document.createElement('div');
  root.className = 'et' + (cfg.bar === false ? ' et-nobar' : ''); root.dir = 'rtl'; root.dataset.ecoNotable = ''; root.dataset.etId = cfg.id;
  const barFlt = COLS.filter(c => c.flt && c.fIn === 'bar').map(c => `<button class="et-bar-flt" type="button" data-flt="${esc(c.key)}" aria-label="فلتر ${esc(c.fl)}">${FUNNEL}<span>${esc(c.fl)}</span><b class="et-th-cnt"></b></button>`).join('');
  const gs = cfg.search ? `<label class="et-bar-search"><span>${esc(cfg.search.label || 'بحث')}</span><span class="et-search-wrap"><input class="et-inp" data-gsearch aria-label="${esc(cfg.search.label || 'بحث')}" autocomplete="off"${cfg.search.digits ? ' inputmode="numeric"' : ''}><span class="et-search-icon">🔍</span></span></label>` : '';
  root.innerHTML = '<div class="et-unified-section"><div class="et-tbl-bar"><div class="et-tbl-bar-right"><button type="button" class="et-tbl-toggle et-open" aria-label="طي أو فتح الجدول" aria-expanded="true">▲</button>' +
    `${cfg.title ? `<span class="et-title">${esc(cfg.title)}</span>` : ''}<div class="et-results-wrap"><span class="et-results-label">النتائج:</span><span class="et-results-count">—</span></div><span class="et-sel-n"></span><span class="et-upd"></span></div>` +
    `<div class="et-tbl-bar-left">${gs}${barFlt}${cfg.actionsHtml || ''}${FLT.length ? '<button class="et-clear-btn et-inactive" type="button" data-clearall>✕ مسح كل الفلاتر</button>' : ''}</div></div>` +
    '<div class="et-banner"></div><div class="et-errbar"></div><div class="et-chips-zone et-pad"></div><div class="et-tbl-body-wrap"><div><div class="et-tbl-scroll"><table class="et-data-table et-auto" data-eco-notable><colgroup></colgroup><thead></thead><tbody></tbody><tfoot></tfoot></table></div>' +
    '<div class="et-pager" hidden><div class="et-pg-nav"><button type="button" data-pg="-1">→ السابق</button><span></span><button type="button" data-pg="1">التالي ←</button></div><button type="button" class="et-more" data-more hidden></button>' +
    (PSE ? `<label class="et-psize"><span>عدد الصفوف في الصفحة</span><span class="et-stepper"><button type="button" data-psstep="-1" aria-label="صفوف أقل"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg></button><input type="number" class="et-inp" data-psize min="${PSE.min}" max="${PSE.max}" step="1" inputmode="numeric" list="et-ps-${esc(cfg.id)}" aria-label="عدد الصفوف في الصفحة"><button type="button" data-psstep="1" aria-label="صفوف أكتر"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10"/></svg></button></span><datalist id="et-ps-${esc(cfg.id)}">${PSE.presets.map(n => `<option value="${n}">`).join('')}</datalist><button type="button" class="et-ps-reset" data-psreset hidden>↺ ${PS0}</button></label>` : '') +
    '</div></div></div></div><style class="et-freeze"></style>';
  mount.replaceChildren(root);
  const $ = s => root.querySelector(s);
  const qAll = s => [...root.querySelectorAll(s)];
  const tbl = $('table'), tb = $('tbody'), tf = $('tfoot'), scr = $('.et-tbl-scroll'), wrap = $('.et-tbl-body-wrap'), togB = $('.et-tbl-toggle');
  if (cfg.maxHeight) scr.style.maxHeight = cfg.maxHeight;

  function thInner(c) {
    const own = c.sel ? '<input type="checkbox" class="et-chk" data-selall aria-label="تحديد كل الظاهر">' :
      c.exp ? '<button type="button" class="et-exp-all" data-expall aria-label="فتح أو قفل كل التفاصيل">⇕</button>' :
      c.sortable ? `<span class="et-th-label" data-sort="${esc(c.key)}" tabindex="0" role="button">${c.labelHtml || esc(c.label)}<span class="et-sort-icon"></span></span>` : `<span>${c.labelHtml || esc(c.label)}</span>`;
    return own + COLS.filter(f => f.flt && f.fIn === c.key).map(f => `<button class="et-th-flt" type="button" data-flt="${esc(f.key)}" aria-label="فلتر ${esc(f.fl)}" title="${esc(f.fl)}">${FUNNEL}<b class="et-th-cnt"></b></button>`).join('');
  }
  function buildHead() {
    const V = VIS(), th = (c, x = '') => `<th data-col="${esc(c.key)}"${x}><div class="et-th-in">${thInner(c)}</div><span class="et-col-rz${c.resize === false ? ' et-rz-off' : ''}" data-rz="${esc(c.key)}"></span></th>`;
    $('colgroup').innerHTML = V.map(c => `<col data-c="${esc(c.key)}">`).join('');
    if (!V.some(c => c.head)) { $('thead').innerHTML = `<tr class="et-hr">${V.map(c => th(c)).join('')}</tr>`; return; }
    let r1 = '', r2 = '', i = 0;             // رأس مجمّع: صف فوق بعنوان المجموعة
    while (i < V.length) {
      const h = V[i].head; if (!h) { r1 += th(V[i], ' rowspan="2"'); i++; continue; }
      let j = i; while (j < V.length && V[j].head === h) j++;
      r1 += `<th class="et-th-grp" colspan="${j - i}"><div class="et-th-in"><span>${esc(h)}</span></div></th>`;
      for (let k = i; k < j; k++) r2 += th(V[k]);
      i = j;
    }
    $('thead').innerHTML = `<tr class="et-hr et-hr1">${r1}</tr><tr class="et-hr et-hr2">${r2}</tr>`;
  }
  buildHead();

  /* ═══ رسم الصفوف — الصف اللي ما اتغيّرش بيفضل نفس العنصر (فوكس · قيم مكتوبة · سكرول) ═══ */
  let live = new Map(), trRow = new WeakMap(), dupWarned = false;
  const selKeys = new Set(), selRows = new Map(), defSeen = new Set(), open = new Set(), gState = new Map();
  const KEEP = server && SEL && SEL.keep, ALLSC = !server && SEL && SEL.scope === 'all';
  const keyOf = r => String(cfg.rowKey ? cfg.rowKey(r) : '');
  const isSel = r => selKeys.has(keyOf(r));
  const selOk = r => !(SEL && SEL.disabled && SEL.disabled(r));
  const elig = r => selOk(r) && (!SEL.allRule || SEL.allRule(r));
  const detailOf = r => cfg.detail ? cfg.detail(r) : '';
  function editHtml(c, r) {
    const e = c.edit, v = e.get ? e.get(r) : val(c, r), dis = locked || (e.disabled && e.disabled(r)) ? ' disabled' : '', a = `data-edit="${esc(c.key)}" aria-label="${esc(c.label)}"${dis}`;
    if (e.type === 'select') { const o = typeof e.options === 'function' ? e.options(r) : e.options || []; return `<select class="et-edit-sel" ${a}>${o.map(x => `<option value="${esc(x.value)}"${String(x.value) === String(v ?? '') ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select>`; }
    if (e.type === 'number') {
      const i = `<input type="number" class="et-edit-num" ${a} value="${esc(v ?? '')}"${e.min != null ? ` min="${e.min}"` : ''}${e.max != null ? ` max="${e.max}"` : ''} step="${e.step || 1}" inputmode="numeric">`;
      return e.stepper === false ? i : `<span class="et-stepper"><button type="button" data-step="-1" aria-label="أقل"${dis}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg></button>${i}<button type="button" data-step="1" aria-label="أكتر"${dis}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10"/></svg></button></span>`;
    }
    return `<input type="text" class="et-edit-txt" ${a} value="${esc(v ?? '')}">`;
  }
  function cell(c, r, k) {
    if (c.sel) { const w = SEL.why && !selOk(r) ? SEL.why(r) : ''; return `<input type="checkbox" class="et-chk" data-selrow aria-label="تحديد الصف"${w ? ` title="${esc(w)}"` : ''}>`; }
    if (c.exp) return detailOf(r) ? `<button type="button" class="et-exp" data-exp aria-expanded="${open.has(k)}" aria-label="التفاصيل">◀</button>` : '';
    if (c.edit) return editHtml(c, r);
    if (c.html) return c.html(r);
    const v = val(c, r);
    if (c.type === 'list') return listOf(c, r).map(x => x === '' ? (c.none ? esc(c.none) : EMPTY) : esc(lbl(c, x))).join('، ');
    if (v == null || v === '') return EMPTY;
    if (c.type === 'number' || c.fmt) {
      if (isNaN(v) && typeof c.fmt !== 'function') return esc(v);
      const t = esc(fmtCol(c, v)), tn = toneOf(c, v); return tn ? `<span class="${tn}">${t}</span>` : t;
    }
    if (c.hasDate || c.type === 'time') {
      const m = memo(c, r); if (m.t === null) return EMPTY;
      return [c.hasDate ? `📅 ${fmtD(m.day)}` : '', c.type !== 'date' ? `🕐 ${fmtT(m.hm)}` : ''].filter(Boolean).join(' ');
    }
    return esc(v);
  }
  const clickable = !!(cfg.onRowClick || TOG === 'row');
  function rowHtml(r, k) {
    const V = VIS(), rc = cfg.rowClass ? cfg.rowClass(r) : '', t = cfg.rowTitle ? cfg.rowTitle(r) : '', d = TOG && !open.has(k) ? '' : detailOf(r), n = cfg.note ? cfg.note(r) : '';
    return `<tr class="et-r${clickable ? ' et-click' : ''}${rc ? ' ' + esc(rc) : ''}"${t ? ` title="${esc(t)}"` : ''}${clickable ? ' tabindex="0"' : ''}>` +
      V.map(c => { const x = typeof c.cls === 'function' ? c.cls(r) : c.cls; return `<td class="${c.type === 'number' ? 'et-col-num ' : ''}${esc(x || '')}">${cell(c, r, k)}</td>`; }).join('') + '</tr>' +
      (d ? `<tr class="et-detail"><td colspan="${V.length}">${d}</td></tr>` : '') + (n ? `<tr class="et-note"><td colspan="${V.length}">${n}</td></tr>` : '');
  }
  /* الإجماليات: total:'sum'|'count'|'avg'|'min'|'max'|fn(rows) على العمود — نفس الدالة للمجموعة والصف الأخير */
  function aggOf(list, over) {
    const o = {};
    VIS().forEach(c => {
      if (!c.total) return;
      let v;
      if (over && hasOwn(over, c.key)) v = over[c.key];
      else if (typeof c.total === 'function') v = c.total(list, api);
      else if (c.total === 'count') v = list.length;
      else { const a = list.map(r => num(c, r)).filter(x => x !== null); v = !a.length ? null : c.total === 'avg' ? a.reduce((s, x) => s + x, 0) / a.length : c.total === 'min' ? Math.min(...a) : c.total === 'max' ? Math.max(...a) : a.reduce((s, x) => s + x, 0); }
      if (typeof v === 'string') { o[c.key] = v; return; }      // دالة رجّعت HTML جاهز
      const tn = v == null ? '' : toneOf(c, v), t = v == null ? EMPTY : esc(c.total === 'count' && !c.fmt ? int(v) : fmtCol(c, v));
      o[c.key] = tn ? `<span class="${tn}">${t}</span>` : t;
    });
    return o;
  }
  const isClosed = k => gState.has(k) ? gState.get(k) : typeof GRP.collapsed === 'function' ? !!GRP.collapsed(k) : !!GRP.collapsed;
  function groupsOf(list) {
    const m = new Map();
    list.forEach(r => { const k = String(GRP.by(r) ?? ''); let g = m.get(k); if (!g) m.set(k, g = { key: k, rows: [] }); g.rows.push(r); });
    const a = [...m.values()];
    if (Array.isArray(GRP.order)) { const ix = new Map(GRP.order.map((k, i) => [String(k), i])), at = g => ix.has(g.key) ? ix.get(g.key) : 1e9; a.sort((x, y) => at(x) - at(y)); }
    else if (typeof GRP.order === 'function') a.sort((x, y) => GRP.order(x.key, y.key, x.rows, y.rows));
    return a;
  }
  function grpHtml(g, cont) {
    const V = VIS(), closed = g.closed, first = V.findIndex(c => c.total), span = first < 0 ? V.length : Math.max(1, first);
    const agg = first < 0 ? {} : aggOf(g.rows, GRP.totals ? GRP.totals(g.key, g.rows) : null), rc = GRP.rowClass ? GRP.rowClass(g.key, g.rows) : '';
    const tg = GRP.collapsible !== false ? `<button type="button" class="et-grp-tg" data-grptg="${esc(g.key)}" aria-expanded="${!closed}" aria-label="فتح أو قفل المجموعة">${closed ? '◀' : '▼'}</button>` : '';
    const ck = GRP.select && SEL ? `<input type="checkbox" class="et-chk" data-selgrp="${esc(g.key)}" aria-label="تحديد المجموعة">` : '';
    return `<tr class="et-grp${closed ? ' et-grp-closed' : ''}${rc ? ' ' + esc(rc) : ''}" data-g="${esc(g.key)}"><td colspan="${span}"><div class="et-grp-in">${tg}${ck}<span class="et-grp-lbl">${GRP.label ? GRP.label(g.key, g.rows, api) : esc(g.key || 'غير محدد')}</span>` +
      `${GRP.count !== false ? `<span class="et-grp-n">${int(g.rows.length)}</span>` : ''}${cont ? '<span class="et-grp-cont">تكملة من الصفحة اللي فاتت</span>' : ''}</div></td>` +
      V.slice(span).map(c => `<td class="${c.total ? 'et-col-num' : ''}">${c.total ? agg[c.key] : ''}</td>`).join('') + '</tr>';
  }
  /* حالات الجسم: تحميل (دايرة + شرايط) · فشل · رفض — نص رسمي، مش عامي */
  const SKEL = '<div class="et-skel" aria-hidden="true"><i></i><i></i><i></i></div>';
  const stLoad = (t, sub) => `<div class="et-st" role="status"><span class="et-spin" aria-hidden="true"></span><div><b>${esc(t || 'جاري تحميل البيانات…')}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>${SKEL}`;
  const stMsg = (ico, t, sub, retry) => `<div class="et-st"><span class="et-st-ico" aria-hidden="true">${ico}</span><div><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${retry ? `<button type="button" class="et-retry" ${retry}>إعادة المحاولة</button>` : ''}</div>`;
  function stateRow(html, kind) {
    live = new Map();
    tb.innerHTML = `<tr class="et-state${kind === true || kind === 'error' ? ' et-err' : kind === 'warn' ? ' et-warn' : ''}"><td colspan="${VIS().length}">${html}</td></tr>`;
  }
  const emptyTxt = () => typeof cfg.emptyText === 'function' ? cfg.emptyText(api) : cfg.emptyText || 'لا توجد بيانات';
  /* الترتيب النهائي على الشاشة: مجموعات + صفحات client. seq = الصفوف المفتوحة بالترتيب (مصدر الصفحات و reveal) */
  function layout() {
    let gl = null; seq = view;
    if (GRP) { gl = groupsOf(view); seq = []; gl.forEach(g => { g.closed = isClosed(g.key); if (!g.closed) for (const r of g.rows) seq.push(r); }); }
    let lo = 0, hi = seq.length;
    if (CP) {
      if (CP.mode === 'more') hi = Math.min(seq.length, CP.size * more);
      else { const pages = Math.max(1, Math.ceil(seq.length / CP.size)); if (page > pages) page = pages; lo = (page - 1) * CP.size; hi = Math.min(seq.length, lo + CP.size); }
    }
    const out = [], rk = (r, i) => cfg.rowKey ? keyOf(r) : `#${i}`;
    if (!gl) { for (let i = lo; i < hi; i++) out.push({ r: seq[i], k: rk(seq[i], i) }); return out; }
    let pos = 0;
    gl.forEach(g => {
      const s = pos;
      if (g.closed) { if (s >= lo && (s < hi || hi === seq.length)) out.push({ g, k: `\u0001g${g.key}` }); return; }
      pos += g.rows.length;
      const a = Math.max(s, lo), b = Math.min(pos, hi);
      if (a < b) { out.push({ g, k: `\u0001g${g.key}${s < lo ? '+' : ''}`, cont: s < lo }); for (let i = a; i < b; i++) out.push({ r: seq[i], k: rk(seq[i], i) }); }
    });
    return out;
  }
  function draw(items) {
    if (!items.length) { stateRow(esc(anyActive() ? 'مفيش نتايج مطابقة للفلاتر' : emptyTxt())); return; }
    if (tb.querySelector('.et-state')) { tb.replaceChildren(); live = new Map(); }
    const next = new Map(), nodes = [], tpl = document.createElement('template');
    items.forEach((it, i) => {
      let k = it.k;
      if (next.has(k)) { if (!dupWarned) { dupWarned = true; warn(`rowKey مكرر: ${k}`); } k += `\u0000${i}`; }
      const html = it.g ? grpHtml(it.g, it.cont) : rowHtml(it.r, k), old = live.get(k); let e = old;
      if (!old || old.html !== html) { tpl.innerHTML = html; e = { html, nodes: [...tpl.content.children] }; }
      e.nodes.forEach(n => { if (it.r) trRow.set(n, it.r); nodes.push(n); });
      next.set(k, e);
    });
    live.forEach((e, k) => { if (next.get(k) !== e) e.nodes.forEach(n => n.remove()); });
    let cur = tb.firstChild;
    nodes.forEach(n => { if (n === cur) cur = cur.nextSibling; else tb.insertBefore(n, cur); });
    while (cur) { const n = cur.nextSibling; cur.remove(); cur = n; }
    live = next;
  }
  function paintFoot() {
    const V = VIS();
    if (!cfg.footer || !V.some(c => c.total)) { tf.innerHTML = ''; return; }
    const a = aggOf(server ? rows : view, server ? srvTotals : null), at = V.findIndex(c => !c.total && !c.sel && !c.exp);
    tf.innerHTML = `<tr class="et-foot">${V.map((c, i) => `<td class="${c.total ? 'et-col-num' : ''}">${c.total ? a[c.key] : i === at ? esc(cfg.footer === true ? 'الإجمالي' : cfg.footer) : ''}</td>`).join('')}</tr>`;
  }

  /* ═══ التحديد — الافتراضي: الصف المخفي بفلتر مش في selected(). scope:'all' و keep (server) لازم يعرضوا عدد المخفي ═══ */
  function selected() {
    if (!SEL) return [];
    if (KEEP) return [...selRows.values()].filter(selOk);
    return (ALLSC ? rows : view).filter(r => selKeys.has(keyOf(r)) && selOk(r));
  }
  function setSel(r, on) { const k = keyOf(r); if (on) { selKeys.add(k); if (KEEP) selRows.set(k, r); } else { selKeys.delete(k); selRows.delete(k); } }
  const selFilterOn = () => BY.__selst && count(BY.__selst) > 0;
  const grpRows = k => view.filter(r => String(GRP.by(r) ?? '') === k);
  function syncSel() {
    if (!SEL) return;
    [...tb.children].forEach(tr => {
      const r = trRow.get(tr); if (!r || !tr.classList.contains('et-r')) return;
      const b = tr.querySelector('[data-selrow]'), ok = selOk(r), on = ok && selKeys.has(keyOf(r));
      if (b) { b.disabled = locked || !ok; b.checked = on; }
      tr.classList.toggle('et-selected', on);
    });
    const pool = view.filter(elig), n = pool.filter(isSel).length, h = $('[data-selall]');
    if (h) { h.checked = pool.length > 0 && n === pool.length; h.indeterminate = n > 0 && n < pool.length; h.disabled = locked || !pool.length; }
    qAll('[data-selgrp]').forEach(b => { const p = grpRows(b.dataset.selgrp).filter(elig), m = p.filter(isSel).length; b.checked = p.length > 0 && m === p.length; b.indeterminate = m > 0 && m < p.length; b.disabled = locked || !p.length; });
    const all = selected().length, shown = (KEEP ? rows : view).filter(r => isSel(r) && selOk(r)).length, hid = all - shown;
    $('.et-sel-n').textContent = all ? `محدد: ${int(all)}${hid > 0 ? KEEP ? ` (منهم ${int(hid)} في صفحات تانية)` : ` (منهم ${int(hid)} مخفي بفلتر)` : ''}` : '';
  }
  let selSig = '';
  const sigNow = () => selected().map(keyOf).join('\u0000');
  function selChanged() { syncSel(); selSig = sigNow(); if (SEL.onChange) SEL.onChange(selected()); }
  function afterSel() { if (selFilterOn()) { paint(); return; } selChanged(); }

  /* ═══ التحديث ═══ */
  function paint() {
    hideTip();
    if (stOv) {
      live = new Map(); tf.innerHTML = '';
      stateRow(stOv.kind === 'loading' ? stLoad(stOv.text, stOv.sub) : stOv.kind === 'error' ? stMsg('!', stOv.text || 'تعذّر تحميل البيانات', stOv.sub, stOv.retry ? 'data-stretry' : '') : stMsg('i', stOv.text || '', stOv.sub), stOv.kind === 'error');
      paintHead(); $('.et-results-count').textContent = '—'; $('.et-pager').hidden = true; return;
    }
    if (SEL && SEL.default) rows.forEach(r => { const k = keyOf(r); if (!defSeen.has(k)) { defSeen.add(k); if (selOk(r) && SEL.default(r)) setSel(r, true); } });
    if (server) view = rows;
    else { const t = buildTests(); view = sorted(base().filter(r => pass(r, t))); }
    draw(layout()); paintHead(); paintFoot();
    const n = server ? total : view.length;
    if (cfg.resultsText) $('.et-results-count').innerHTML = cfg.resultsText(view, n, api); else $('.et-results-count').textContent = n === null ? '—' : int(n);
    if (SEL) {
      if (!KEEP) { const has = new Set(rows.map(keyOf)); selKeys.forEach(k => { if (!has.has(k)) selKeys.delete(k); }); }
      else rows.forEach(r => { const k = keyOf(r); if (selRows.has(k)) selRows.set(k, r); });
      syncSel();
      const sig = sigNow(); if (sig !== selSig) { selSig = sig; if (SEL.onChange) SEL.onChange(selected()); }
    }
    markActive(); paintPager();
    initW(); applyW();
    if (cfg.onRender) cfg.onRender(view, api);
  }
  function markActive() { [...tb.children].forEach(tr => { if (tr.classList.contains('et-r')) tr.classList.toggle('et-active-row', active !== null && keyOf(trRow.get(tr)) === active); }); }
  function paintPager() {
    const p = $('.et-pager'), mb = p.querySelector('[data-more]'), nav = [p.querySelector('.et-pg-nav')];
    if (CP && CP.mode === 'more') {
      const left = seq.length - Math.min(seq.length, CP.size * more);
      p.hidden = left <= 0; mb.hidden = false; nav.forEach(e => { e.hidden = true; });
      mb.textContent = `عرض المزيد (${int(left)} متبقي)`; return;
    }
    mb.hidden = true; nav.forEach(e => { e.hidden = false; });
    const cnt = server ? total || 0 : seq.length, size = curSize(), pages = Math.max(1, Math.ceil(cnt / size));
    p.hidden = (!server && !CP) || (PSE ? cnt <= PSE.min && size === PS0 : pages <= 1);
    $('.et-pg-nav').hidden = pages <= 1;
    p.querySelector('.et-pg-nav span').textContent = `صفحة ${int(page)} من ${int(pages)}`;
    if (PSE) { const i = $('[data-psize]'); if (document.activeElement !== i) i.value = size; $('[data-psreset]').hidden = size === PS0; root.classList.toggle('et-ps-changed', size !== PS0); }
    p.querySelector('[data-pg="-1"]').disabled = page <= 1; p.querySelector('[data-pg="1"]').disabled = page >= pages;
  }
  let seq_ = 0, ctl = null, timer = 0;
  async function load() {
    if (dead || !server) return false;
    clearTimeout(timer);
    const my = ++seq_; if (ctl) ctl.abort(); ctl = new AbortController();
    root.classList.add('et-loading');
    if (!rows.length && !stOv) stateRow(stLoad());
    try {
      const res = await cfg.fetch({ params: params(), sort: sortParams(), limit: pageSize, offset: (page - 1) * pageSize, page, signal: ctl.signal });
      if (my !== seq_) return false;             // رد قديم وصل بعد طلب أحدث
      $('.et-errbar').innerHTML = ''; stOv = null;
      if (res && res.blocked) {                  // الـ Worker رفض مجموعة الفلاتر دي (مش فشل ومش «مفيش بيانات»)
        rows = []; view = []; total = null; loaded = true; srvFacets = res.facets || {}; tf.innerHTML = '';
        paintHead(); paintPager(); stateRow(stMsg('!', 'الفلتر ده مش متاح بالشكل ده', res.blocked), 'warn'); $('.et-results-count').textContent = '—'; if (SEL) syncSel(); return true;
      }
      if (!res || !Array.isArray(res.rows) || !Number.isFinite(+res.total)) throw new Error('رد غير متوقع من السيرفر');
      if (res.rows.length < pageSize && (page - 1) * pageSize + res.rows.length < +res.total && res.rows.length) {   // الـ Worker قصّ الصفحة (حد limit عنده أقل)
        const cap = res.rows.length, first = (page - 1) * pageSize; warn(`الـ Worker رجّع ${cap} صف بدل ${pageSize} — حد الصفحة عنده ${cap}`);
        pageSize = cap; if (PSE) PSE.max = Math.min(PSE.max, cap); page = Math.floor(first / cap) + 1; showBadge(`الـ Worker بيرجّع ${int(cap)} صف بالكتير في الصفحة`, 3500);
        if (first % cap) return load();
      }
      const pages = Math.max(1, Math.ceil(+res.total / pageSize));
      if (page > pages) { page = pages; return load(); }
      rows = res.rows; total = +res.total; loaded = true; cache = new WeakMap(); srvTotals = res.totals || null;
      if (res.facets) srvFacets = res.facets;
      scr.scrollTop = 0; paint();
      if (typeof cfg.facets === 'function') Promise.resolve(cfg.facets(params())).then(f => { if (my === seq_ && f) { srvFacets = f; if (pop) renderList(); } }).catch(e => warn(`facets: ${e && e.message}`));
      if (pop) renderList();
      return true;
    } catch (e) {
      if (my !== seq_) return false;
      const msg = esc(e && e.message || e);
      if (cfg.keepOnError && rows.length) { $('.et-errbar').innerHTML = `<b>تعذّر تحديث البيانات</b> — ${msg}. المعروض هو آخر نسخة اتحمّلت.<button type="button" class="et-retry" data-retry>إعادة المحاولة</button>`; if (cfg.onError) cfg.onError(e); return false; }
      rows = []; view = []; total = null; tf.innerHTML = ''; paintHead(); paintPager(); if (SEL) selChanged();
      $('.et-results-count').textContent = '—';
      stateRow(stMsg('!', 'تعذّر تحميل البيانات', e && e.message || String(e), 'data-retry'), true);   // 🔴 فشل القراءة مش «مفيش بيانات»
      if (cfg.onError) cfg.onError(e);
      return false;
    } finally { if (my === seq_) root.classList.remove('et-loading'); }
  }
  function changed(delay) {
    page = 1; more = 1;
    if (server) { paintHead(); clearTimeout(timer); timer = setTimeout(load, delay === undefined ? 250 : delay); }
    else paint();
    if (cfg.onFilterChange) cfg.onFilterChange(api);
  }
  function toggleSort(k) {
    const c = BY[k], f = c.firstDir, o = f === 'asc' ? 'desc' : 'asc';
    if (sort.key !== k) sort = { key: k, dir: f };
    else if (sort.dir === f) sort = { key: k, dir: o };
    else sort = cfg.sortCycle === 2 ? { key: k, dir: f } : DEF ? Object.assign({}, DEF) : { key: null, dir: null };
    page = 1; more = 1;
    if (server) { paintHead(); load(); } else paint();
  }

  /* ═══ الشيبس وحالة الرؤوس ═══ */
  const tmTxt = a => `من 🕐 ${a.from ? fmtT(a.from) : 'بداية اليوم'} إلى 🕐 ${a.to ? fmtT(a.to) : 'نهاية اليوم'}`;
  const rngTxt = (c, a) => { const f = v => v === '' ? '—' : c.fmt ? fmtCol(c, v) : v; return `من ${f(a.from)} إلى ${f(a.to)}`; };
  const dRange = d => `من 📅 ${fmtD(d.from)} إلى 📅 ${fmtD(d.to)}`;
  const dTxt = d => d.preset ? PRESETS[d.preset] : d.month ? (d.month.length === 4 ? `عام ${d.month}` : `${MONTHS[+d.month.slice(5) - 1]} ${d.month.slice(0, 4)}`) : dRange(d);
  const byNum = (a, b) => (a === '') - (b === '') || a - b;
  function chipsOf(c) {
    const s = st[c.key], out = [];
    if (c.type === 'list') s.sel.forEach(v => out.push([lbl(c, v), 'v', v]));
    else if (c.type === 'number') { if (s.sel.size) [...s.sel].sort(byNum).forEach(v => out.push([v === '' ? c.none || 'غير محدد' : lbl(c, v), 'v', v])); else if (rangeOn(s)) out.push([rngTxt(c, s), 'r', '']); }
    else if (c.type === 'text') { s.tok.forEach(t => out.push([t, 'k', t])); if (qClean(c)) out.push([s.q.trim(), 'q', '']); }
    else { if (c.hasDate && rangeOn(s.d)) out.push([dTxt(s.d), 'd', '']); if (c.hasTime && rangeOn(s.t)) out.push([tmTxt(s.t), 't', '']); }
    return out;
  }
  function paintHead() {
    const sc = scope && scopeLbl ? `<div class="et-ms-chips-row"><span class="et-chips-label">النطاق:</span><span class="et-ms-chip et-scope-chip">${esc(scopeLbl)}${scopeClr ? '<button type="button" data-scopeclr aria-label="إلغاء النطاق">✕</button>' : ''}</span></div>` : '';
    $('.et-chips-zone').innerHTML = sc + FLT.filter(c => c.chips !== false).map(c => { const a = chipsOf(c); return a.length ? `<div class="et-ms-chips-row"><span class="et-chips-label">${esc(c.fl)}:</span>${a.map(([t, k, v]) => `<span class="et-ms-chip">${esc(t)}<button type="button" data-rm="${k}" data-k="${esc(c.key)}" data-v="${esc(v)}" aria-label="إزالة ${esc(t)}">✕</button></span>`).join('')}</div>` : ''; }).join('');
    const ca = $('[data-clearall]'); if (ca) ca.classList.toggle('et-inactive', !anyActive());
    const gi = $('[data-gsearch]'); if (gi) { if (document.activeElement !== gi) gi.value = st.__q.q; gi.classList.toggle('et-has-value', !!st.__q.q.trim()); }
    qAll('[data-flt]').forEach(b => { const n = count(BY[b.dataset.flt]); b.classList.toggle('et-on', n > 0); const x = b.querySelector('.et-th-cnt'); if (x) x.textContent = n > 1 ? n : n ? '●' : ''; });
    qAll('th[data-col]').forEach(th => {
      const c = BY[th.dataset.col], act = sort.key === c.key;
      th.classList.toggle('et-flt-on', !!th.querySelector('[data-flt].et-on'));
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
  let pop = null, pk = null, anchor = null, pq = '', py = 0, si = -1, tp = null, tw = null, ta = null, tmMin = null, showHid = false, sgKey = '', sgRes = null;
  const pc = () => BY[pk];
  function closePop() { closeTp(); if (pop) pop.remove(); pop = pk = anchor = null; pq = ''; si = -1; showHid = false; }
  function openPop(k, a) {
    hideTip(); if (pk === k) { closePop(); return; }
    instances.forEach(i => i.closePopups());
    pk = k; anchor = a; pop = document.createElement('div'); pop.className = 'et-pop'; pop.style.zIndex = cfg.zIndex || 200;
    document.body.appendChild(pop);
    const m = st[k].d.month; py = m ? +m.slice(0, 4) : +today().slice(0, 4);
    const c = BY[k];
    if (server && c.type === 'number' && c.pList && c.values) { c._vals = null; Promise.resolve(c.values(params(k))).then(v => { c._vals = v || []; if (pk === k) { renderList(); place(); } }).catch(e => { c._vals = []; warn(`values: ${e && e.message}`); if (pk === k) renderList(); }); }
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
  /* عناصر القايمة: {v,l,n,hid,badge,q}. n = العدد (من غير فلتر العمود نفسه)، undefined = مش معروف */
  function itemsOf(c) {
    const s = st[c.key], it = i => ({ v: String(i.value), l: String(i.label ?? lbl(c, String(i.value))), hid: !!i.hidden, badge: i.badge, q: i.search });
    let a;
    if (server) {
      const f = srvFacets[c.key];
      if (c.type === 'number') a = (c._vals || []).map(i => Object.assign(it(i), { n: i.count }));
      else { a = (c.items || []).map(i => Object.assign(it(i), { n: f ? f[i.value] ?? 0 : undefined })); if (f && c.facetItems) { const h = new Set(a.map(x => x.v)); Object.keys(f).forEach(v => { if (!h.has(v)) a.push({ v, l: String(lbl(c, v)), n: f[v] }); }); } }
      if (c.any) a.unshift({ v: '__any', l: c.any, n: f && f.__any !== undefined ? f.__any : undefined });
    } else {
      const t = cfg.facets === 'all' ? [] : buildTests(c.key), m = new Map(); let anyN = 0;
      base().forEach(r => {
        const ok = !t.length || pass(r, t), vs = new Set(c.type === 'number' ? [String(num(c, r) ?? '')] : listOf(c, r));
        vs.forEach(v => m.set(v, (m.get(v) || 0) + (ok ? 1 : 0)));
        if (ok && c.any && [...vs].some(v => v !== '')) anyN++;
      });
      if (c.items) { a = c.items.map(i => Object.assign(it(i), { n: m.get(String(i.value)) || 0 })); const h = new Set(a.map(x => x.v)); m.forEach((n, v) => { if (!h.has(v)) a.push({ v, l: String(lbl(c, v)), n }); }); }
      else { a = [...m].map(([v, n]) => ({ v, l: String(lbl(c, v)), n })); a.sort(c.type === 'number' ? (x, y) => byNum(x.v, y.v) : (x, y) => x.l.localeCompare(y.l, 'ar', { numeric: true })); }
      if (c.itemOrder === 'count') a.sort((x, y) => y.n - x.n || x.l.localeCompare(y.l, 'ar', { numeric: true }));
      if (c.any) a.unshift({ v: '__any', l: c.any, n: anyN });
    }
    const h = new Set(a.map(x => x.v)); s.sel.forEach(v => { if (!h.has(v)) a.push({ v, l: String(lbl(c, v)), n: server && !srvFacets[c.key] ? undefined : 0 }); });   // المختار يفضل ظاهر حتى لو مالوش صفوف
    return a;
  }
  const visItems = (c, all) => { const q = norm(pq), sel = st[c.key].sel; return (all || itemsOf(c)).filter(i => (!q || norm(i.q || i.l).includes(q)) && (!i.hid || showHid || sel.has(i.v))); };
  function listHtml(c) {
    if (server && c.type === 'number' && c._vals === null) return '<div class="et-empty" style="padding:14px">⏳ بيجيب القيم…</div>';
    const all = itemsOf(c), vis = visItems(c, all), hidN = all.filter(i => i.hid && !vis.includes(i)).length;
    return (vis.map(i => `<div class="et-ms-item ${st[c.key].sel.has(i.v) ? 'et-on' : ''}${i.hid ? ' et-ms-hid' : ''}" data-ms="${esc(i.v)}" role="checkbox" tabindex="0" aria-checked="${st[c.key].sel.has(i.v)}"><span class="et-cb"></span><span>${esc(i.l)}</span>${i.badge ? `<span class="et-ms-badge">${i.badge}</span>` : ''}${i.n != null ? `<span class="et-ms-cnt${i.n ? '' : ' et-zero'}">${int(i.n)}</span>` : ''}</div>`).join('') || '<div class="et-empty" style="padding:14px">لا نتائج</div>') +
      (hidN ? `<button type="button" class="et-lnk et-show-hid" data-showhid>${esc(c.hiddenLabel || 'إظهار المخفي')} (${int(hidN)})</button>` : '');
  }
  const srch = c => itemsOf(c).length >= SEARCH_MIN ? `<input class="et-inp" data-msq placeholder="بحث..." aria-label="بحث في ${esc(c.label)}" ${c.type === 'list' ? 'data-autofocus' : ''}>` : '';
  const dim = (c, w) => { const s = st[c.key]; return w === 'range' ? s.sel.size > 0 : rangeOn(s); };
  /* اقتراحات server: suggest(q) ممكن يرجّع مصفوفة أو Promise لـ [{value,count}] أو {items,more} */
  function srvSuggest(c, q) {
    const key = `${c.key}\u0000${q}`; if (sgKey === key) return sgRes;
    sgKey = key; sgRes = null;
    const out = x => { const a = Array.isArray(x) ? x : x && x.items || []; return { items: a.map(i => typeof i === 'object' ? { v: String(i.value), n: i.count } : { v: String(i), n: undefined }), more: x && !Array.isArray(x) && +x.more || 0 }; };
    let r; try { r = c.suggest(q); } catch (e) { warn(`suggest: ${e && e.message}`); return sgRes = { items: [], more: 0 }; }
    if (r && typeof r.then === 'function') { r.then(x => { if (sgKey === key) { sgRes = out(x); updSugg(); } }, e => { warn(`suggest: ${e && e.message}`); if (sgKey === key) { sgRes = { items: [], more: 0 }; updSugg(); } }); return null; }
    return sgRes = out(r);
  }
  const updSugg = () => { const b = pop && pop.querySelector('.et-sugg'); if (b) { b.innerHTML = suggHtml(pc()); place(); } };
  function suggest(c) {
    const s = st[c.key];
    if (c.digits) {
      const ps = digitParts(s.q), p = ps[ps.length - 1]; if (!p) return [[], 0];
      const done = new Set(s.tok);
      if (server) { const x = srvSuggest(c, p); if (!x) return [null, 0]; const a = x.items.filter(i => latin(i.v).includes(p) && !done.has(digitParts(i.v).join(''))); return [a.slice(0, 10).map(i => ({ v: digitParts(i.v).join(''), l: i.v, n: i.n })), Math.max(0, a.length - 10) + x.more]; }
      const m = new Set(rows.map(r => memo(c, r).n));
      const a = [...m].filter(v => v.includes(p) && !done.has(digitParts(v).join(''))).sort((x, y) => y.localeCompare(x, 'en', { numeric: true }));
      return [a.slice(0, 10).map(v => ({ v: digitParts(v).join(''), l: v })), Math.max(0, a.length - 10)];
    }
    const q = norm(s.q); if (!q) return [[], 0];
    const ws = q.split(' '), done = new Set(s.tok.map(norm));
    if (server) { const x = srvSuggest(c, s.q.trim()); if (!x) return [null, 0]; const a = x.items.filter(i => ws.every(w => norm(i.v).includes(w)) && !done.has(norm(i.v))); return [a.slice(0, 10).map(i => ({ v: i.v, l: i.v, n: i.n })), Math.max(0, a.length - 10) + x.more]; }
    const m = new Map();
    rows.map(r => val(c, r)).forEach(v => { if (v != null && v !== '' && ws.every(w => norm(v).includes(w)) && !done.has(norm(v))) m.set(String(v), (m.get(String(v)) || 0) + 1); });
    const a = [...m].sort((x, y) => x[0].localeCompare(y[0], 'ar'));
    return [a.slice(0, 10).map(([v, n]) => ({ v, l: v, n })), Math.max(0, a.length - 10)];
  }
  function suggHtml(c) {
    if (!qClean(c) || (server && !c.suggest)) return '';
    const [a, more] = suggest(c);
    if (a === null) return '<div class="et-sg-empty">⏳ بيدوّر…</div>';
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
      h += '<div class="et-pop-body">' + (!server || c.pRange ? `<div class="et-sec ${dim(c, 'range') ? 'et-dim' : ''}" data-sec="range"><div class="et-sec-t">نطاق (من — إلى)</div><div class="et-rng">${f('from', 'من')}${f('to', 'إلى')}</div></div>` : '') +
        (!server || c.pList ? `<div class="et-sec ${dim(c, 'list') ? 'et-dim' : ''}" data-sec="list"><div class="et-sec-h"><span class="et-sec-t">${!server || c.pRange ? 'أو اختار قيم' : 'اختار قيم'}</span>${ALL}</div>${srch(c)}<div class="et-ms-list">${listHtml(c)}</div></div>` : '') + '</div>';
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
    if (q('[data-showhid]')) { showHid = true; renderList(); place(); return; }
    if ((e = q('[data-tokrm]'))) { s.tok = s.tok.filter(x => x !== e.dataset.tokrm); buildPop(); focusPop(); changed(); return; }
    if ((e = q('[data-yr]'))) { py += +e.dataset.yr; buildPop(); return; }
    if ((e = q('[data-mon]'))) { setMonth(pk, e.dataset.mon); buildPop(); changed(0); return; }
    if ((e = q('[data-preset]'))) { const p = e.dataset.preset, r = presetRange(p); s.d = { preset: p, month: '', from: r[0], to: r[1] }; buildPop(); changed(0); return; }
    if (!(e = q('[data-act]'))) return;
    if (e.dataset.act === 'clear') { st[pk] = blank(); pq = ''; buildPop(); changed(0); }
    else { visItems(c).filter(i => i.v !== '__any').forEach(i => s.sel.add(i.v)); s.from = s.to = ''; renderList(); syncNum(); markDim(); changed(); }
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

  /* عدد الصفوف: أول صف ظاهر يفضل ظاهر بعد التغيير */
  let psT = 0;
  function setPageSize(n) {
    if (!PSE) return false;
    n = Math.round(+n); if (!Number.isFinite(n) || n < 1) n = PS0;
    n = Math.min(PSE.max, Math.max(PSE.min, n));
    const first = (page - 1) * curSize();
    if (server) pageSize = n; else CP.size = n;
    page = Math.floor(first / n) + 1;
    if (cfg.onPageSize) cfg.onPageSize(n, api);
    if (server) load(); else { paint(); scr.scrollTop = 0; }
    return n;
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
    if ((x = t.closest('[data-pg]'))) { page += +x.dataset.pg; if (server) load(); else { paint(); scr.scrollTop = 0; } return; }
    if (t.closest('[data-more]')) { more++; paint(); return; }
    if (t.closest('[data-psreset]')) { clearTimeout(psT); setPageSize(PS0); return; }
    if ((x = t.closest('[data-psstep]'))) {        // − / +: الرقم بيتغيّر فورًا، والجدول بعد ما الضغط يقف (مايبعتش طلب لكل ضغطة)
      const i = $('[data-psize]'), cur = +i.value || curSize(), st = PSE.step, d = +x.dataset.psstep;
      const n = Math.min(PSE.max, Math.max(PSE.min, d > 0 ? Math.floor(cur / st) * st + st : Math.ceil(cur / st) * st - st));
      i.value = n; clearTimeout(psT); psT = setTimeout(() => setPageSize(n), server ? 450 : 200); return;
    }
    if (t.closest('[data-retry]')) { load(); return; }
    if (t.closest('[data-stretry]')) { const f = stOv && stOv.retry; if (f) f(api); return; }
    if (t.closest('[data-scopeclr]')) { scope = null; scopeLbl = ''; if (cfg.onScopeClear) cfg.onScopeClear(api); changed(0); return; }
    if ((x = t.closest('[data-grptg]'))) { toggleGroup(x.dataset.grptg); return; }
    if ((x = t.closest('[data-exp]'))) { toggleDetail(trRow.get(x.closest('tr'))); return; }
    if (t.closest('[data-expall]')) { api.expandAll(!view.some(r => open.has(keyOf(r)))); return; }
    if ((x = t.closest('[data-step]'))) { const i = x.parentElement.querySelector('[data-edit]'); if (i && !i.disabled && !locked) { i.value = (+i.value || 0) + +x.dataset.step * (+i.step || 1); commitEdit(i); } return; }
    if ((x = t.closest('[data-et-act]'))) { if (locked && !x.hasAttribute('data-et-free')) return; const tr = x.closest('tr'); if (cfg.onAction) cfg.onAction(x.dataset.etAct, tr && tb.contains(tr) ? trRow.get(tr) : null, x, e); return; }
    const tr = t.closest('tr.et-r');
    if (tr && tb.contains(tr) && !t.closest(INTERACTIVE)) { const r = trRow.get(tr); if (TOG === 'row') toggleDetail(r); if (cfg.onRowClick) cfg.onRowClick(r, e, api); return; }
    const gt = t.closest('tr.et-grp');
    if (gt && tb.contains(gt) && GRP.collapsible !== false && !t.closest(INTERACTIVE)) { toggleGroup(gt.dataset.g); return; }
    if (t.closest('.et-tbl-toggle') || (t.closest('.et-tbl-bar') && !t.closest('button,a,input,select,label'))) toggleBody();
  });
  function setCollapsed(c) { wrap.classList.toggle('et-collapsed', c); togB.classList.toggle('et-open', !c); togB.setAttribute('aria-expanded', String(!c)); }
  function toggleBody() { setCollapsed(!wrap.classList.contains('et-collapsed')); if (cfg.onCollapse) cfg.onCollapse(wrap.classList.contains('et-collapsed'), api); }
  function toggleGroup(k) { gState.set(k, !isClosed(k)); paint(); if (GRP.onToggle) GRP.onToggle(k, !isClosed(k), api); }
  function toggleDetail(r) { if (!r) return; const k = keyOf(r); open.has(k) ? open.delete(k) : open.add(k); paint(); }
  /* الخلية القابلة للتعديل: بتكتب في الصف ومابتعيدش رسم الصف (الفوكس والمكتوب بيفضلوا) */
  function commitEdit(inp) {
    const tr = inp.closest('tr'), r = trRow.get(tr), c = BY[inp.dataset.edit], e = c && c.edit; if (!r || !e || locked) return;
    let v = inp.value;
    if (e.type === 'number') { v = v === '' ? e.min ?? 0 : +v; if (isNaN(v)) v = e.min ?? 0; if (e.min != null) v = Math.max(e.min, v); if (e.max != null) v = Math.min(e.max, v); inp.value = v; }
    if (e.set) e.set(r, v); else r[c.key] = v;
    cache.delete(r);
    const k = keyOf(r), ent = cfg.rowKey && live.get(k); if (ent) ent.html = rowHtml(r, k);
    if (cfg.onEdit) cfg.onEdit(r, c.key, v, api);
    paint();
  }
  on(document, 'change', e => {
    const t = e.target; if (!(t instanceof Element) || !root.contains(t)) return;
    if (t.matches('[data-edit]')) { commitEdit(t); return; }
    if (t.matches('[data-psize]')) { if (+t.value !== curSize()) setPageSize(t.value); else t.value = curSize(); return; }
    if (!SEL || locked) return;
    if (t.matches('[data-selrow]')) setSel(trRow.get(t.closest('tr')), t.checked);
    else if (t.matches('[data-selall]')) view.filter(elig).forEach(r => setSel(r, t.checked));
    else if (t.matches('[data-selgrp]')) grpRows(t.dataset.selgrp).filter(elig).forEach(r => setSel(r, t.checked));
    else return;
    afterSel();
  });
  on(document, 'input', e => {
    const t = e.target;
    if (t instanceof Element && t.matches('[data-gsearch]') && root.contains(t)) { st.__q.q = t.value; t.classList.toggle('et-has-value', !!t.value.trim()); changed(server ? 400 : 0); return; }
    if (!pop || !pop.contains(t)) return;
    const s = st[pk], D = t.dataset;
    if (D.q !== undefined) { s.q = t.value; t.classList.toggle('et-has-value', !!t.value.trim()); si = -1; pop.querySelector('.et-sugg').innerHTML = suggHtml(pc()); place(); changed(server ? 400 : 0); }
    else if (D.d) { s.d[D.d] = t.value; s.d.preset = s.d.month = ''; pop.querySelectorAll('.et-pills .et-on,.et-yr-lbl').forEach(b => b.classList.remove('et-on')); changed(); }
    else if (D.r) { s[D.r] = t.value; if (s.sel.size) { s.sel.clear(); renderList(); } markDim(); changed(server ? 400 : 0); }
    else if (D.sl !== undefined) slide(t);
    else if (D.msq !== undefined) { pq = t.value; renderList(); }
  });
  on(document, 'keydown', e => {
    if (e.target instanceof Element && e.target.matches('[data-sort]') && root.contains(e.target) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleSort(e.target.dataset.sort); return; }
    if (e.target instanceof Element && e.target.matches('tr.et-click') && root.contains(e.target) && e.key === 'Enter' && !pop) { e.preventDefault(); e.target.click(); return; }
    if (e.target instanceof Element && e.target.matches('[data-edit]') && root.contains(e.target) && e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); commitEdit(e.target); return; }
    if (e.target instanceof Element && e.target.matches('[data-psize]') && root.contains(e.target) && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); if (e.key === 'Enter') setPageSize(e.target.value); else e.target.value = curSize(); e.target.blur(); return; }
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
  const LS = `eco_table_w:${location.pathname}:${cfg.widthKey || cfg.id}`, SIG = COLS.filter(c => c.show).map(c => c.key).join('|'), W = {};
  let ready = false, drag = null, badge = null, raf = 0, badgeT = 0;
  const avail = () => scr.clientWidth;
  const sum = o => VIS().reduce((a, c) => a + o[c.key], 0);
  const fixd = c => c.resize === false, mn = c => c.minWidth || (fixd(c) && c.width) || MIN_W;
  const floorOf = (c, lim) => c.minWidth ? c.minWidth < MIN_W ? Math.min(lim, c.minWidth) : Math.max(lim, c.minWidth) : lim;
  function saveW() { try { localStorage.setItem(LS, JSON.stringify({ sig: SIG, w: W })); } catch (_) { /* تخزين معطّل */ } }
  function loadW() {      // توقيع الأعمدة بيبطّل المحفوظ لوحده لو عمود اتضاف أو اتشال
    try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); return s && s.sig === SIG && COLS.filter(c => c.show).every(c => s.w[c.key] >= mn(c) && s.w[c.key] <= MAX_W) && sum(s.w) <= Math.max(2 * avail(), 2000) ? s.w : null; } catch (_) { return null; }
  }
  function effective(av, pin) {
    const E = Object.assign({}, W), free = drag && drag.free, V = VIS(); if (pin === undefined) pin = drag && !drag.free ? drag.k : null;
    const flex = c => c.key !== pin && !fixd(c), S = sum(E);
    if (S > av && !free) {
      for (const lim of [SOFT_MIN, MIN_W]) {
        const need = sum(E) - av; if (need <= 0) break;
        const ex = V.reduce((a, c) => a + (flex(c) ? E[c.key] - Math.min(E[c.key], floorOf(c, lim)) : 0), 0); if (ex <= 0) continue;
        const r = Math.min(1, need / ex);
        V.forEach(c => { if (flex(c)) { const w = E[c.key], f = Math.min(w, floorOf(c, lim)); E[c.key] = Math.max(f, Math.floor(w - (w - f) * r)); } });
      }
      if (sum(E) > av) Object.assign(E, W);
      else { const gap = av - sum(E), f = V.filter(flex); if (gap > 0 && f.length) E[f[f.length - 1].key] += gap; }     // التقريب لتحت كان بيسيب فراغ 4-6px
    } else if (S < av) {
      const o = V.filter(flex); if (!o.length) return E;
      const target = av - V.filter(c => !flex(c)).reduce((a, c) => a + W[c.key], 0), so = o.reduce((a, c) => a + W[c.key], 0);
      o.forEach(c => { E[c.key] = Math.floor(W[c.key] * target / so); }); E[o[o.length - 1].key] += target - o.reduce((a, c) => a + E[c.key], 0);
    }
    return E;
  }
  function applyW() {
    if (!ready || avail() <= 0) return;
    const E = effective(avail()); qAll('col').forEach(c => { c.style.width = E[c.dataset.c] + 'px'; }); tbl.style.width = sum(E) + 'px';
    const h1 = $('.et-hr1'); if (h1) root.style.setProperty('--et-h1', h1.offsetHeight + 'px');
    const fz = $('style.et-freeze'), n = +cfg.freeze || 0;
    if (n) { const id = CSS.escape(cfg.id); let x = 0; fz.textContent = VIS().slice(0, n).map((c, i) => { const css = `.et[data-et-id="${id}"] .et-data-table tr.et-r>td:nth-child(${i + 1}),.et[data-et-id="${id}"] .et-data-table tr.et-foot>td:nth-child(${i + 1}),.et[data-et-id="${id}"] .et-data-table tr.et-hr>th[data-col="${CSS.escape(c.key)}"]{position:sticky;right:${x}px}:where(.et[data-et-id="${id}"] .et-data-table tr.et-r>td:nth-child(${i + 1})){background:inherit}`; x += E[c.key]; return css; }).join(''); }
  }
  function initW() {      // القياس بيستنى الجدول يبقى ظاهر وفيه صفوف — تاب مخفي عرضه صفر
    if (ready || avail() <= 0 || !fontsOk) return;
    const saved = loadW(); if (!saved && !live.size) return;
    if (saved) Object.assign(W, saved);
    else {
      tbl.classList.add('et-measuring');
      qAll('th[data-col]').forEach(th => { const c = BY[th.dataset.col]; W[c.key] = c.width || Math.min(INIT_CAP, Math.max(mn(c), Math.round(th.getBoundingClientRect().width))); });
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
  function capFor(k) { const room = avail() - VIS().reduce((a, c) => a + (c.key !== k ? fixd(c) ? W[c.key] : Math.min(W[c.key], floorOf(c, SOFT_MIN)) : 0), 0); return room < W[k] ? { cap: MAX_W, free: true } : { cap: Math.min(MAX_W, room), free: false }; }
  on(root, 'pointerdown', e => {
    const h = e.target.closest('[data-rz]'); if (!h || !ready || e.button || fixd(BY[h.dataset.rz])) return;
    e.preventDefault(); e.stopPropagation(); closePop(); hideTip();
    const k = h.dataset.rz, prev = Object.assign({}, W); bake(null); const c = capFor(k);
    drag = { k, prev, moved: false, x: e.clientX, w: W[k], cap: c.cap, free: c.free, sign: getComputedStyle(tbl).direction === 'rtl' ? -1 : 1, h };
    try { h.setPointerCapture(e.pointerId); } catch (_) { /* متصفح قديم */ }
    h.classList.add('et-active'); document.body.classList.add('et-col-resizing'); qAll('col').forEach(x => x.classList.toggle('et-hl', x.dataset.c === k)); showBadge(W[k] + ' px');
  });
  on(document, 'pointermove', e => {
    if (!drag) return;
    const raw = Math.round(drag.w + drag.sign * (e.clientX - drag.x)); if (raw === drag.w && !drag.moved) return;
    drag.moved = true; W[drag.k] = Math.max(mn(BY[drag.k]), Math.min(drag.cap, raw)); applyW(); showBadge(W[drag.k] + ' px' + (raw > drag.cap && !drag.free ? ' · أقصى مساحة متاحة' : ''));
  });
  function endDrag() {
    if (!drag) return; const d = drag;
    d.h.classList.remove('et-active'); document.body.classList.remove('et-col-resizing'); qAll('col').forEach(c => c.classList.remove('et-hl'));
    if (d.moved) bake(d.k); else Object.assign(W, d.prev);
    drag = null; hideBadge(); applyW(); if (d.moved) saveW();
  }
  on(document, 'pointerup', endDrag); on(document, 'pointercancel', endDrag);
  on(root, 'dblclick', e => {
    const h = e.target.closest('[data-rz]'); if (!h || !ready || fixd(BY[h.dataset.rz])) return;
    const k = h.dataset.rz, V = VIS(), i = V.findIndex(c => c.key === k); tbl.classList.add('et-measuring');
    let w = $(`th[data-col="${CSS.escape(k)}"]`).querySelector('.et-th-in').getBoundingClientRect().width;
    [...tb.children].forEach(tr => { if (!tr.classList.contains('et-r') || tr.children.length !== V.length) return; const g = document.createRange(); g.selectNodeContents(tr.children[i]); w = Math.max(w, g.getBoundingClientRect().width); });
    tbl.classList.remove('et-measuring');
    const want = Math.max(mn(BY[k]), Math.min(MAX_W, Math.ceil(w + 16))); bake(null); const c = capFor(k);
    W[k] = Math.max(MIN_W, Math.min(c.cap, want)); bake(k); applyW(); saveW();
    if (want > c.cap && !c.free) showBadge('العمود وصل لأقصى مساحة متاحة في الكارت', 2500);
  });

  /* ═══ الواجهة ═══ */
  const need = k => { if (!st[k]) throw new Error(`EcoTable: مفيش فلتر على العمود ${k}`); return BY[k]; };
  function setDT(c, s, v) {
    if (!v) { s.d = blank().d; s.t = blank().t; return; }
    if (c.type === 'time') { s.t = { from: v.from || '', to: v.to || '' }; return; }
    if (v.preset) { const r = presetRange(v.preset); s.d = { preset: v.preset, month: '', from: r[0], to: r[1] }; }
    else if (v.month) { s.d = blank().d; setMonth(c.key, String(v.month)); }
    else if (v.from !== undefined || v.to !== undefined) s.d = { preset: '', month: '', from: v.from || '', to: v.to || '' };
    if (c.hasTime && (v.timeFrom !== undefined || v.timeTo !== undefined)) s.t = { from: v.timeFrom || '', to: v.timeTo || '' };
  }
  function expSpec(o = {}) {        // مواصفة التصدير: نفس الأعمدة والقيم اللي على الشاشة (أو المحدد)
    const sc = o.scope || 'view', list = sc === 'selected' ? selected() : sc === 'all' ? rows.slice() : view.slice();
    const ev = (c, r) => {
      if (c.export && c.export.value) return c.export.value(r);
      const v = val(c, r); if (v == null || v === '') return '';
      if (c.type === 'list') return listOf(c, r).map(x => x === '' ? '' : lbl(c, x)).join('، ');
      if (c.type === 'number' || (c.fmt && typeof c.fmt === 'object')) { const n = +v; return isNaN(n) ? String(v) : c.fmt && c.fmt.minor ? n / c.fmt.minor : n; }
      if (c.hasDate || c.type === 'time') { const m = memo(c, r); if (m.t === null) return ''; return c.type === 'date' ? fmtD(m.day) : c.type === 'time' ? fmtT(m.hm) : `${fmtD(m.day)} ${fmtT(m.hm)}`; }
      return String(v);
    };
    const cols = COLS.filter(c => !c.sel && !c.exp && c.key !== '__q' && c.key !== '__selst' && (c.export ? true : c.export !== false && c.show && !c.hide)).map(c => ({ key: c.key, label: c.export && c.export.label || c.label, value: r => ev(c, r) }));
    (cfg.exportColumns || []).forEach(x => { const i = x.after ? cols.findIndex(c => c.key === x.after) : -1; cols.splice(i < 0 ? cols.length : i + 1, 0, { key: x.key, label: x.label, value: x.value }); });
    return { columns: cols.map(c => ({ key: c.key, label: c.label })), rows: list.map(r => cols.map(c => c.value(r))) };
  }
  const listFor = (o = {}) => o.scope === 'selected' ? selected() : o.scope === 'all' ? rows : view;
  const api = {
    id: cfg.id, root, body: tb, mode: server ? 'server' : 'client', version: VERSION,
    setPageSize: (n) => setPageSize(n), pageSize: () => (server || CP ? curSize() : null),
    setRows: (a) => {
      rows = Array.isArray(a) ? a : []; cache = new WeakMap(); loaded = true; stOv = null;
      if (!server && rows.length) FLT.filter(c => st[c.key].sel.size && c.key !== '__selst').forEach(c => {      // قيمة مختارة اختفت من البيانات = تتشال (إلا لو من القايمة الثابتة)
        const ok = new Set(['__any', ...(c.items || []).map(x => String(x.value))]);
        base().forEach(r => (c.type === 'number' ? [String(num(c, r) ?? '')] : listOf(c, r)).forEach(v => ok.add(v)));
        st[c.key].sel.forEach(v => { if (!ok.has(v)) st[c.key].sel.delete(v); });
      });
      paint();
    },
    refresh: () => { cache = new WeakMap(); paint(); },
    updateRow: (k) => { const e = live.get(String(k)); if (e) e.html = ''; paint(); },
    reload: (o) => { if (o && o.firstPage) page = 1; return load(); },
    rows: (o) => o && o.order === 'default' ? sorted(view, DEF ? Object.assign({}, DEF) : { key: null, dir: null }) : view.slice(),
    allRows: () => rows.slice(), total: () => server ? total : view.length, isLoaded: () => loaded,
    params, sortParams, anyActive, selected,
    /* التحديد */
    clearSelection: () => { selKeys.clear(); selRows.clear(); if (SEL) afterSel(); },
    selectAll: (on = true) => { if (!SEL) return; view.filter(elig).forEach(r => setSel(r, on)); afterSel(); },
    setSelection: (keys, on = true) => { if (!SEL) return; const ks = new Set([].concat(keys).map(String)); rows.forEach(r => { if (ks.has(keyOf(r)) && (!on || selOk(r))) setSel(r, on); }); if (!on) ks.forEach(k => { selKeys.delete(k); selRows.delete(k); }); afterSel(); },
    isSelected: k => selKeys.has(String(k)),
    /* الفلاتر */
    getFilter: k => { const c = need(k), s = st[k]; if (c.type === 'list' || c.type === 'number') return [...s.sel]; if (c.type === 'text') return { q: s.q, tokens: s.tok.slice() }; return { date: Object.assign({}, s.d), time: Object.assign({}, s.t) }; },
    getRange: k => { const s = st[need(k).key]; return { from: s.from, to: s.to }; },
    setFilter: (k, v) => {
      const c = need(k), s = st[k];
      if (c.type === 'list') s.sel = new Set([].concat(v || []).map(String));
      else if (c.type === 'number') { if (v && !Array.isArray(v) && typeof v === 'object') { s.sel = new Set(); s.from = v.from == null ? '' : String(v.from); s.to = v.to == null ? '' : String(v.to); } else { s.from = s.to = ''; s.sel = new Set([].concat(v ?? []).map(String)); } }
      else if (c.type === 'text') { if (Array.isArray(v)) { s.tok = v.map(String).filter(Boolean); s.q = ''; } else { s.tok = []; s.q = v == null ? '' : String(v); } }
      else setDT(c, s, v);
      if (pk === k) buildPop(); changed(0);
    },
    setSearch: (q) => { if (!st.__q) throw new Error('EcoTable: setSearch محتاج search في الإعدادات'); st.__q.q = q || ''; st.__q.tok = []; changed(0); },
    setScope: (fn, label, o = {}) => { scope = fn || null; scopeLbl = fn ? label || '' : ''; scopeClr = o.clearable !== false; changed(0); },
    filterText: (skip = []) => FLT.filter(c => count(c) && !skip.includes(c.key)).map(c => `${c.fl}: ${chipsOf(c).map(x => x[0]).join('، ')}`).join(' · '),
    setItems: (k, items) => { need(k).items = items || []; if (pk === k) buildPop(); paintHead(); },
    items: k => itemsOf(need(k)).map(i => ({ value: i.v, label: i.l, count: i.n })),
    counts: (k, o = {}) => { const c = need(k); if (!o.all) return api.items(k); const m = new Map(); base().forEach(r => new Set(c.type === 'number' ? [String(num(c, r) ?? '')] : listOf(c, r)).forEach(v => m.set(v, (m.get(v) || 0) + 1))); return [...m].map(([value, count]) => ({ value, label: String(lbl(c, value)), count })); },
    sum: (k, o = {}) => { const c = BY[k], f = typeof k === 'function' ? k : r => num(c, r); return listFor(o).reduce((a, r) => { const v = +f(r) || 0; return o.sign === 'pos' ? a + Math.max(0, v) : o.sign === 'neg' ? a + Math.min(0, v) : a + v; }, 0); },
    clear: clearAll, setUpdated: (t) => { $('.et-upd').textContent = t || ''; }, banner: (html) => { $('.et-banner').innerHTML = html || ''; },
    /* حالة الجسم (client): loading · error (retry) · info · null */
    state: (kind, text, o = {}) => { stOv = kind ? { kind, text, sub: o.sub, retry: o.retry } : null; paint(); },
    /* الأعمدة */
    setHidden: (k, h = true) => { const c = BY[k]; if (!c) throw new Error(`EcoTable: مفيش عمود ${k}`); if (c.hide === !!h) return; c.hide = !!h; if (ready && W[k] === undefined) W[k] = c.width || 120; closePop(); buildHead(); live = new Map(); tb.replaceChildren(); paint(); },
    setLabel: (k, t) => { const c = BY[k]; c.label = t; c.labelHtml = ''; c.fl = c.filterLabel || t; buildHead(); live = new Map(); tb.replaceChildren(); paint(); },
    /* الصفوف */
    reveal: (k, o = {}) => {
      const key = String(k), r = rows.find(x => keyOf(x) === key);
      if (!r) return { found: false, hidden: false };
      if (!view.includes(r)) return { found: true, hidden: true };
      if (GRP) { const g = String(GRP.by(r) ?? ''); if (isClosed(g)) gState.set(g, false); }
      paint();
      if (CP) { const i = seq.indexOf(r); if (CP.mode === 'more') more = Math.max(more, Math.ceil((i + 1) / CP.size)); else page = Math.floor(i / CP.size) + 1; paint(); }
      if (wrap.classList.contains('et-collapsed')) setCollapsed(false);
      const tr = [...tb.children].find(n => n.classList.contains('et-r') && trRow.get(n) === r);
      if (tr) { tr.scrollIntoView({ block: 'center', behavior: o.smooth ? 'smooth' : 'auto' }); tr.classList.remove('et-flash'); void tr.offsetWidth; tr.classList.add('et-flash'); setTimeout(() => tr.classList.remove('et-flash'), 1700); }
      return { found: true, hidden: false };
    },
    setActive: (k) => { active = k == null ? null : String(k); markActive(); },
    activeKey: () => active,
    expand: (k, on = true) => { k = String(k); on ? open.add(k) : open.delete(k); paint(); },
    expandAll: (on = true) => { view.forEach(r => { const k = keyOf(r); if (on && detailOf(r)) open.add(k); else open.delete(k); }); paint(); },
    isOpen: k => open.has(String(k)),
    setGroupOpen: (k, on = true) => { gState.set(String(k), !on); paint(); },
    setGroupsOpen: (on = true) => { if (GRP) groupsOf(view).forEach(g => gState.set(g.key, !on)); paint(); },
    groups: () => GRP ? groupsOf(view).map(g => ({ key: g.key, rows: g.rows, open: !isClosed(g.key) })) : [],
    /* الشريط والقفل */
    lock: (on = true) => { locked = !!on; root.classList.toggle('et-locked', locked); live = new Map(); paint(); },
    isLocked: () => locked,
    collapse: (c = true) => setCollapsed(!!c),
    setTitle: (t) => { const e = $('.et-title'); if (e) e.textContent = t || ''; },
    setAction: (name, o = {}) => qAll(`.et-tbl-bar [data-et-act="${CSS.escape(name)}"]`).forEach(b => { if ('html' in o) b.innerHTML = o.html; else if ('label' in o) b.textContent = o.label; if ('disabled' in o) b.disabled = !!o.disabled; if ('hidden' in o) b.hidden = !!o.hidden; if ('title' in o) b.title = o.title || ''; }),
    exportSpec: expSpec,
    closePopups: () => { closePop(); hideTip(); },
    reset: () => {       // خروج الموظف: فلاتر + ترتيب + صفوف + تحديد + نطاق + أي رد لسه في الطريق
      seq_++; clearTimeout(timer); if (ctl) ctl.abort(); closePop(); hideTip(); root.classList.remove('et-loading', 'et-locked');
      FLT.forEach(c => { st[c.key] = blank(); }); sort = DEF ? Object.assign({}, DEF) : { key: null, dir: null }; page = 1; more = 1; rows = []; view = []; seq = []; total = null; loaded = false;
      selKeys.clear(); selRows.clear(); defSeen.clear(); open.clear(); gState.clear(); scope = null; scopeLbl = ''; stOv = null; locked = false; active = null; srvFacets = {}; srvTotals = null;
      api.banner(''); api.setUpdated(''); $('.et-errbar').innerHTML = ''; paint(); $('.et-results-count').textContent = '—';
    },
    destroy: () => { api.reset(); dead = true; ac.abort(); if (ro) ro.disconnect(); instances.splice(instances.indexOf(api), 1); hideBadge(); root.remove(); },
  };
  instances.push(api);
  if (cfg.collapsed) setCollapsed(true);
  paintHead(); stateRow(esc(emptyTxt()));
  if (cfg.rows) api.setRows(cfg.rows);
  return api;
}
/* شريط نسبة جوّه خلية: EcoTable.meter('1,240', 37.5, 'green') */
const meter = (text, pct, tone) => { const p = Math.max(0, Math.min(100, +pct || 0)); return `<span class="et-meter"><span class="et-meter-v">${esc(text)}</span><span class="et-meter-track"><span class="et-meter-fill${tone ? ' et-t-' + esc(tone) : ''}" style="width:${p}%"></span></span><span class="et-meter-p">${fmtNum(p, { dec: 1 })}%</span></span>`; };
/* ملف XLSX من exportSpec — محتاج ExcelJS 4.3.0 محمّل في الصفحة (القاعدة ٨) */
async function xlsx(spec, o = {}) {
  const X = G.ExcelJS; if (!X) throw new Error('EcoTable.xlsx: ExcelJS مش محمّل');
  const wb = new X.Workbook(), head = o.title ? 2 : 1, ws = wb.addWorksheet(o.sheet || 'البيانات', { views: [{ rightToLeft: true, state: 'frozen', ySplit: head }] }), n = Math.max(1, spec.columns.length);
  if (o.title) { ws.mergeCells(1, 1, 1, n); const t = ws.getCell(1, 1); t.value = o.title; t.font = { bold: true, size: 13 }; }
  const hr = ws.getRow(head); spec.columns.forEach((c, i) => { hr.getCell(i + 1).value = c.label; }); hr.font = { bold: true };
  spec.rows.forEach(a => ws.addRow(a));
  spec.columns.forEach((c, i) => { let w = String(c.label).length + 4; for (const a of spec.rows.slice(0, 300)) w = Math.max(w, String(a[i] ?? '').length + 2); ws.getColumn(i + 1).width = Math.min(50, Math.max(10, w)); });
  const buf = await wb.xlsx.writeBuffer(), url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), a = document.createElement('a');
  a.href = url; a.download = o.filename || 'export.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
EcoTable.version = VERSION; EcoTable.instances = instances; EcoTable.closeAll = () => instances.forEach(i => i.closePopups());
EcoTable.meter = meter; EcoTable.xlsx = xlsx; EcoTable.fmt = (v, f) => fmtNum(v, typeof f === 'string' ? FORMATS[f] || {} : Object.assign({}, FORMATS[f && f.type] || {}, f || {}));
G.EcoTable = EcoTable;
})(typeof window !== 'undefined' ? window : globalThis);
/* ECO-TABLE:js END */
