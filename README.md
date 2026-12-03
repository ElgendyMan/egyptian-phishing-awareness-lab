# Egyptian Phishing Awareness Lab

منصة تدريب عربية آمنة للتوعية بالتصيد الإلكتروني وقياس جاهزية الفرق. المنتج موجّه للشركات والمدارس وفرق العمل التي تريد تدريباً عملياً وتقارير إدارية قابلة للعرض بدون كشف نتائج الأفراد.

## القيمة التجارية

- مختبر متدرب تفاعلي: صندوق وارد تدريبي، تحليل روابط محلي، اختبار بملاحظات فورية، توصيات تلقائية ومسار استجابة.
- حفظ دائم للتقدم والإنجازات بعد تسجيل الدخول.
- انضمام ذاتي للفريق عبر رمز آمن قابل للإلغاء والانتهاء، مع QR محلي للهاتف.
- لوحة مدير تعرض مؤشرات مجمعة فقط بعد بلوغ حد الخصوصية، مع فلاتر وفرز وتقارير زمنية وCSV والطباعة.
- سجل تدقيق تشغيلي غير حساس لعمليات رموز الدعوة.

## تشغيل محلي

المتطلبات: Node.js 20+، pnpm، وقاعدة MySQL/TiDB متوافقة مع Drizzle.

```bash
pnpm install
# أنشئ .env محلياً وضع القيم المطلوبة من قسم إعدادات البيئة
pnpm db:push
pnpm dev
```

الأوامر الأساسية:

```bash
pnpm check   # TypeScript
pnpm test    # Vitest
pnpm build   # Vite + server bundle
pnpm start   # تشغيل نسخة الإنتاج بعد build
```

## رحلة الـDemo

1. افتح `/` لعرض Landing التجارية المختصرة.
2. افتح `/lab` لتجربة المختبر. تسجيل الدخول مطلوب لحفظ التقدم بشكل دائم.
3. بعد الدخول، استخدم `/dashboard` للوصول إلى لوحة الإدارة. عمليات الفرق والرموز محمية بصلاحية المدير.
4. من **جاهزية الفرق** أنشئ فريقاً وأصدر رمز انضمام.
5. افتح `/join-team?code=...` أو استخدم QR من لوحة الإدارة بحساب متدرب.
6. أكمل التدريب من `/lab`، ثم راجع المؤشرات المجمعة والتقرير من لوحة المدير.

> الـDemo الحالي دفاعي بالكامل: لا توجد رسائل حقيقية، ولا فتح روابط، ولا جمع كلمات مرور أو رموز تحقق، ولا عرض لدرجات الأفراد.

## الخطط والـFeature Gates

لا توجد بوابة دفع في هذه النسخة. الخطة الافتراضية هي `Free Trial` بحدود آمنة:

- فريق واحد.
- حتى 10 متدربين لكل فريق.
- رمزان نشطان لكل فريق.
- تقرير فريق أساسي.

خطة `Pro` مجهزة للشركات:

- حتى 20 فريقاً.
- حتى 500 متدرب لكل فريق.
- تقارير زمنية وCSV والطباعة وسجل التدقيق والرموز المتعددة.

لتفعيل Pro في بيئة تشغيل خاصة، اضبط متغير الخادم:

```bash
TRAINING_PLAN=pro
```

يتم فرض الحدود على الخادم، وليس في الواجهة فقط. تغيير الخطة لا ينشئ اشتراكاً أو عملية دفع؛ هو مفتاح تشغيل مؤقت إلى أن يتم ربط نظام الفوترة لاحقاً.

## إعدادات البيئة

يحتاج التطبيق إلى إعدادات القالب المعتادة للمصادقة وقاعدة البيانات مثل `DATABASE_URL` و`JWT_SECRET` و`VITE_APP_ID` و`OAUTH_SERVER_URL` و`OWNER_OPEN_ID`. لا تضع هذه القيم في Git؛ استخدم أسرار بيئة WebDev أو مدير أسرار النشر. `TRAINING_PLAN` اختياري ويعود تلقائياً إلى `free_trial`.

## الخصوصية والأمان

- كل إجراءات الإدارة الحساسة خلف `adminProcedure`.
- نتائج الفريق لا تظهر للمقارنة قبل وجود ثلاثة متدربين ذوي تقدم محفوظ على الأقل.
- سجل التدقيق يحفظ نوع العملية والمعرفات التشغيلية فقط؛ لا يحفظ قيمة رمز الدعوة أو IP أو الجهاز.
- تحليل الروابط داخل المختبر محلي وغير متصل بخدمة خارجية.
- CSV يحيّد الخلايا التي قد تُفسّر كـSpreadsheet Formula.
- رموز الدعوة محدودة الصلاحية والاستخدام وقابلة للإلغاء، والانضمام الذاتي ذري عند تحديث عدد الاستخدامات.

## قاعدة البيانات والترحيلات

المخطط موجود في `drizzle/schema.ts`، وملفات الترحيل في `drizzle/`. نفّذ `pnpm db:push` فقط على بيئة تملك قاعدة بياناتها وتراجع التغييرات قبل التطبيق.

## حالة الـMVP والـBacklog

### داخل الـMVP

المصادقة، إنشاء الفرق، الدعوات الآمنة، المختبر، الحفظ الدائم، لوحة المؤشرات المجمعة، QR، سجل التدقيق، التقارير، التصفية، Free Trial/Pro gates، وتجربة الهاتف.

### خارج النطاق حالياً

بوابة الدفع، الفوترة التلقائية، إرسال حملات بريدية حقيقية، جمع بيانات اعتماد، نتائج فردية، SSO المؤسسي، وتطبيق الهاتف الأصلي. هذه عناصر Backlog وليست وعوداً في الـDemo الحالي.

## الاختبارات

تغطي اختبارات Vitest منطق التدريب وتحليل الروابط والخصوصية والصلاحيات والرموز والتقارير والنطاقات الزمنية وحدود الخطط. قبل أي نشر شغّل:

```bash
pnpm check && pnpm test && pnpm build
```

---

# English

Egyptian Phishing Awareness Lab is a defensive Arabic-first security-awareness product for companies, schools, and working teams. It combines a safe learner lab, persistent progress, team readiness aggregates, secure self-join codes, QR invitations, audit logs, and printable/CSV reports.

## MVP flow

1. Open `/` for the public product landing page.
2. Open `/lab` and sign in to persist learner progress.
3. Open `/dashboard` as an administrator.
4. Create a team, issue a bounded invitation code, and share `/join-team?code=...` or its local QR code.
5. Let learners complete the lab, then review privacy-preserving team aggregates and reports.

The lab never sends real messages, opens links, captures passwords, or exposes individual scores to administrators.

## Plans without payments

The default server plan is `free_trial`: one team, up to 10 learners per team, two active join codes per team, and a basic team report. `pro` is prepared as a server-side feature gate: up to 20 teams, 500 learners per team, and advanced reporting. Enable it in a private deployment with `TRAINING_PLAN=pro`. This does not process payments or create subscriptions.

## Development

```bash
pnpm install
pnpm db:push
pnpm dev
pnpm check
pnpm test
pnpm build
```

Keep all OAuth, database, JWT, storage, and plan configuration values in environment secrets. Do not commit `.env` files or production credentials.

## Security and privacy

Admin procedures are protected server-side. Team comparisons require at least three learners with saved progress. Audit logs store operational identifiers and event types only. Invitation codes are revocable, expiring, and usage-bounded. URL analysis is local-only, and CSV exports are protected against spreadsheet formula injection.

## Backlog

Payments, automated billing, real email campaigns, credential collection, individual-level reporting, enterprise SSO, and a native mobile app are intentionally out of scope for this MVP.
