import { EmptyPanel } from "@/components/EmptyPanel";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { Activity, AlertCircle, BadgeCheck, BarChart3, MousePointerClick, UsersRound } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "wouter";

const metricCards = [
  { key: "totalParticipants", label: "المشاركون النشطون", icon: UsersRound, tone: "bg-sky-50 text-sky-700", suffix: "" },
  { key: "clickRate", label: "معدل النقر", icon: MousePointerClick, tone: "bg-rose-50 text-rose-700", suffix: "%" },
  { key: "reportRate", label: "معدل الإبلاغ", icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-700", suffix: "%" },
] as const;

export default function Dashboard() {
  const overview = trpc.awareness.dashboard.useQuery();
  const data = overview.data;
  const summary = data?.summary;
  const chartData = (data?.campaigns ?? []).map(campaign => {
    const metric = summary?.campaignMetrics.find(item => item.campaignId === campaign.id);
    return { name: campaign.title.length > 16 ? `${campaign.title.slice(0, 16)}…` : campaign.title, نقر: metric?.clickRate ?? 0, إبلاغ: metric?.reportRate ?? 0 };
  });

  if (overview.isError) return <div className="page-shell"><PageHeader eyebrow="نظرة عامة" title="نقطة السيطرة على الوعي" description="تابع مؤشرات المحاكاة التعليمية بوضوح، مع نتائج مجهّلة وضوابط تمنع جمع أي بيانات حساسة." /><EmptyPanel icon={<AlertCircle className="h-5 w-5" />} title="تعذر تحميل لوحة المتابعة" description={overview.error.message || "تحقق من اتصال قاعدة البيانات ثم حدّث الصفحة."} /></div>;

  return (
    <div className="page-shell">
      <PageHeader eyebrow="نظرة عامة" title="نقطة السيطرة على الوعي" description="تابع مؤشرات المحاكاة التعليمية بوضوح، مع نتائج مجهّلة وضوابط تمنع جمع أي بيانات حساسة." />

      <section className="grid gap-4 md:grid-cols-3">
        {metricCards.map(item => {
          const Icon = item.icon;
          const value = summary?.[item.key] ?? 0;
          return (
            <Card key={item.key} className="metric-card border-0">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{item.label}</p>
                    <p className="mt-3 text-4xl font-black tracking-tight text-slate-950">{value}{item.suffix ?? ""}</p>
                  </div>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.tone}`}><Icon className="h-5 w-5" /></div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_0.85fr]">
        <Card className="border-slate-100 shadow-sm">
          <CardContent className="p-5 md:p-6">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div><h2 className="text-lg font-black text-slate-950">أداء الحملات</h2><p className="mt-1 text-sm text-slate-500">مقارنة معدلات النقر والإبلاغ لكل حملة.</p></div>
              <BarChart3 className="h-5 w-5 text-teal-700" />
            </div>
            {overview.isLoading ? <div className="h-64 animate-pulse rounded-xl bg-slate-50" /> : chartData.length === 0 ? (
              <EmptyPanel icon={<Activity className="h-5 w-5" />} title="لا توجد حملات بعد" description="أنشئ مجموعة ثم أضف حملة مصرحًا بها لتظهر مؤشرات الأداء هنا." />
            ) : (
              <div className="h-72" dir="ltr"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} barGap={6}><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 11 }} unit="%" /><Tooltip cursor={{ fill: "#f8fafc" }} /><Bar dataKey="نقر" fill="#f43f5e" radius={[6, 6, 0, 0]} /><Bar dataKey="إبلاغ" fill="#0f766e" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-slate-100 shadow-sm">
          <CardContent className="p-0">
            <div className="border-b border-slate-100 p-6"><h2 className="text-lg font-black text-slate-950">حالة الحملات</h2><p className="mt-1 text-sm text-slate-500">اللقطة الحالية دون بيانات شخصية.</p></div>
            <div className="divide-y divide-slate-100">
              {(data?.campaigns ?? []).slice(0, 4).map(campaign => (
                <div key={campaign.id} className="flex items-center justify-between gap-3 p-5">
                  <div className="min-w-0"><p className="truncate font-bold text-slate-800">{campaign.title}</p><p className="mt-1 text-xs text-slate-400">{campaign.authorizationConfirmed ? "تفويض موثق" : "غير نشطة"}</p></div>
                  <Badge className={campaign.status === "active" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-600 hover:bg-slate-100"}>{campaign.status === "active" ? "نشطة" : campaign.status === "draft" ? "مسودة" : "مكتملة"}</Badge>
                </div>
              ))}
              {!overview.isLoading && !data?.campaigns.length ? <p className="p-6 text-sm leading-6 text-slate-500">ستظهر هنا الحملات عند إنشائها.</p> : null}
            </div>
            <Link href="/campaigns" className="block border-t border-slate-100 px-6 py-4 text-sm font-bold text-teal-700 transition-colors hover:bg-teal-50">إدارة الحملات ←</Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
