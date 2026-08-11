import { EmptyPanel } from "@/components/EmptyPanel";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { AlertCircle, BarChart3, CheckCircle2, Download, Eye, Flag, MousePointerClick, PieChart, ShieldQuestion } from "lucide-react";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart as RechartPie, ResponsiveContainer, Tooltip } from "recharts";
import { toast } from "sonner";

const colors = ["#0f766e", "#f43f5e", "#f59e0b"];

export default function Reports() {
  const campaigns = trpc.awareness.campaigns.list.useQuery();
  const [campaignId, setCampaignId] = useState<number | null>(null);
  const selectedId = campaignId ?? campaigns.data?.[0]?.id ?? null;
  const report = trpc.awareness.reports.byCampaign.useQuery({ campaignId: selectedId ?? 0 }, { enabled: Boolean(selectedId) });
  const metrics = report.data?.metrics;
  const chartData = useMemo(() => [
    { name: "فتح الرابط", value: metrics?.opened ?? 0 },
    { name: "نقر", value: metrics?.clicked ?? 0 },
    { name: "إبلاغ", value: metrics?.reported ?? 0 },
  ], [metrics]);
  const cards = [
    { label: "المُعيّنون", value: metrics?.assigned ?? 0, icon: BarChart3, tone: "text-sky-700 bg-sky-50" },
    { label: "معدل النقر", value: `${metrics?.clickRate ?? 0}%`, icon: MousePointerClick, tone: "text-rose-700 bg-rose-50" },
    { label: "معدل الإبلاغ", value: `${metrics?.reportRate ?? 0}%`, icon: Flag, tone: "text-emerald-700 bg-emerald-50" },
  ];
  const exportAnonymizedCsv = () => {
    const rows = report.data?.individualResults ?? [];
    const header = "المعرف_التدريبي,فتح,نقر,إبلاغ";
    const body = rows.map(row => [row.pseudonym, row.opened ? "نعم" : "لا", row.clicked ? "نعم" : "لا", row.reported ? "نعم" : "لا"].join(","));
    const blob = new Blob([[header, ...body].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `awareness-report-${selectedId ?? "campaign"}-anonymized.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("تم تصدير التقرير المجهّل بصيغة CSV.");
  };

  if (campaigns.isError) return <div className="page-shell"><PageHeader eyebrow="التقارير والتحليل" title="إشارات مفيدة بلا كشف هوية" description="يعرض هذا التقرير معرّفاً تدريبياً عشوائياً فقط. لا تظهر أسماء أو رسائل بريد أو عناوين شبكة أو بيانات حساسة." /><EmptyPanel icon={<AlertCircle className="h-5 w-5" />} title="تعذر تحميل قائمة الحملات" description={campaigns.error.message || "تحقق من اتصال قاعدة البيانات ثم حدّث الصفحة."} /></div>;

  return <div className="page-shell"><PageHeader eyebrow="التقارير والتحليل" title="إشارات مفيدة بلا كشف هوية" description="يعرض هذا التقرير معرّفاً تدريبياً عشوائياً فقط. لا تظهر أسماء أو رسائل بريد أو عناوين شبكة أو بيانات حساسة." />
    {!campaigns.isLoading && !(campaigns.data?.length) ? <EmptyPanel icon={<PieChart className="h-5 w-5" />} title="التقرير ينتظر أول حملة" description="أنشئ مجموعة وحملة تدريبية لتظهر المقاييس والنتائج الفردية المجهّلة هنا." /> : <>
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><ShieldQuestion className="h-5 w-5" /></div><div><p className="font-bold text-slate-800">اختر حملة للتحليل</p><p className="text-xs text-slate-500">جميع المؤشرات آنية ومجهّلة.</p></div></div><select value={selectedId ?? ""} onChange={event => setCampaignId(Number(event.target.value))} className="field-select max-w-sm">{(campaigns.data ?? []).map(campaign => <option key={campaign.id} value={campaign.id}>{campaign.title}</option>)}</select></div>
      {report.isLoading ? <section className="space-y-6" aria-label="جارٍ تحميل التقرير"><div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map(item => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}</div><div className="grid gap-6 xl:grid-cols-[0.9fr_1.35fr]"><div className="h-80 animate-pulse rounded-2xl bg-slate-100" /><div className="h-80 animate-pulse rounded-2xl bg-slate-100" /></div></section> : report.isError ? <EmptyPanel icon={<AlertCircle className="h-5 w-5" />} title="تعذر تحميل تقرير الحملة" description={report.error.message || "جرّب اختيار حملة أخرى أو حدّث الصفحة."} /> : <><section className="grid gap-4 md:grid-cols-3">{cards.map(card => { const Icon = card.icon; return <Card key={card.label} className="border-slate-100 shadow-sm"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-slate-500">{card.label}</p><p className="mt-2 text-3xl font-black text-slate-950">{card.value}</p></div><div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${card.tone}`}><Icon className="h-5 w-5" /></div></CardContent></Card>; })}</section>
      <section className="mt-6 grid gap-6 xl:grid-cols-[0.9fr_1.35fr]"><Card className="border-slate-100 shadow-sm"><CardContent className="p-5 md:p-6"><h2 className="text-lg font-black text-slate-950">توزيع الاستجابات</h2><p className="mt-1 text-sm text-slate-500">كل قيمة تمثل حدثاً فريداً لكل مشارك.</p><div className="mt-4 h-64" dir="ltr"><ResponsiveContainer width="100%" height="100%"><RechartPie><Pie data={chartData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={4}>{chartData.map((entry, index) => <Cell key={entry.name} fill={colors[index]} />)}</Pie><Tooltip /></RechartPie></ResponsiveContainer></div><div className="grid grid-cols-3 gap-2 text-center">{chartData.map((item, index) => <div key={item.name}><span className="mx-auto block h-2 w-2 rounded-full" style={{ backgroundColor: colors[index] }} /><p className="mt-1 text-xs text-slate-500">{item.name}</p><p className="font-bold text-slate-800">{item.value}</p></div>)}</div></CardContent></Card>
        <Card className="border-slate-100 shadow-sm"><CardContent className="p-0"><div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5 md:p-6"><div><h2 className="text-lg font-black text-slate-950">نتائج فردية مجهّلة</h2><p className="mt-1 text-sm text-slate-500">لا يمكن استرجاع هوية الشخص من هذا الجدول.</p></div><div className="flex items-center gap-2"><Badge className="bg-teal-100 text-teal-800 hover:bg-teal-100">خصوصية محفوظة</Badge><Button size="sm" variant="outline" onClick={exportAnonymizedCsv} disabled={!report.data?.individualResults.length}><Download className="ml-2 h-4 w-4" />CSV</Button></div></div>{report.isLoading ? <div className="h-52 animate-pulse bg-slate-50" /> : <div className="overflow-x-auto"><table className="w-full min-w-150 text-right text-sm"><thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-400"><tr><th className="px-5 py-3 font-medium">المعرّف التدريبي</th><th className="px-5 py-3 font-medium">فتح</th><th className="px-5 py-3 font-medium">نقر</th><th className="px-5 py-3 font-medium">إبلاغ</th></tr></thead><tbody>{(report.data?.individualResults ?? []).map(item => <tr key={item.pseudonym} className="border-b border-slate-50 last:border-0"><td className="px-5 py-4 font-mono font-bold text-slate-700">{item.pseudonym}</td><td className="px-5 py-4">{item.opened ? <Eye className="h-4 w-4 text-sky-600" /> : "—"}</td><td className="px-5 py-4">{item.clicked ? <MousePointerClick className="h-4 w-4 text-rose-600" /> : "—"}</td><td className="px-5 py-4">{item.reported ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : "—"}</td></tr>)}{!report.data?.individualResults.length ? <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">لا توجد استجابات مسجلة لهذه الحملة.</td></tr> : null}</tbody></table></div>}</CardContent></Card></section>
      </>}</>}</div>;
}
