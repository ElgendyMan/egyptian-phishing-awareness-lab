import { PageHeader } from "@/components/PageHeader";
import { EmptyPanel } from "@/components/EmptyPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { Activity, AlertCircle, BellRing, CheckCheck, Clock3, EyeOff, Gauge, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const riskStyle = {
  high: "bg-rose-100 text-rose-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-emerald-100 text-emerald-700",
  unrated: "bg-slate-100 text-slate-600",
} as const;

const riskLabel = { high: "مخاطرة مرتفعة", medium: "تحتاج متابعة", low: "مستوى مطمئن", unrated: "بانتظار بيانات" } as const;

export default function Automation() {
  const utils = trpc.useUtils();
  const overview = trpc.awareness.automation.overview.useQuery();
  const refresh = trpc.awareness.automation.refreshLifecycle.useMutation({
    onSuccess: result => {
      toast.success(result.archived ? `تمت أرشفة ${result.archived} حملة منتهية.` : "لا توجد حملات منتهية تحتاج أرشفة.");
      utils.awareness.automation.overview.invalidate();
      utils.awareness.campaigns.list.invalidate();
      utils.awareness.dashboard.invalidate();
    },
    onError: error => toast.error(error.message || "تعذر تحديث دورة حياة الحملات."),
  });
  const readNotification = trpc.awareness.automation.markNotificationRead.useMutation({
    onSuccess: () => utils.awareness.automation.overview.invalidate(),
    onError: error => toast.error(error.message || "تعذر تحديث التنبيه."),
  });

  if (overview.isError) return <div className="page-shell"><PageHeader eyebrow="الأتمتة والحوكمة" title="مركز التشغيل الآمن" description="مراقبة مجمّعة للحملات وضوابط الخصوصية والأرشفة الذاتية دون أي تتبع شخصي." /><EmptyPanel icon={<AlertCircle className="h-5 w-5" />} title="تعذر تحميل مركز الأتمتة" description={overview.error.message || "تحقق من اتصال قاعدة البيانات ثم حدّث الصفحة."} /></div>;

  const health = overview.data?.health;
  const healthCards = [
    { label: "حماية البيانات", value: health?.privacyGuard ? "فعّالة" : "تحتاج مراجعة", icon: ShieldCheck, tone: "text-emerald-700 bg-emerald-50" },
    { label: "جمع بيانات اعتماد", value: health?.credentialCapture ? "مفعل" : "محظور", icon: EyeOff, tone: "text-teal-700 bg-teal-50" },
    { label: "حملات نشطة", value: health?.activeCampaigns ?? 0, icon: Activity, tone: "text-sky-700 bg-sky-50" },
    { label: "انتهاءات غير معالجة", value: health?.unattendedExpiries ?? 0, icon: Clock3, tone: "text-amber-700 bg-amber-50" },
  ];

  return <div className="page-shell">
    <PageHeader eyebrow="الأتمتة والحوكمة" title="مركز التشغيل الآمن" description="الأرشفة تعمل تلقائياً عند انتهاء نافذة الوصول وأثناء كل زيارة تدريبية أو مراجعة إدارية، من غير عمليات خلفية دائمة." action={<Button variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending} className="border-teal-200 text-teal-800 hover:bg-teal-50"><RefreshCw className={`ml-2 h-4 w-4 ${refresh.isPending ? "animate-spin" : ""}`} />تحديث الضوابط</Button>} />

    {overview.isLoading ? <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map(item => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}</div> : <>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{healthCards.map(item => { const Icon = item.icon; return <Card key={item.label} className="border-slate-100 shadow-sm"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-slate-500">{item.label}</p><p className="mt-2 text-2xl font-black text-slate-950">{item.value}</p></div><div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.tone}`}><Icon className="h-5 w-5" /></div></CardContent></Card>; })}</section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <Card className="border-slate-100 shadow-sm"><CardContent className="p-5 md:p-6"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Gauge className="h-5 w-5" /></div><div><h2 className="font-black text-slate-950">مقارنة نضج الوعي</h2><p className="mt-1 text-sm text-slate-500">نتائج مجمّعة لتوجيه التدريب، وليست تصنيفاً لأفراد.</p></div></div><div className="mt-5 space-y-3">{overview.data?.campaignInsights.map(item => <div key={item.campaignId} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-slate-900">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.recommendation}</p></div><Badge className={riskStyle[item.riskLevel]}>{riskLabel[item.riskLevel]}</Badge></div><div className="mt-4 grid grid-cols-2 gap-3"><div><div className="flex justify-between text-xs text-slate-500"><span>نضج الوعي</span><span>{item.maturityScore}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-teal-600" style={{ width: `${item.maturityScore}%` }} /></div></div><div><div className="flex justify-between text-xs text-slate-500"><span>مخاطرة الحملة</span><span>{item.riskScore}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-rose-500" style={{ width: `${item.riskScore}%` }} /></div></div></div><div className="mt-3 flex flex-wrap gap-2 text-xs">{Object.entries(item.governance).filter(([key]) => key !== "ready").map(([key, value]) => <span key={key} className={`rounded-full px-2 py-1 ${value ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>{value ? "✓" : "!"} {key === "authorization" ? "تفويض" : key === "scope" ? "نطاق" : key === "privacy" ? "خصوصية" : key === "approvalReference" ? "مرجع" : "صلاحية"}</span>)}</div></div>)}{!overview.data?.campaignInsights.length ? <EmptyPanel icon={<Gauge className="h-5 w-5" />} title="لا توجد حملات للقياس" description="أنشئ حملة مصرح بها لتظهر مؤشرات النضج والتوصيات." /> : null}</div></CardContent></Card>
        <Card className="border-slate-100 shadow-sm"><CardContent className="p-5 md:p-6"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><BellRing className="h-5 w-5" /></div><div><h2 className="font-black text-slate-950">تنبيهات الإدارة</h2><p className="mt-1 text-sm text-slate-500">تنبيهات تشغيلية مجمّعة فقط.</p></div></div><div className="mt-5 space-y-3">{overview.data?.notifications.map(notification => <div key={notification.id} className="rounded-xl border border-slate-100 p-3"><div className="flex gap-2"><TriangleAlert className={`mt-0.5 h-4 w-4 shrink-0 ${notification.severity === "warning" ? "text-amber-600" : notification.severity === "critical" ? "text-rose-600" : "text-teal-600"}`} /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-800">{notification.title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{notification.description}</p></div><Button size="sm" variant="ghost" onClick={() => readNotification.mutate({ notificationId: notification.id })} aria-label="تحديد التنبيه كمقروء"><CheckCheck className="h-4 w-4" /></Button></div></div>)}{!overview.data?.notifications.length ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">لا توجد تنبيهات غير مقروءة الآن.</p> : null}</div></CardContent></Card>
      </section>

      <section className="mt-6"><Card className="border-slate-100 shadow-sm"><CardContent className="p-5 md:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-black text-slate-950">اتجاهات الوعي عبر الوقت</h2><p className="mt-1 text-sm text-slate-500">تجميع يومي مجهّل للنقر والإبلاغ والنضج خلال آخر ١٤ يوماً؛ لا توجد أي هوية مشارك.</p></div><Badge className="bg-teal-50 text-teal-700">تجميع آمن</Badge></div>{overview.data?.dailyTrend.length ? <div className="mt-5 h-72" dir="ltr"><ResponsiveContainer width="100%" height="100%"><AreaChart data={overview.data.dailyTrend} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}><defs><linearGradient id="clickArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25}/><stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/></linearGradient><linearGradient id="reportArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0d9488" stopOpacity={0.25}/><stop offset="95%" stopColor="#0d9488" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false}/><XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={value => String(value).slice(5)} axisLine={false} tickLine={false}/><YAxis domain={[0, 100]} tick={{ fontSize: 11 }} axisLine={false} tickLine={false}/><Tooltip formatter={(value: number, name: string) => [`${value}%`, name]} labelFormatter={label => `اليوم: ${label}`}/><Legend/><Area type="monotone" dataKey="clickRate" name="معدل النقر" stroke="#f43f5e" strokeWidth={2} fill="url(#clickArea)"/><Area type="monotone" dataKey="reportRate" name="معدل الإبلاغ" stroke="#0d9488" strokeWidth={2} fill="url(#reportArea)"/><Area type="monotone" dataKey="maturityScore" name="نضج الوعي" stroke="#2563eb" strokeWidth={2} fill="transparent"/></AreaChart></ResponsiveContainer></div> : <EmptyPanel icon={<Activity className="h-5 w-5" />} title="لا توجد اتجاهات زمنية بعد" description="تظهر الاتجاهات المجهّلة بمجرد تسجيل أحداث تدريبية داخل حملة نشطة." />}</CardContent></Card></section>

      <section className="mt-6"><Card className="border-slate-100 shadow-sm"><CardContent className="p-5 md:p-6"><h2 className="font-black text-slate-950">سجل التدقيق الإداري</h2><p className="mt-1 text-sm text-slate-500">يحفظ الإجراء والوقت فقط؛ لا يحفظ أي هوية للمشاركين أو بيانات شبكة.</p><div className="mt-4 divide-y divide-slate-100">{overview.data?.audits.map(item => <div key={item.id} className="flex items-center justify-between gap-4 py-3"><div><p className="text-sm font-bold text-slate-800">{item.action === "campaign_created" ? "إنشاء حملة" : item.action === "campaign_activated" ? "تفعيل حملة" : item.action === "campaign_archived" ? "أرشفة تلقائية" : "قراءة تنبيه"}</p><p className="mt-1 text-xs text-slate-500">{item.details ?? "إجراء إداري مسجل"}</p></div><span className="whitespace-nowrap text-xs text-slate-400">{new Date(item.createdAt).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })}</span></div>)}{!overview.data?.audits.length ? <p className="py-5 text-sm text-slate-500">لا يوجد سجل تدقيق بعد.</p> : null}</div></CardContent></Card></section>
    </>}
  </div>;
}
