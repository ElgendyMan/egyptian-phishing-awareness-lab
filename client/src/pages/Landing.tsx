import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BarChart3, Check, GraduationCap, LockKeyhole, QrCode, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { Link } from "wouter";

const features = [
  { icon: GraduationCap, title: "تدريب عملي", text: "محاكاة آمنة، تحليل روابط محلي، واختبار قصير يغيّر التوصية تلقائياً." },
  { icon: BarChart3, title: "قياس جاهزية الفرق", text: "مؤشرات مجمّعة وتقارير قابلة للطباعة والتصدير تساعد المدير يحدد الأولوية." },
  { icon: QrCode, title: "دعوة بدون تعقيد", text: "رموز انضمام قابلة للإلغاء والانتهاء مع QR لبدء التدريب من الهاتف." },
];

const proofPoints = ["لا نطلب كلمات مرور أو رموز تحقق", "لا نفتح الروابط ولا نرسل رسائل حقيقية", "لا تظهر نتائج الأفراد للمدير", "تقدم المتدرب محفوظ بحسابه"];

export default function Landing() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f5fbfb] text-slate-900" dir="rtl">
      <header className="border-b border-teal-100/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 font-black tracking-tight text-slate-950">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-lg shadow-teal-700/20"><ShieldCheck className="h-5 w-5" /></span>
            <span>Egyptian Phishing Awareness Lab</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/lab"><Button variant="ghost" className="hidden font-bold text-slate-600 sm:inline-flex">جرّب المختبر</Button></Link>
            <Link href="/dashboard"><Button className="bg-slate-950 font-bold hover:bg-slate-800">دخول الإدارة</Button></Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-slate-950 px-4 py-14 text-white sm:px-6 sm:py-20">
        <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="absolute -bottom-28 right-1/3 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <Badge className="border-0 bg-teal-400/15 px-3 py-1 text-teal-200 hover:bg-teal-400/15"><Sparkles className="ml-2 h-3.5 w-3.5" />جاهز لأول Demo مؤسسي</Badge>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.18] sm:text-6xl">حوّل التوعية بالتصيد من محاضرة إلى <span className="text-teal-300">سلوك قابل للقياس.</span></h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">منصة عربية آمنة للشركات والمدارس: يتدرب الفريق داخل مختبر غير قابل للإرسال، ثم يرى المدير جاهزية مجمعة وتقارير واضحة بدون كشف نتائج الأفراد.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/lab"><Button size="lg" className="bg-teal-400 font-black text-slate-950 hover:bg-teal-300">ابدأ Demo المختبر<ArrowLeft className="mr-2 h-4 w-4" /></Button></Link>
              <Link href="/dashboard"><Button size="lg" variant="outline" className="border-white/20 bg-white/5 font-bold text-white hover:bg-white/10 hover:text-white">افتح لوحة الإدارة</Button></Link>
            </div>
            <p className="mt-5 text-xs text-slate-400">تجربة أولية لفريق واحد — بدون بوابة دفع وبدون التزام.</p>
          </div>
          <div className="rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl backdrop-blur sm:p-7">
            <div className="flex items-center justify-between"><div><p className="text-sm font-bold text-teal-200">رحلة العميل خلال دقائق</p><p className="mt-1 text-xs text-slate-400">من أول دعوة إلى أول تقرير</p></div><UsersRound className="h-6 w-6 text-teal-300" /></div>
            <div className="mt-6 space-y-4">
              {["أنشئ فريقاً وأصدر رمز دعوة", "المتدرب يدخل المختبر ويحفظ تقدمه", "المدير يرى الاتجاهات ويطبع التقرير"].map((step, index) => <div key={step} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-400 font-black text-slate-950">{index + 1}</span><p className="text-sm font-bold text-slate-100">{step}</p></div>)}
            </div>
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-teal-300/20 bg-teal-300/10 p-4"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-teal-200" /><p className="text-xs leading-6 text-teal-100">الخصوصية افتراضية: لوحة الإدارة تعرض مؤشرات الفريق فقط بعد حد أدنى من المتدربين ذوي التقدم المحفوظ.</p></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18">
        <div className="max-w-2xl"><p className="text-sm font-black text-teal-700">مصمم للاستخدام الفعلي</p><h2 className="mt-2 text-3xl font-black text-slate-950 sm:text-4xl">كل ما يحتاجه أول برنامج توعية قابل للبيع.</h2><p className="mt-4 text-sm leading-7 text-slate-600">بدل ما تبيع محتوى نظري فقط، اعرض رحلة تدريب وقياس يمكن تكرارها مع كل فريق وعميل.</p></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">{features.map(feature => { const Icon = feature.icon; return <article key={feature.title} className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><Icon className="h-5 w-5" /></span><h3 className="mt-5 text-lg font-black text-slate-950">{feature.title}</h3><p className="mt-2 text-sm leading-7 text-slate-500">{feature.text}</p></article>; })}</div>
      </section>

      <section className="border-y border-slate-200/80 bg-white px-4 py-14 sm:px-6">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <div><p className="text-sm font-black text-violet-700">ضوابط بناء الثقة</p><h2 className="mt-2 text-3xl font-black text-slate-950">تدريب دفاعي، مش أداة جمع بيانات.</h2><p className="mt-4 text-sm leading-7 text-slate-600">المنصة مصممة لتعليم التوقف والتحقق والإبلاغ، مع فصل واضح بين تجربة المتدرب ومؤشرات الإدارة.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">{proofPoints.map(point => <div key={point} className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4"><Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><p className="text-sm font-bold leading-6 text-slate-700">{point}</p></div>)}</div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><div className="text-center"><p className="text-sm font-black text-teal-700">حدود تشغيل واضحة</p><h2 className="mt-2 text-3xl font-black text-slate-950">ابدأ صغيراً، ثم وسّع مع أول عميل.</h2></div><div className="mx-auto mt-8 grid max-w-4xl gap-4 md:grid-cols-2"><article className="rounded-3xl border-2 border-teal-200 bg-white p-6 shadow-sm"><Badge className="border-0 bg-teal-100 text-teal-800 hover:bg-teal-100">Free Trial</Badge><h3 className="mt-4 text-2xl font-black text-slate-950">فريق واحد</h3><p className="mt-2 text-sm text-slate-500">للـDemo والتجربة الأولية مع عميل محتمل.</p><ul className="mt-5 space-y-3 text-sm text-slate-700">{["حتى 10 متدربين", "مختبر التدريب كامل", "رمزان نشطان", "تقرير فريق أساسي"].map(item => <li key={item} className="flex gap-2"><Check className="h-4 w-4 text-teal-700" />{item}</li>)}</ul></article><article className="rounded-3xl border border-slate-200 bg-slate-950 p-6 text-white shadow-xl"><Badge className="border-0 bg-teal-400 text-slate-950 hover:bg-teal-400">Pro للشركات</Badge><h3 className="mt-4 text-2xl font-black">عدة فرق وتقارير متقدمة</h3><p className="mt-2 text-sm text-slate-300">تُفعّل من إعداد الخادم بعد الاتفاق التجاري، بدون ربط دفع في الـMVP.</p><ul className="mt-5 space-y-3 text-sm text-slate-200">{["حتى 20 فريقاً", "حتى 500 متدرب لكل فريق", "تقارير زمنية وCSV والطباعة", "سجل تدقيق ورموز متعددة"].map(item => <li key={item} className="flex gap-2"><Check className="h-4 w-4 text-teal-300" />{item}</li>)}</ul></article></div></section>

      <footer className="border-t border-slate-200 bg-white px-4 py-8 sm:px-6"><div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-center text-xs leading-6 text-slate-500 sm:flex-row sm:text-right"><span>Egyptian Phishing Awareness Lab — توعية عملية وقياس يحترم الخصوصية.</span><Link href="/lab" className="font-bold text-teal-700 hover:text-teal-800">ابدأ المختبر الآن ←</Link></div></footer>
    </main>
  );
}
