# تحديث مهارة `ecommoda-order-lifecycle` — السماح بانتقال `Confirmed + Edit → Pending Edit`

**التاريخ:** 10-12-2026 · **القرار:** أحمد · **المصدر:** بلاغ الأوردر `#69709` (أداة حذف منتج من الأوردر)
**أثر التغيير (حسب `ecommoda-skill-versioning`):** 🔴 **كاسر للجدول** — بيوسّع جدول الانتقالات الرسمي. يترفع إصدار المهارة (الحالي v1.15.0) ويتسجّل في `references/CHANGELOG.md`.

## ١) إيه اللي حصل

- أحمد حذف بند من أوردر `#69709` عبر `Order-Item-Remover`. الأوردر كانت حالته `Confirmed + Edit` لحظة الحذف (أوردر اتعدّل قبل الشحن).
- الأداة بتكتب `custom.manual_status = Pending Edit` على كل حذف **بشرط** إن الحالة الحالية في `{Confirmed, Ready, Pending Edit}` (مطابقة لجدول `state-machines.md` §1.4).
- `Confirmed + Edit` مش في القايمة، فالأداة: حذفت البند ✅، كتبت `cancel_manual_reason` ✅، **خطّت الحالة** ⚠️ وعرضت نافذة تحذير «الحالة/السبب لم يُحدَّثا».
- أحمد ضبط `Pending Edit` يدويًا من شوبيفاي بعدها.

## ٢) القرار

إضافة **`Confirmed + Edit`** كمصدر مسموح لانتقال `Pending Edit`. المنطق التشغيلي: أوردر اتعدّل (`Confirmed + Edit`) وبعدين اتكتشف إن بند مش متوفر وقت التجهيز → ده بالظبط معنى `Pending Edit` («بند اتلقى غير متوفر وقت الـ picking/packing»).

## ٣) التعديلات المطلوبة في المهارة

### `references/state-machines.md`

1. **جدول الانتقالات (السطر ~72)**:
   ```
   قبل:  | `Confirmed + Edit` | `Ready` · `Cancelled` |
   بعد:  | `Confirmed + Edit` | `Ready` · `Pending Edit` · `Cancelled` |
   ```
2. **السطر ~73** (`Pending Edit` → `Confirmed + Edit` · `Ready` · `Cancelled`): بيفضل زي ما هو. النتيجة إن الاتجاهين `Confirmed + Edit ⇄ Pending Edit` بقوا مسموحين — راجع النقطة ٤.
3. **§1.4 (الصفوف المؤكَّدة مباشرة / «inferred, ask Ahmed»)**: سجّل الانتقال الجديد كـ **مؤكَّد من أحمد 10-12-2026** مع رقم البلاغ `#69709`، مش كـ inferred.
4. **السطر ~21 (وصف `Confirmed + Edit`)** — ضيف: «ممكن يتحوّل لـ `Pending Edit` لو اتلقى بند غير متوفر بعد التعديل».

### `references/CHANGELOG.md`
بند جديد بتصنيف **كاسر** (الأدوات اللي بتتحقق من الجدول لازم تتزامن)، بصيغة نظام `ecommoda-skill-versioning`.

### `SKILL.md` (Step 2 / Rule 10)
مفيش تغيير في النص، بس رقم الإصدار في الهيدر يتحدّث. راجع إن Rule 10 (التحقق من الانتقال قبل أي كتابة) فاضلة ثابتة.

## ٤) نقاط محتاجة قرار أو مراجعة في جلسة المهارة

- **الاتجاه المعاكس:** `Pending Edit → Confirmed + Edit` مسموح أصلًا. بعد التعديل الاتنين بيبقوا في دايرة (`Confirmed + Edit ⇄ Pending Edit`). تأكد إن ده مقصود ومفيش حلقة تشغيلية.
- **باقي الـ Workers اللي بتتحقق من نفس الجدول:** `Order-Status-Updater` (الـ `ALLOWED_TRANSITIONS_S1` عنده). **لم يتم تعديله في هذه التمريرة.** يعني حاليًا لو موظف حاول يحوّل `Confirmed + Edit → Pending Edit` من أداة تحديث الحالة، هيترفض، بينما أداة الحذف بتسمح. لازم يتقرر: نوحّدهم (الأفضل) ولا نخلّي الاستثناء في أداة الحذف بس؟
- **بصمة المهارات** في `CLAUDE.md` بتاع كل أداة بتتحدّث لإصدار المهارة الجديد بعد الرفع.

## ٥) اللي اتنفّذ فعليًا في الأدوات (للمرجع)

| الريبو | الملف | التعديل |
|---|---|---|
| `Order-Item-Remover` | `index.js` | `S1_VALID_SOURCES_FOR_PENDING_EDIT` بقت `{Confirmed, Confirmed + Edit, Ready, Pending Edit}` · `WORKER_VERSION` → `1.7.1` · CHANGELOG في الهيدر |
| `Order-Item-Remover` | `CLAUDE.md` | الإصدار `v1.7.1` + وصف الشرط الجديد |
| `Warehouse-Operations-Center` | `Order-Item-Remover.html` | نصوص «عن الأداة» فقط (صفر تغيير سلوك) |
| `Warehouse-Operations-Center` | `CLAUDE.md` | قسم «تعديل 10-12-2026» |

- 🔴 **Promote لـ `order-item-remover-worker` v1.7.1 مطلوب** عشان السلوك الجديد يشتغل.
- `MIN_WORKER_VERSION` (`remover.min`) **ما اترفعش** (`1.7.0`): على Worker أقدم السلوك القديم بيفضل (تحذير معلن، مش فشل صامت).
- ⚠️ نافذة التحذير في الواجهة لسه بتقول «الحالة/السبب لم يُحدَّثا» حتى لما السبب اتكتب والحالة بس اللي اتخطّت — صياغة محتاجة تحسين منفصل (خيار ١ من النقاش).

## ٦) كيفية التحقق بعد الـ Promote

اعمل حذف على أوردر تجريبي حالته `Confirmed + Edit` ← المتوقع: توست أخضر، `manual_status = Pending Edit`، وصف «تحديث الحالة إلى Pending Edit» في `actions`، وصف في D1 تحت `metafields_change/update` بـ `previousValue = Confirmed + Edit`.
