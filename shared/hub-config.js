// ══════════════════════════════════════════════════════════════
// shared/hub-config.js — إعداد هب مركز عمليات المخزن
// ══════════════════════════════════════════════════════════════
//
// 🔴 **ده الملف الوحيد اللي بيفرّق الهبّين عن بعض في الـ core.** الـ `core.js`
//    نسختين متطابقتين بالبايت، وكل اللي يخص هب واحد بس (الـ Workers ·
//    مفاتيح التخزين · العنوان والأيقونة · نصوص الإعدادات) هنا.
// ⛔ **قيم مفاتيح التخزين (`woc_*` · `dco_*` · `*_worker_secret`) ممنوع تتغيّر**
//    — الهبّين على نفس الـ origin، والمفتاح المختلف هو اللي بيفصل الجلسات.
// ترتيب التحميل: `hub-config.js` ← `core.js` ← ملف المجال.
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// shared/hub-config.js — إعداد هب المخزن (Warehouse-Operations-Center) — كان جزء من shell.js قبل v1.45.0
// skills: html-builder v6.6.0 · worker-builder v2.1.0 · constants v1.10.0 · order-lifecycle v1.2.0 — 06-09-2026
// ══════════════════════════════════════════════════════════════
//
// 🔴 **نسخة واحدة مضمّنة — ممنوع الملف ده يتنسخ في أي صفحة.**
//    نسخة تانية معناها إن الصفحتين هيفترقوا مع أول تعديل، وده بالظبط
//    الوضع اللي أنتج باج R1 بين `Ready-to-Pack` و`Orders-Packing-Checker`
//    (منطق واحد في ملفين، اتصلح في واحد وفضل مكسور في التاني لشهور).
//
// 🔴 **القايمة السودا — الدوال دي ممنوع تدخل هنا:**
//
//      switchMainTab · finishLogin · runDiag · renderLogTable · fetchLog
//      renderPagination · goPage · lookupOrder · currentOrder · applySort
//      sortConfig · msState · msToggle · anyFilterActive · clearAllFilters
//
//    من ٦١ اسم مشترك بين الطابعة والتغليف، ~١٥ منهم **منطقهم مختلف فعلاً**
//    مش مجرد تنسيق. حطّهم في الـ shell = تكسر صفحة أو اتنين **بصمت**.
//    كل واحد فيهم يفضل في صفحته.
//
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// §CONFIG — الـ Workers في مكان واحد
// ══════════════════════════════════════════════════════════════
//
// ⚠️ الروابط **مش أسرار** (Standards #28) — الحماية في السر + CORS
//    allowlist. مالهاش مكان في شاشة الإعدادات ولا في التخزين المحلي.
//
// كل Worker ومعاه **أقل نسخة** الهب بيشتغل معاها. الحد الأدنى لكل Worker
// لوحده — مالهمش أي علاقة ببعض ولا بـ `TOOL_VERSION`.
//
// ⚠️ `min` مايترفعش إلا لما الهب **يعتمد فعلاً** على حاجة جديدة في الـ
//    Worker ده (Standards #29). ترفيعه بلا سبب = تحذير كاذب على أي
//    rollback مشروع.
const ECO_WORKERS = {
  // 🔴 **Worker الدخول — بتاع الهب نفسه، وعايش في نفس الريبو** (v1.32.0).
  //    الهب واجهة + Worker دخول = الشكل القياسي (قرار ٨ في
  //    `ecommoda-tool-migration-playbook`) — نفس شكل
  //    `Delivery-COD-Operations-Center`. بيخدم: `get_employees` ·
  //    `check_employee` · `register_pin` · `verify_employee` · `log_logout`.
  //    ⛔ **ومالوش أي endpoint تشغيلي** — كل أداة تشغيلية على Worker بتاعها.
  //    ⚠️ والهب **مابيبعتش `appId`** خالص من دلوقتي: الـ Worker بيخدم واجهة
  //    واحدة فاسم الأداة في D1 (`warehouse_ops_center`) متحدّد في كوده.
  //    `1.0.0` = أول نسخة، ومفيش نسخة أقدم منشورة — فالحارس هنا **مش**
  //    بيمنع rollback، هو بيمسك الحالة الوحيدة الممكنة: الـ Worker ما
  //    اتنشرش أصلاً أو الـ Promote ناقص.
  // 🔴 **قبل ده الدخول كان بيحصل عبر Worker التغليف** (`pack`) بـ
  //    `appId: 'warehouse_ops_center'`. اتنقل عشان أكبر Worker شغل في
  //    المخزن مايبقاش هو نقطة الفشل الوحيدة لدخول الهب كله.
  auth:    { url: 'https://warehouse-operations-center-worker.ecommoda-dev.workers.dev', min: '1.0.0', label: 'الدخول' },
  // 2.7.0 = أول نسخة بترجّع `machine`/`chan` من `POST /logs` و`itemsQty` من
  // `/orders` وبتقبل `items` — الأعمدة الجديدة في `Order-Printer.html` (§LOG-CHAN
  // و§COLS، هب v1.20.0) **مبنية عليها**: من غيرها عمود «نوع الفاتورة» في
  // تاب السجل بيبقى `—` على **كل** صف، وعمود «عدد القطع» في الطابور كمان.
  // ⚠️ التدهور مش صامت (الخانة بتقول `—` مش رقم)، بس عمود كامل فاضي على
  //    شاشة الموظف بيتقري **عطل** مش «Worker قديم» — فالحارس بيسمّي السبب.
  // و2.5.0 كانت أول نسخة فيها `bosta_lookup`/`bosta_awb` و`allZones` في
  // `/orders` و`doc: 'AWB'` في `/track` (قناة بوسطة)، و2.4.0 أول نسخة فيها
  // `POST /lookup` (كارت إعادة الطباعة). الترفيع مشروع (Standards #29).
  // 🔴 **و2.8.0 (هب v1.24.0) أول نسخة بتصنّف شحنة بوسطة حسب الماكينة** —
  //    `?action=bosta_lookup` بقى بياخد `machine` وبيفلتر على `type.code`
  //    (١٠ Send · ٢٥ استرجاع · ٣٠ استبدال) بدل «Send بس». من غيرها صف S2
  //    في الطابور بياخد **بوليصة شحنة الشحن**: ملصق غلط على كرتونة، بلا أي
  //    خطأ — وده **مش تدهور آمن**، عشان كده الواجهة مابتكتفيش بالتحذير:
  //    بترفض طباعة أي صف S2 لو الرد ما فيهوش `machine` (§AWB-MACHINE في
  //    `Order-Printer.html`). الحارس هنا **مش رفاهية** — نفس عيلة `remover.min`.
  // 🔴 **و2.8.1 هي الحد الأدنى الفعلي** — 2.8.0 لوحدها كانت بتجيب البوليصة
  //    الصح وتطبعها، وبعدين `/track` يرفضها بـ`400` من حارس S1-only فاضل
  //    عند مدخله: **ورق بيخرج من الطابعة وصفر تاج وصفر ميتافيلد وصفر صف
  //    في السجل**، والأوردر بيفضل في الطابور كأنه ما اتطبعش (مقيس حيًا على
  //    `#53822`). ⚠️ الفشل **معلن** (نافذة نتيجة حمرا) — بس الورق بيبقى خرج
  //    خلاص، فالحارس هنا بيوفّر الورقة مش بس الرسالة.
  // 🔴 **2.11.0 (v1.66.0)** = حارس العهدة بقى بيسمح بـ`Warehouse` (مع الفاضي) —
  //    الواجهة معتمدة على الحكم ده: على 2.10.0 الأوردر اللي عليه `Warehouse`
  //    بيتوقف والرسالة بتقول إنه مسموح. الحارس بيسمّي الـ Promote.
  // 🔴 **2.10.0 (v1.65.0)** = أول نسخة فيها `POST /precheck-whereabouts` — حارس
  //    «عهدة الطرد لازم تكون فاضية قبل الطباعة» (§WHEREABOUTS-GUARD في
  //    `Order-Printer.html`). الواجهة معتمدة عليه فعلاً: على Worker أقدم الفحص
  //    بيرجّع 404 فالصفحة **بتوقف كل أوردر** («مش متأكد» = متوقف بقرار أحمد
  //    26-10-2026) — يعني الطباعة واقفة لحد الـ Promote، والحارس بيسمّي السبب.
  printer: { url: 'https://order-printer-worker.ecommoda-dev.workers.dev',          min: '2.11.0', label: 'الطباعة' },
  // 🔴 2.6.0 = أول نسخة فيها §ELIGIBILITY و§PROFILE — `Orders-Packing-Checker.html` من هب
  // v1.21.0 **معتمدة عليهم فعلاً** (Standards #29): نافذة التشخيص بتقرا
  // `profile` و`eligibility.hints`، وبوابة الإقرار بتقرا `eligibility.level`.
  // على Worker أقدم `eligibility` مش بترجع خالص — يعني:
  //   · أوردر ملغي أو `New Order` **يفتح شاشة التغليف من غير أي تحذير**
  //     (بالظبط الفشل اللي النسخة دي اتكتبت عشانه)
  //   · و«مفيش قطعة تتغلّف» ترجع رسالة **بلا أي سبب** والنافذة تطلع فاضية
  // ⚠️ ودي **مش** حالة تدهور آمن — الحارس بيختفي بالكامل في صمت، فالترفيع
  //    هنا مش رفاهية (نفس عيلة `remover.min = 1.4.0`).
  // ⚠️ 2.5.0 كانت أول نسخة بتقبل `appId` في `verify_employee`/`log_logout` —
  // الهب **ما عادش بيناديهم خالص** من v1.32.0 (الدخول بقى على Worker
  // مستقل)، فالسطر ده بقى تاريخي. الأداة المستقلة `Orders-Packing-Checker`
  // لسه بتستخدمهم لدخولها هي.
  // 🔴 2.8.0 (v1.35.1) = §S2-CYCLE — أول نسخة الحارس فيها بيفرّق بين دورات
  //    الاستبدال. على أقدم منها دورة تانية بنفس الصنف **بتتحجب** بـ«لم يتم
  //    اكتشاف أي تعديل» والطابور بيعرضها «جاهز» — الحارس بيسمّي السبب.
  pack:    { url: 'https://orders-packing-checker-worker.ecommoda-dev.workers.dev', min: '2.8.0', label: 'التغليف' },
  remover: { url: 'https://order-item-remover-worker.ecommoda-dev.workers.dev',     min: '1.7.0', label: 'حذف منتج' },
  // 1.2.0 = أول نسخة فيها **سجل العمليات** (`log_print` · `get_logs` ·
  // `get_logs_count` · `get_logs_export`) و`[[d1_databases]]`.
  // `Order-SKU-Barcode-Printer.html` **معتمدة عليها فعلاً** من هب v1.15.0: تاب «سجل
  // العمليات» بينادي التلات مسارات دي، وكل ضغطة طباعة بتنادي `log_print`.
  // على Worker 1.1.0 التاب بيرجّع «action غير معروف» على كل تحديث،
  // والطباعة بتشتغل **من غير أي أثر في D1**. الترفيع مشروع (Standards #29).
  // ⚠️ و1.1.0 كانت أول نسخة بتقبل `get_order?id=` (باركود الأوردر المطبوع
  //    بيشفّر الـ ID الرقمي مش الاسم) — البند ده لسه ساري تحت الجديد.
  // ⚠️ الأداة **بقت بتكتب في D1** من 1.2.0 — لكن لسه **صفر كتابة على
  //    شوبيفاي**، ولسه مفيش endpoints دخول فيها: الدخول بيحصل في الهب
  //    عبر Worker التغليف، ومنه كمان بييجي `get_employees` لفلتر السجل.
  // 🔴 `1.3.0` مشروع (هب v1.17.0): الصفحة بقت بتعرض **الكمية المتاحة على
  //    شوبيفاي** لأصناف الـ SKU وبتخلّي الـ SKU **لينك لصفحة المتغيّر** —
  //    الاتنين معتمدين على حقلين رجعوا أول مرة في Worker `1.3.0`
  //    (`available` · `productId`). على `1.2.1` الخانة بتقول رقم مش الكمية
  //    والـ SKU بيفضل نص — يعني **رقم غلط شكله سليم**.
  // 🔴 وقبلها `1.2.1` (هب v1.16.0): `Order-SKU-Barcode-Printer.html` بقى فيها **قايمة
  //    اقتراحات بتفتح وانت بتكتب**، وهي معتمدة على إن `search_sku`
  //    يفهم الـ SKU الكامل (`SD1 / Light grey / 45`) والجزئي منه.
  //    على `1.2.0` الاستعلام بيتقسّم لكلمات بحث عامة وبيرجّع **صفر
  //    نتايج بلا أي خطأ** — يعني القايمة بتفضل فاضية على صنف موجود
  //    قدام الموظف. ده بالظبط نوع الفشل الصامت اللي الحارس اتكتب عشانه.
  barcode: { url: 'https://order-sku-barcode-printer-worker.ecommoda-dev.workers.dev', min: '1.3.0', label: 'باركود SKU' },
  // 🔴 سكانر الشحن وسكانر المرتجعات — انضموا للهب في v1.22.0.
  // 3.4.0 = أول نسخة في **الاتنين** بترجّع حالة `already` (مش رفض) وبتقبل
  // `results`/`machines`/`sortBy` في `get_logs*` وبتاخد `rejected[]` في
  // `update` فبتسجّلها تحت `type = 'rejected'`. الصفحتان **معتمدتان عليهم
  // فعلاً** (Standards #29):
  //   · جدول النتايج بيرسم بادج محايد لحالة `already` — على Worker أقدم
  //     الصف بيرجع **أحمر برسالة تقنية** («S1 ليس Ready (الحالي: Shipped)»)
  //     وهي ٦ من ٧ صفوف الرفض المسجّلة، يعني أكتر رسالة بتظهر للموظف
  //     بتبقى أقلها إفادة وبيتعلّم يعدّي على الرفض كله.
  //   · وفلاتر تاب السجل بتبعت `results`/`machines` — الـ Worker القديم
  //     **بيتجاهلهم في صمت**، يعني الجدول بيقول إنه مفلتر وهو مش مفلتر.
  // ⚠️ ودي **مش** حالة تدهور آمن في البندين — الفشل في الاتنين صامت،
  //    فالحارس هنا مش رفاهية (نفس عيلة `remover.min = 1.4.0`).
  // 🔴 **و`shipped.min` اترفع لـ`3.5.0` في v1.23.0 — سبب تالت مستقل:**
  //    `?action=get_ready_to_ship` (طابور «جاهز للتسليم لبوسطة»). الصفحة
  //    **والشاشة الرئيسية** الاتنين بيناديوه؛ على Worker أقدم بيرجّع
  //    `Unknown action` (404)، يعني **الطابور في الصفحة والصف في الرئيسية
  //    الاتنين بيقعوا مع بعض** — والموظف شايف قايمة فاضية وصف بيقول
  //    «تعذّر» من غير ما حد يقول إن السبب Promote ناقص. الفشل هنا معلن
  //    (بانر أحمر باسم الـ Worker) مش صامت، بس حارس النسخة هو اللي
  //    **بيسمّي السبب** بدل ما الموظف يدوّر.
  //    ⚠️ والسكان **ما اتأثرش** — `lookup`/`update` زي ما هم بالحرف.
  shipped:  { url: 'https://bosta-orders-shipped-scanner.ecommoda-dev.workers.dev',  min: '3.5.0', label: 'قسم تسليمات بوسطة' },
  returned: { url: 'https://bosta-orders-returned-scanner.ecommoda-dev.workers.dev', min: '3.7.1', label: 'قسم مرتجعات بوسطة' },
  // 🔴 قسم تسليمات المكتب — Worker جديد بالكامل (هب v1.26.0).
  // `1.0.0` = أول نسخة، ومفيش أي نسخة أقدم منشورة — فالحارس هنا **مش** بيمنع
  // rollback، هو بيمسك الحالة الوحيدة الممكنة: الـ Worker ما اتنشرش أصلاً أو
  // الـ Promote ناقص، فـ`get_config` بيرجّع 404/401 والحارس بيسمّي الأداة.
  // ⚠️ الأداة دي **مالهاش نسخة مستقلة** — الريبو بتاعها Worker وبس، فمفيش
  //    مفتاح `localStorage` تاني ومفيش سر قديم: `WORKER_SECRET` بيتحط بقيمة
  //    مجموعة `warehouse_ops` من أول يوم.
  // 🔴 `1.1.0` = **أول نسخة بتحط أرضية `created_at >= 2026-04-01`** على
  //    طابور المكتب وبترجّع `ordersSince` في الرد (هب v1.29.0 · قرار أحمد
  //    19-09-2026). على `1.0.0` الطابور بيرجّع **كل** أوردرات `Ready` مهما
  //    كان قِدَمها، والسطر اللي تحت عنوان الطابور **بيختفي** (الواجهة
  //    بتعرضه من `ordersSince` وبس) — يعني الموظف بيقرا قايمة أطول بلا أي
  //    سطر يقول إن النطاق اتغيّر. ⚠️ التدهور **معلن جزئيًا** (السطر بيختفي)
  //    بس **الرقم بيكبر في صمت**، فالحارس هنا بيسمّي السبب.
  office:   { url: 'https://package-transfer-to-office-worker.ecommoda-dev.workers.dev', min: '1.1.0', label: 'قسم تسليمات المكتب' },
  // 🔴 قسم استلام المرتجعات — Worker جديد بالكامل (هب v1.28.0).
  // `1.0.0` = أول نسخة، ومفيش أي نسخة أقدم منشورة — فالحارس هنا **مش** بيمنع
  // rollback، هو بيمسك الحالة الوحيدة الممكنة: الـ Worker ما اتنشرش أصلاً أو
  // الـ Promote ناقص، فـ`get_config` بيرجّع 404/401 والحارس بيسمّي الأداة.
  // ⚠️ الأداة دي **مالهاش نسخة مستقلة** زي أداة المكتب بالظبط — الريبو
  //    بتاعها Worker وبس، فمفيش مفتاح `localStorage` تاني ومفيش سر قديم:
  //    `WORKER_SECRET` بيتحط بقيمة مجموعة `warehouse_ops` من أول يوم.
  // 🔴 **وهي معكوس أداة المكتب على نفس الحقل** — بتكتب `Warehouse` على طرد
  //    راجع (مرتجع/ملغي)، بينما دي بتكتب `Office` على طرد خارج. الاتنين
  //    Workers مستقلين وحدّين أدنى مستقلين — ⛔ ممنوع يتربطوا برقم واحد.
  // 🔴 `min: '1.5.0'` (v1.51.0) — الصفحة بقت بتستلم **قطعة قطعة** (`order_items` · `receive_order`) وبتعرض
  //    دفتر القطع الراجعة (`get_return_items` · `receive_item`)، وصف الرئيسية «قطع مستنية الرجوع للمخزن» بينادي
  //    `get_return_items`. على Worker أقدم النداءات دي بترجّع `Unknown action` (404) — والحارس بيسمّي النسخة.
  // 🔴 `min: '1.6.0'` (v1.52.0) — الطابور بقى بعمود «العنوان» (`address` في رد `get_ready_to_warehouse`) بدل «العميل»
  //    و«تاريخ الأوردر»، وحارس التغليف بقى على `s1_packing_date_time` للماكينتين (الاسترجاع الخالص كان بيترفض).
  //    على Worker `1.5.x` عمود العنوان بيقول `—` على **كل** صف، والاسترجاع الخالص لسه بيترفض — **بلا أي خطأ** — فالحارس بيسمّي النسخة.
  // 🔴 `min: '1.10.0'` (v1.62.0) — تابا «أوردرات معدّلة» و«تحويل بوسطة» بينادوا `get_ready_edited` ويبعتوا `mode` في `scan`.
  //    على Worker أقدم: الطابور `Unknown action` (404) والسكان بيتعامل كأنه تاب المرتجعات (mode بيتتجاهل) — يرفض أوردر معدّل بكود `status`.
  // 🔴 `min: '1.13.0'` (v1.88.0) — الطابور بقى **بتاج المكتب** (`in_OFFICE_S1`/`in_OFFICE_S2`): `get_ready_to_warehouse` و
  //    `get_ready_edited` بيدوّروا بالتاج، والرد فيه `mismatches`، وتاب «🏷️ فحص التاج» بينادي `check_office_tags`.
  //    ⛔ على Worker أقدم الطابور بيمسح بالحالة زي الأول (شغّال بس بطيء) والتاب الجديد `Unknown action` — **بس** الرجوع
  //    ده معناه إن الـ Worker لسه ما اتعملش له Promote؛ وفلتر الأمان/شيل التاج مش موجودين. فالحارس بيسمّي النسخة.
  warehouse:{ url: 'https://package-transfer-to-warehouse-worker.ecommoda-dev.workers.dev', min: '1.13.0', label: 'مرتجعات + لواغي المكتب' },
  // 🔴 جرد المخزون — انضم للهب في v1.39.0 (الأداة المستقلة `Inventory-Audit-Updater`).
  // `6.2.1` = نفس `MIN_WORKER_VERSION` اللي كانت في الأداة المستقلة بالحرف — الصفحة
  // **معتمدة عليه فعلاً** (Standards #29): تاب الجرد الجماعي بيقرا `bulk_compare`
  // (اتضاف في 6.1.0 وحلّ محل `bulk_shelf_check`) و`dupBarcodes`، و6.2.1 هي أول نسخة
  // بتستبعد الصنف الموقوف (`custom.suspended`) من البحث والأولويات والجماعي. على Worker
  // أقدم الصفحة بتشتغل **وبتعرض أصناف موقوفة أو بترجّع «Unknown action»** — فالحارس
  // بيسمّي الأداة بدل ما الموظف يدوّر.
  // ⚠️ الـ Worker ده **ليه endpoints دخول** (`check_employee`/`verify_employee`…) لدخول
  //    الأداة المستقلة، والهب **مابينادش عليها خالص** — الدخول في `index.html` بس.
  // ⚠️ `WORKER_SECRET` عليه لازم يبقى **قيمة مجموعة `warehouse_ops`** — كان له سر خاص
  //    (`stockaudit_worker_secret`)، والهب بيبعت سر المجموعة من مفتاح واحد (#39).
  //    من غير الخطوة اليدوية دي كل نداء من الصفحة بيرجّع `401`.
  // 🔴 `min: '6.4.0'` (v1.85.0) — تاب «جرد لون كامل» بينادي `get_color_variants` (Worker 6.4.0) وبيبعت `scope: 'color'` في `bulk_adjust`.
  //    على Worker أقدم التاب بيقول بالاسم «محتاج Worker جرد المخزون v6.4.0» وباقي التابات شغّالة (التدهور محصور في التاب الجديد).
  audit:    { url: 'https://inventory-audit-updater-worker.ecommoda-dev.workers.dev', min: '6.5.0', label: 'جرد المخزون' },
  // 🔴 رفع بوسطة — انضم للهب في v1.50.0 (نفس صفحة `Bosta-Orders-Upload.html` المتطابقة بالبايت مع هب الشحن والتحصيل).
  // `2.23.0` = **أول نسخة بتقبل سر مجموعة `warehouse_ops`** (`WORKER_SECRET_WAREHOUSE`) وبتسجّل `extra.via` في D1.
  // على نسخة أقدم كل نداء من هنا بيرجّع `401` (السر ده مش معروف عندها) — فالحارس هنا مش بيمسك تدهور آمن، هو بيسمّي الأداة.
  // ⚠️ الـ Worker ده **عضو في مجموعتين**: `delivery_cod_ops` (`WORKER_SECRET`) و`warehouse_ops` (`WORKER_SECRET_WAREHOUSE`) —
  //    تدوير أي من المجموعتين لازم يشمله. الخطوة اليدوية: `WORKER_SECRET_WAREHOUSE` = قيمة `warehouse_ops` → Promote.
  // 🎯 min 2.39.0 (23-12-2026) — تاب «إعادة رفع» بيعتمد على `reupload` + `contents`/`itemsDescription`.
  bostaUpload: { url: 'https://bosta-orders-upload-worker.ecommoda-dev.workers.dev', min: '2.39.0', label: 'رفع بوسطة' },
  // 🧵 ديفوهات — صفحة `Defect-Products.html` (v1.70.0). `1.0.0` = أول نسخة؛ مفيش نسخة أقدم منشورة، فالحارس بيمسك حالة واحدة:
  // الـ Worker ما اتنشرش أو الـ Promote ناقص. الواجهة معتمدة عليه بالكامل (`register_defect` · `set_status` · `get_defects*` · `get_image`…)،
  // وعلى `core.js` (`apiUpload`/`apiGetBlob`) لرفع وعرض الصور.
  // ⚠️ الخطوات اليدوية (أحمد): إنشاء الـ Worker باسم `defect-products-worker` · `WORKER_SECRET` = قيمة `warehouse_ops` + `CLIENT_ID`/`CLIENT_SECRET` → Promote.
  defects: { url: 'https://defect-products-worker.ecommoda-dev.workers.dev', min: '1.0.0', label: 'ديفوهات' },
};

const TOOL_VERSION = 'v1.110.0';                     // الهب كله — مصدر واحد (#24)
const LS_SECRET    = 'warehouse_ops_worker_secret';  // مفتاح مجموعة warehouse_ops (#39)
const SHOP_HANDLE  = '6c7e1a-53';

// ══════════════════════════════════════════════════════════════
// §SESSION — الهوية في sessionStorage (استثناء موثّق من بند ٥)
// ══════════════════════════════════════════════════════════════
//
// ⚠️ `sessionStorage` **مش** التخزين الدائم — بيموت مع قفل التاب، ولكل
//    تاب لوحده، ومابيديش أي صلاحية جديدة (`employee` بيتبعت من العميل في
//    كل كتابة **النهاردة كمان** — الـ Worker بيتحقق من السر مش من هوية
//    الموظف). ده استثناء موثّق من `ecommoda-html-builder` بند ٥، سببه إن
//    الهب متعدد الصفحات فالذاكرة مابتعيشش عبر التنقل.
//    راجع `CLAUDE.md` § الاستثناءان المعتمدان.
//
// ⚠️ كل قراءة/كتابة جوّه try/catch — المتصفح في وضع خاص أو بحظر التخزين
//    بيرمي على **مجرد الوصول**، والرمي ده كان هيمنع فتح الصفحة أصلاً.

const ECO_SESSION_KEY  = 'woc_session';       // الهوية
const ECO_CACHE_PRINT  = 'woc_queue_print';   // كاش طابور الطباعة
const ECO_CACHE_PACK   = 'woc_queue_pack';    // كاش طابور التغليف
const ECO_CACHE_BOSTA     = 'woc_queue_bosta';      // كاش طابور تسليمات بوسطة — رد `get_ready_to_ship` خام (v1.43.0)
const ECO_CACHE_OFFICE    = 'woc_queue_office';     // كاش طابور تسليمات المكتب — رد `get_ready_to_office` خام
const ECO_CACHE_WAREHOUSE = 'woc_queue_warehouse';  // كاش طابور استلام المرتجعات — رد `get_ready_to_warehouse` خام
const ECO_CACHE_EDITED = 'woc_queue_edited';  // كاش طابور «أوردرات معدّلة» + «تحويل بوسطة» — رد `get_ready_edited` خام (كاش واحد للتابين · v1.62.0)
const ECO_CACHE_RETURN_ITEMS = 'woc_queue_return_items';  // كاش دفتر القطع الراجعة — رد `get_return_items` خام (v1.51.0)
const ECO_CACHE_BOSTA_UPLOAD = 'woc_queue_bosta_upload';  // عدّادات «رفع بوسطة» التلاتة (شحن · استرجاع · استبدال) — ⛔ مش `ECO_CACHE_BOSTA` (ده كاش طابور تسليمات بوسطة)
const ECO_CACHE_RETURN_QUEUE = 'woc_queue_return_scanner';  // كاش طابور «راجع من بوسطة» — رد `get_ready_to_return` خام (v1.62.0)
const ECO_CACHE_DONE      = 'woc_done_';            // + مفتاح الطابور: عدّاد «خلص النهارده / أمس» (نفس عمر كاش الطابور)
const ECO_IDLE_KEY     = 'woc_last_activity';  // §IDLE — آخر نشاط (sessionStorage، لكل تاب لوحده)
const ECO_FOLD_KEY     = 'woc_home_fold';      // §FOLD — الأقسام المطوية في الرئيسية `{ secId: true }` (sessionStorage · طلب أحمد 25-10-2026)
const ECO_ORDER_KEY    = 'woc_home_order';     // §ORDER — ترتيب أقسام الرئيسية وأدواتها `{ secs, items }` (localStorage · تفضيل شاشة · طلب أحمد 27-10-2026 — مابيتمسحش مع الخروج ومفيش «رجّع الترتيب الأصلي»)
// 🔴 كاش **صفوف/سجل** الصفحات (مش عدّادات الرئيسية) — الصفحة بترسم منه لو أحدث من ١٠ دقايق بدل جلب جديد عند كل فتح.
//    فيه أسماء وتليفونات عملاء → بيتمسح مع الخروج (`clearKeys`).
const ECO_CACHE_UPLOAD_ROWS = { s1: 'woc_upload_rows_s1', return: 'woc_upload_rows_return', exchange: 'woc_upload_rows_exchange' };  // رد `get_orders`/`fetch_candidates` خام لكل وضع في «رفع بوسطة»
const ECO_CACHE_PRINT_LOGS  = 'woc_print_logs';    // رد `POST /logs` خام — سجل الطباعة (عدّاد «مرات الطباعة» وآخر طباعة)

// 🔴 إعداد الـ core لهب المخزن — الحقول دي هي كل اللي الـ core بيقراه عن الهب.
const ECO_HUB = {
  name: 'مركز عمليات المخزن',   // بيتكتب في عنوان تاب الصفحات المتطابقة بين الهبّين (Bosta-Orders-Upload.html)
  icon: '📦',                       // الأيقونة الافتراضية للهيدر
  // مفاتيح sessionStorage اللي بتتمسح مع الخروج (الجلسة وآخر نشاط بيتمسحوا في الـ core)
  clearKeys: [
    ECO_CACHE_PRINT, ECO_CACHE_PACK, ECO_CACHE_BOSTA, ECO_CACHE_OFFICE, ECO_CACHE_WAREHOUSE, ECO_CACHE_EDITED, ECO_CACHE_RETURN_ITEMS, ECO_CACHE_BOSTA_UPLOAD, ECO_CACHE_RETURN_QUEUE,
    ...Object.values(ECO_CACHE_UPLOAD_ROWS), ECO_CACHE_PRINT_LOGS,
    ...['print', 'pack', 'bosta'].map(k => ECO_CACHE_DONE + k),
  ],
  // صفحات المخزن بتعرّف `window.shellIsBusy` بنفسها — ماعدا `Bosta-Orders-Upload.html`: نسخة متطابقة بالبايت مع هب الشحن
  // فمابتعرّفهاش، وعلم الدفعة عندها (`uploadRunning`) بيتقرا بالاسم من هنا (`let` على مستوى السكربت بيتشاف في نفس النطاق).
  isBusy() {
    if (typeof uploadRunning !== 'undefined' && uploadRunning) return true;   // Bosta-Orders-Upload
    return false;
  },
  secretNote:  "السر المشترك لمجموعة <code>warehouse_ops</code> — قيمة واحدة لكل الـ Workers",
  workersNote: "order-printer-worker · orders-packing-checker-worker · order-item-remover-worker · order-sku-barcode-printer-worker · bosta-orders-shipped-scanner · bosta-orders-returned-scanner · package-transfer-to-office-worker · package-transfer-to-warehouse-worker · inventory-audit-updater-worker · bosta-orders-upload-worker · defect-products-worker",
};
