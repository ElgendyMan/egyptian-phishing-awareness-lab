import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { trpc } from "@/lib/trpc";
import { buildTeamJoinUrl, createTeamJoinQrDataUrl } from "@/lib/joinCodeQr";
import { buildTeamDetailReportCsv } from "@/lib/teamDetailReports";
import { buildTeamsCsv, filterAndSortTeams, type ReadinessFilter, readinessText, type SortOption, type Team } from "@/lib/teamReports";
import { BarChart3, BellRing, CheckCircle2, CircleAlert, ClipboardList, Copy, Download, FileText, Filter, KeyRound, LockKeyhole, Plus, Printer, QrCode, RotateCcw, Search, ShieldCheck, SlidersHorizontal, UsersRound, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type JoinCode = { id: number; groupId: number; code: string; maxUses: number | null; usedCount: number; expiresAt: Date | null; isActive: boolean };
type JoinCodeAuditAction = "join_code_created" | "join_code_revoked" | "join_code_used";
type JoinCodeAudit = { id: number; action: JoinCodeAuditAction; groupId: number | null; joinCodeId: number | null; createdAt: Date };
type TeamReport = {
  generatedAt: Date;
  period: { startDate: string | null; endDate: string | null };
  team: Team;
  joinCodeActivity: { issuedCount: number; activeCount: number; usedCount: number };
  privacyNotice: string;
};
type QrDialogState = { code: string; teamName: string; joinUrl: string };
type JoinCodeExpiryAlert = { id: number; groupId: number; groupName: string; expiresAt: Date; daysRemaining: number };

const readinessClass = (score: number | null) => score === null ? "bg-slate-100 text-slate-600" : score >= 75 ? "bg-emerald-100 text-emerald-800" : score >= 60 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800";
const escapeHtml = (value: string | number | null) => String(value ?? "—").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
const expiryText = (date: Date | null) => !date ? "بلا انتهاء" : date.getTime() <= Date.now() ? "منتهي" : `ينتهي ${new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(date)}`;
const dateText = (date: Date) => new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(date);
const metricText = (value: number | null, suffix = "%") => value === null ? "محمي" : `${value}${suffix}`;
const reportPeriodText = (period: TeamReport["period"]) => period.startDate || period.endDate ? `من ${period.startDate ?? "بداية السجل"} إلى ${period.endDate ?? "حتى الآن"}` : "كل الفترة المسجلة";

const auditActionMeta: Record<JoinCodeAuditAction, { label: string; className: string }> = {
  join_code_created: { label: "تم إنشاء رمز دعوة", className: "bg-teal-100 text-teal-800" },
  join_code_revoked: { label: "تم إلغاء رمز دعوة", className: "bg-rose-100 text-rose-800" },
  join_code_used: { label: "تم استخدام رمز دعوة", className: "bg-violet-100 text-violet-800" },
};

function downloadCsv(teams: Team[]) {
  const blob = new Blob([buildTeamsCsv(teams)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `تقرير-جاهزية-الفرق-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function printReport(teams: Team[]) {
  const popup = window.open("", "_blank");
  if (!popup) return false;
  popup.opener = null;
  const rows = teams.map(team => `<tr><td>${escapeHtml(team.name)}</td><td>${escapeHtml(readinessText(team.averageReadiness))}</td><td>${escapeHtml(team.engagedMemberCount)}</td><td>${escapeHtml(team.averageReadiness === null ? "محمية" : `${team.averageReadiness}%`)}</td><td>${escapeHtml(team.averageQuizScore === null ? "—" : `${team.averageQuizScore}%`)}</td><td>${escapeHtml(team.completionRate === null ? "—" : `${team.completionRate}%`)}</td></tr>`).join("");
  popup.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تقرير جاهزية الفرق</title><style>body{font-family:Arial,sans-serif;color:#0f172a;margin:34px}h1{font-size:24px;margin:0 0 8px}.meta{color:#475569;margin:0 0 24px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0f766e;color:#fff}th,td{border:1px solid #cbd5e1;padding:10px;text-align:right}tr:nth-child(even){background:#f8fafc}.note{font-size:11px;color:#475569;margin-top:20px}@page{size:A4;margin:18mm}</style></head><body><h1>تقرير جاهزية فرق التوعية</h1><p class="meta">تقرير مجمّع حتى ${escapeHtml(new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(new Date()))}</p><table><thead><tr><th>الفريق</th><th>الحالة</th><th>بدأوا التدريب</th><th>متوسط الجاهزية</th><th>متوسط الاختبار</th><th>إتمام الهدف</th></tr></thead><tbody>${rows}</tbody></table><p class="note">يعرض التقرير مؤشرات فريقية مجمعة فقط ولا يشمل درجات أو إجابات أو بيانات شخصية للأفراد.</p><script>window.onload=()=>window.print();</script></body></html>`);
  popup.document.close();
  return true;
}

function teamReportCsv(report: TeamReport) {
  return buildTeamDetailReportCsv(report);
}

function downloadTeamReportCsv(report: TeamReport) {
  const blob = new Blob([teamReportCsv(report)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `تقرير-فريق-${report.team.groupId}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function printTeamReport(report: TeamReport) {
  const popup = window.open("", "_blank");
  if (!popup) return false;
  popup.opener = null;
  const { team, joinCodeActivity } = report;
  const rows = [
    ["عدد المسندين", team.trainingMemberCount],
    ["بدأوا التدريب", team.engagedMemberCount],
    ["متوسط الجاهزية", metricText(team.averageReadiness)],
    ["متوسط الاختبار", metricText(team.averageQuizScore)],
    ["متوسط المحاكاة", team.averageScenarioCorrect === null ? "محمي" : `${team.averageScenarioCorrect}/3`],
    ["إتمام هدف الجاهزية", metricText(team.completionRate)],
    ["إجمالي الإنجازات", team.achievementCount ?? "محمي"],
    ["رموز صادرة / نشطة / استخدامات", `${joinCodeActivity.issuedCount} / ${joinCodeActivity.activeCount} / ${joinCodeActivity.usedCount}`],
  ].map(([label, value]) => `<tr><th>${escapeHtml(String(label))}</th><td>${escapeHtml(String(value))}</td></tr>`).join("");
  popup.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تقرير ${escapeHtml(team.name)}</title><style>body{font-family:Arial,sans-serif;color:#0f172a;margin:34px}h1{font-size:24px;margin:0 0 8px}.meta{color:#475569;margin:0 0 22px}.summary{padding:14px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;line-height:1.8}table{margin-top:22px;width:100%;border-collapse:collapse;font-size:13px}th{width:42%;background:#0f766e;color:#fff;font-weight:700}th,td{border:1px solid #cbd5e1;padding:10px;text-align:right}.note{font-size:11px;color:#475569;margin-top:20px}@page{size:A4;margin:18mm}</style></head><body><h1>تقرير أداء فريق: ${escapeHtml(team.name)}</h1><p class="meta">أُنشئ في ${escapeHtml(dateText(report.generatedAt))} · ${escapeHtml(reportPeriodText(report.period))}</p><p class="summary">${escapeHtml(team.recommendation)}</p><table><tbody>${rows}</tbody></table><p class="note">${escapeHtml(report.privacyNotice)} لا توجد أسماء أو درجات أو إجابات أفراد في هذا التقرير.</p><script>window.onload=()=>window.print();</script></body></html>`);
  popup.document.close();
  return true;
}

export default function TrainingTeams() {
  const utils = trpc.useUtils();
  const overview = trpc.training.admin.overview.useQuery(undefined, { retry: 1 });
  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [codeTeamId, setCodeTeamId] = useState("");
  const [maxUses, setMaxUses] = useState("25");
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [createdCode, setCreatedCode] = useState<{ code: string; groupId: number } | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ReadinessFilter>("all");
  const [sort, setSort] = useState<SortOption>("readiness-desc");
  const [auditGroupId, setAuditGroupId] = useState("all");
  const [reportGroupId, setReportGroupId] = useState<number | null>(null);
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");
  const [expiryAlertsEnabled, setExpiryAlertsEnabled] = useState(true);
  const [expiryWarningDays, setExpiryWarningDays] = useState("3");
  const [overviewSlow, setOverviewSlow] = useState(false);
  const [qrDialog, setQrDialog] = useState<QrDialogState | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  const auditInput = useMemo(() => auditGroupId === "all" ? undefined : { groupId: Number(auditGroupId), limit: 100 }, [auditGroupId]);
  const reportInput = useMemo(() => ({ groupId: reportGroupId ?? 1, ...(reportStartDate ? { startDate: reportStartDate } : {}), ...(reportEndDate ? { endDate: reportEndDate } : {}) }), [reportEndDate, reportGroupId, reportStartDate]);
  const expiryAlertInput = useMemo(() => ({ warningDays: Math.min(30, Math.max(1, Number(expiryWarningDays) || 3)) }), [expiryWarningDays]);
  const auditLog = trpc.training.admin.auditLog.useQuery(auditInput);
  const teamReport = trpc.training.admin.teamReport.useQuery(reportInput, { enabled: reportGroupId !== null });
  const expiryAlerts = trpc.training.admin.joinCodeExpiryAlerts.useQuery(expiryAlertInput, { enabled: expiryAlertsEnabled });

  useEffect(() => {
    if (!overview.isLoading) { setOverviewSlow(false); return; }
    const timeoutId = window.setTimeout(() => setOverviewSlow(true), 8_000);
    return () => window.clearTimeout(timeoutId);
  }, [overview.isLoading]);

  const refresh = async () => {
    await Promise.all([
      utils.training.admin.overview.invalidate(),
      utils.training.admin.auditLog.invalidate(),
      utils.training.admin.teamReport.invalidate(),
      utils.training.admin.joinCodeExpiryAlerts.invalidate(),
    ]);
  };
  const createTeam = trpc.training.admin.createTeam.useMutation({ onSuccess: async () => { setTeamName(""); setTeamDescription(""); await refresh(); } });
  const assignUser = trpc.training.admin.assignUser.useMutation({ onSuccess: async () => { setSelectedUserId(""); await refresh(); } });
  const createCode = trpc.training.admin.createJoinCode.useMutation({
    onSuccess: async data => {
      setCreatedCode({ code: data.code, groupId: Number(codeTeamId) });
      toast.success("تم إنشاء رمز الانضمام. شاركه عبر قناة موثوقة.");
      await refresh();
    },
  });
  const revokeCode = trpc.training.admin.revokeJoinCode.useMutation({ onSuccess: async () => { toast.success("تم إلغاء رمز الانضمام."); await refresh(); } });

  const teams = (overview.data?.teams ?? []) as Team[];
  const codes = (overview.data?.joinCodes ?? []) as JoinCode[];
  const auditEvents = (auditLog.data ?? []) as JoinCodeAudit[];
  const expiringCodes = (expiryAlerts.data ?? []) as JoinCodeExpiryAlert[];
  const comparable = teams.filter(team => team.privacyThresholdMet);
  const highest = Math.max(0, ...comparable.map(team => team.averageReadiness ?? 0));
  const filteredTeams = useMemo(() => filterAndSortTeams(teams, { search, filter, sort }), [teams, search, filter, sort]);
  const error = createTeam.error?.message ?? assignUser.error?.message ?? createCode.error?.message ?? revokeCode.error?.message;
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("تم النسخ.");
    } catch {
      toast.error("تعذر النسخ تلقائياً؛ انسخ القيمة يدوياً.");
    }
  };
  const openQr = async (code: string, teamNameForQr: string) => {
    const joinUrl = buildTeamJoinUrl(window.location.origin, code);
    setQrDialog({ code, teamName: teamNameForQr, joinUrl });
    setQrDataUrl(null);
    setQrLoading(true);
    try {
      setQrDataUrl(await createTeamJoinQrDataUrl(joinUrl));
    } catch {
      toast.error("تعذر توليد QR محلياً. جرّب مرة أخرى.");
    } finally {
      setQrLoading(false);
    }
  };
  const downloadQr = () => {
    if (!qrDataUrl || !qrDialog) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `دعوة-فريق-${qrDialog.code}.png`;
    link.click();
  };

  if (overview.isLoading) return <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center py-10"><div className="w-full text-center">{overviewSlow ? <Alert className="border-amber-200 bg-amber-50 text-right"><CircleAlert className="h-4 w-4 text-amber-700" /><AlertTitle className="font-black text-amber-950">استغرق تحميل المؤشرات وقتاً أطول من المعتاد</AlertTitle><AlertDescription className="mt-2 leading-6 text-amber-900">لن تُعرض أي نتائج جزئية. أعد محاولة التحميل للتحقق من اتصال قاعدة البيانات.</AlertDescription><Button onClick={() => { setOverviewSlow(false); void overview.refetch(); }} variant="outline" className="mt-4 border-amber-300 bg-white font-bold text-amber-950"><RotateCcw className="ml-2 h-4 w-4" />إعادة المحاولة</Button></Alert> : <p className="text-sm font-bold text-slate-500">جارٍ تحميل مؤشرات الفرق…</p>}</div></div>;
  if (overview.error || !overview.data) return <div className="mx-auto max-w-3xl py-10"><Alert variant="destructive"><CircleAlert className="h-4 w-4" /><AlertTitle>لا يمكن فتح لوحة جاهزية الفرق</AlertTitle><AlertDescription>هذه الصفحة متاحة لمدير المنصة فقط. تأكد من صلاحيات حسابك ثم أعد المحاولة.</AlertDescription></Alert></div>;

  const activeReport = teamReport.data as TeamReport | undefined;

  return <div className="space-y-7" dir="rtl">
    <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-8 text-white shadow-xl shadow-slate-900/10 sm:px-8">
      <div className="absolute -left-12 -top-12 h-48 w-48 rounded-full bg-teal-400/15 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div><div className="flex items-center gap-2 text-sm font-bold text-teal-300"><BarChart3 className="h-4 w-4" />لوحة جاهزية الفرق</div><h1 className="mt-3 text-3xl font-black sm:text-4xl">قارن الاتجاهات، مش الأشخاص.</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">صدّر مؤشرات مجمعة، رتّب الفرق حسب الحاجة، واسمح للمتدربين بالانضمام الذاتي برموز قابلة للإلغاء والانتهاء.</p></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><p className="text-2xl font-black">{teams.length}</p><p className="mt-1 text-xs text-slate-300">فرق مُدارة</p></div><div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><p className="text-2xl font-black">{comparable.length}</p><p className="mt-1 text-xs text-slate-300">قابلة للمقارنة</p></div><div className="hidden rounded-2xl border border-white/10 bg-white/10 px-4 py-3 sm:block"><p className="text-2xl font-black">{highest}%</p><p className="mt-1 text-xs text-slate-300">أعلى جاهزية</p></div></div>
      </div>
    </section>

    <Alert className="border-teal-100 bg-teal-50 text-teal-950"><LockKeyhole className="h-4 w-4 text-teal-700" /><AlertTitle className="font-black text-teal-900">ضابط الخصوصية نشط</AlertTitle><AlertDescription className="mt-1 leading-6 text-teal-800">{overview.data.privacyNotice}</AlertDescription></Alert>

    <section className="rounded-3xl border border-amber-200 bg-amber-50 p-4 shadow-sm sm:p-5"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex gap-3"><BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /><div><h2 className="font-black text-amber-950">تنبيه صلاحية رموز الدعوة</h2><p className="mt-1 text-xs leading-5 text-amber-900">تنبيه محلي اختياري داخل اللوحة فقط؛ لا يرسل رسائل ولا يخزن بيانات إضافية.</p></div></div><div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm font-bold text-amber-950"><input type="checkbox" checked={expiryAlertsEnabled} onChange={event => setExpiryAlertsEnabled(event.target.checked)} className="h-4 w-4 accent-amber-700" />تفعيل التنبيه</label><label className="flex items-center gap-2 text-xs font-bold text-amber-950">خلال <Input aria-label="أيام التنبيه" type="number" min="1" max="30" disabled={!expiryAlertsEnabled} value={expiryWarningDays} onChange={event => setExpiryWarningDays(event.target.value)} className="h-9 w-20 bg-white" /> أيام</label></div></div>{expiryAlertsEnabled ? expiryAlerts.isLoading ? <p className="mt-4 text-sm font-bold text-amber-800">جارٍ فحص الرموز الفعالة…</p> : expiryAlerts.error ? <p className="mt-4 text-sm text-rose-700">تعذر فحص الرموز القريبة من الانتهاء.</p> : expiringCodes.length ? <div className="mt-4 grid gap-2 md:grid-cols-2">{expiringCodes.map(alert => <div key={alert.id} className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-white px-4 py-3"><div><p className="text-sm font-black text-slate-800">{alert.groupName}</p><p className="mt-1 text-xs text-slate-500">رمز #{alert.id} ينتهي {dateText(alert.expiresAt)}</p></div><Badge className="border-0 bg-amber-100 text-amber-900">متبقٍ {alert.daysRemaining} يوم</Badge></div>)}</div> : <p className="mt-4 text-sm text-amber-900">لا توجد رموز نشطة تقترب من الانتهاء ضمن المدة المختارة.</p> : <p className="mt-4 text-sm text-amber-900">التنبيه متوقف اختيارياً في هذه الجلسة.</p>}</section>

    <section className="grid gap-5 xl:grid-cols-3">
      <Card className="border-slate-100 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2 text-lg font-black"><Plus className="h-5 w-5 text-teal-700" />إنشاء فريق</CardTitle></CardHeader><CardContent className="space-y-3"><Input value={teamName} onChange={event => setTeamName(event.target.value)} placeholder="مثال: فريق الدعم الفني" maxLength={120} /><Input value={teamDescription} onChange={event => setTeamDescription(event.target.value)} placeholder="وصف مختصر اختياري" maxLength={600} /><Button disabled={teamName.trim().length < 3 || createTeam.isPending} onClick={() => createTeam.mutate({ name: teamName, description: teamDescription.trim() || undefined })} className="w-full bg-teal-700 font-bold hover:bg-teal-800">{createTeam.isPending ? "جارٍ الإنشاء…" : "إنشاء الفريق"}</Button></CardContent></Card>
      <Card className="border-slate-100 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2 text-lg font-black"><UsersRound className="h-5 w-5 text-violet-700" />إسناد يدوي اختياري</CardTitle></CardHeader><CardContent className="space-y-3"><select value={selectedUserId} onChange={event => setSelectedUserId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر مستخدماً</option>{overview.data.users.map(user => <option key={user.userId} value={String(user.userId)}>{user.displayName}{user.groupId ? " — له فريق" : ""}</option>)}</select><select value={selectedGroupId} onChange={event => setSelectedGroupId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر فريقاً</option>{teams.map(team => <option key={team.groupId} value={String(team.groupId)}>{team.name}</option>)}</select><Button disabled={!selectedUserId || !selectedGroupId || assignUser.isPending} onClick={() => assignUser.mutate({ userId: Number(selectedUserId), groupId: Number(selectedGroupId) })} className="w-full bg-violet-700 font-bold hover:bg-violet-800">{assignUser.isPending ? "جارٍ الإسناد…" : "حفظ الإسناد"}</Button></CardContent></Card>
      <Card className="border-slate-100 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2 text-lg font-black"><KeyRound className="h-5 w-5 text-amber-700" />إنشاء رمز انضمام</CardTitle></CardHeader><CardContent className="space-y-3"><select value={codeTeamId} onChange={event => setCodeTeamId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر الفريق</option>{teams.map(team => <option key={team.groupId} value={String(team.groupId)}>{team.name}</option>)}</select><div className="grid grid-cols-2 gap-2"><Input inputMode="numeric" value={maxUses} onChange={event => setMaxUses(event.target.value)} placeholder="حد الاستخدام" /><Input inputMode="numeric" value={expiresInDays} onChange={event => setExpiresInDays(event.target.value)} placeholder="الصلاحية بالأيام" /></div><Button disabled={!codeTeamId || createCode.isPending} onClick={() => createCode.mutate({ groupId: Number(codeTeamId), maxUses: maxUses ? Number(maxUses) : undefined, expiresInDays: expiresInDays ? Number(expiresInDays) : undefined })} className="w-full bg-amber-600 font-bold hover:bg-amber-700">{createCode.isPending ? "جارٍ الإنشاء…" : "إنشاء رمز آمن"}</Button>{createdCode ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-xs font-bold text-amber-900">رمز جديد — شاركه عبر قناة موثوقة</p><div className="mt-2 flex items-center justify-between gap-2" dir="ltr"><code className="select-all rounded bg-white px-2 py-1 font-bold text-slate-800">{createdCode.code}</code><div className="flex gap-1"><Button onClick={() => copy(createdCode.code)} variant="ghost" size="icon" aria-label="نسخ الرمز"><Copy className="h-4 w-4" /></Button><Button onClick={() => void openQr(createdCode.code, teams.find(team => team.groupId === createdCode.groupId)?.name ?? "الفريق") } variant="ghost" size="icon" className="text-teal-700" aria-label="عرض QR"><QrCode className="h-4 w-4" /></Button></div></div></div> : null}</CardContent></Card>
    </section>
    {error ? <Alert variant="destructive"><CircleAlert className="h-4 w-4" /><AlertTitle>تعذر حفظ التعديل</AlertTitle><AlertDescription>{error}</AlertDescription></Alert> : null}

    <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"><div><div className="flex items-center gap-2 text-sm font-black text-slate-900"><SlidersHorizontal className="h-4 w-4 text-teal-700" />تصفية وفرز متقدم</div><p className="mt-1 text-xs text-slate-500">النتائج المصدرة تطابق الفرق الظاهرة بعد التصفية.</p></div><div className="grid gap-2 sm:grid-cols-4"><label className="relative sm:col-span-2"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" /><Input value={search} onChange={event => setSearch(event.target.value)} className="pr-9" placeholder="ابحث باسم الفريق أو الوصف" /></label><select value={filter} onChange={event => setFilter(event.target.value as ReadinessFilter)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="all">كل المستويات</option><option value="ready">جاهزية جيدة</option><option value="needs-focus">تحتاج تركيز</option><option value="priority">أولوية تدريب</option><option value="protected">تجميع محمي</option></select><select value={sort} onChange={event => setSort(event.target.value as SortOption)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="readiness-desc">الأعلى جاهزية</option><option value="readiness-asc">الأقل جاهزية</option><option value="engagement-desc">الأكثر تفاعلاً</option><option value="name-asc">الاسم أ–ي</option></select></div></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><p className="text-sm font-bold text-slate-600">{filteredTeams.length} فريق مطابق للتصفية</p><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { setSearch(""); setFilter("all"); setSort("readiness-desc"); }} className="font-bold"><RotateCcw className="ml-2 h-4 w-4" />إعادة ضبط</Button><Button disabled={!filteredTeams.length} onClick={() => { downloadCsv(filteredTeams); toast.success("تم تنزيل CSV بالتصفية الحالية."); }} className="bg-teal-700 font-bold hover:bg-teal-800"><Download className="ml-2 h-4 w-4" />تنزيل CSV</Button><Button disabled={!filteredTeams.length} onClick={() => printReport(filteredTeams) ? toast.success("تم فتح نسخة قابلة للطباعة؛ يمكنك اختيار «حفظ كـ PDF» من المتصفح.") : toast.error("السماح بالنوافذ المنبثقة مطلوب للطباعة.")} variant="outline" className="font-bold"><FileText className="ml-2 h-4 w-4" />طباعة التقرير</Button></div></div></section>

    <section className="grid gap-5 xl:grid-cols-2">{filteredTeams.map(team => <Card key={team.groupId} className="border-slate-100 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-black text-slate-950">{team.name}</h2><p className="mt-1 text-xs text-slate-500">{team.description || "لا يوجد وصف للفريق."}</p></div><Badge className={readinessClass(team.averageReadiness)}>{readinessText(team.averageReadiness)}</Badge></div><div className="mt-6 grid grid-cols-3 gap-3"><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{team.trainingMemberCount}</p><p className="mt-1 text-[11px] text-slate-500">مُسندون</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{team.engagedMemberCount}</p><p className="mt-1 text-[11px] text-slate-500">بدؤوا التدريب</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{team.privacyThresholdMet ? `${team.completionRate}%` : "—"}</p><p className="mt-1 text-[11px] text-slate-500">إتمام الهدف</p></div></div>{team.privacyThresholdMet ? <div className="mt-5"><div className="flex items-center justify-between text-sm"><span className="font-bold text-slate-700">متوسط الجاهزية</span><span className="font-black text-teal-700">{team.averageReadiness}%</span></div><Progress value={team.averageReadiness ?? 0} className="mt-2 h-2 bg-slate-100 [&>div]:bg-teal-600" /><div className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-teal-50 p-2"><p className="font-black text-teal-800">{team.averageQuizScore}%</p><p className="mt-1 text-[10px] text-teal-700">اختبار</p></div><div className="rounded-xl bg-violet-50 p-2"><p className="font-black text-violet-800">{team.averageScenarioCorrect}/3</p><p className="mt-1 text-[10px] text-violet-700">محاكاة</p></div><div className="rounded-xl bg-amber-50 p-2"><p className="font-black text-amber-800">{team.achievementCount}</p><p className="mt-1 text-[10px] text-amber-700">إنجازات</p></div></div></div> : <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600"><LockKeyhole className="mb-2 h-4 w-4 text-slate-500" />تحتاج المجموعة لثلاثة متدربين ذوي تقدم محفوظ لفتح المؤشرات المقارنة.</div>}<div className="mt-5 flex gap-2 rounded-2xl bg-slate-50 p-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" /><p className="text-xs leading-6 text-slate-600">{team.recommendation}</p></div><Button onClick={() => setReportGroupId(team.groupId)} variant="outline" className="mt-4 w-full font-bold"><FileText className="ml-2 h-4 w-4 text-teal-700" />تقرير أداء الفريق</Button></CardContent></Card>)}</section>
    {teams.length > 0 && !filteredTeams.length ? <Card className="border-dashed border-slate-200"><CardContent className="py-12 text-center"><Filter className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-4 font-black text-slate-800">لا توجد فرق مطابقة</h2><p className="mt-2 text-sm text-slate-500">غيّر الفلاتر أو أعد ضبطها لعرض كل الفرق.</p></CardContent></Card> : null}
    {!teams.length ? <Card className="border-dashed border-slate-200"><CardContent className="py-12 text-center"><UsersRound className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-4 font-black text-slate-800">أنشئ أول فريق تدريبي</h2><p className="mt-2 text-sm text-slate-500">بعد الإنشاء، أصدر رمز انضمام ليتمكن المتدربون من الالتحاق بأنفسهم.</p></CardContent></Card> : null}

    {codes.length ? <section><div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-800"><KeyRound className="h-4 w-4 text-amber-700" />رموز الانضمام</div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{codes.map(code => { const team = teams.find(item => item.groupId === code.groupId); const usable = code.isActive && (!code.expiresAt || code.expiresAt.getTime() > Date.now()) && (code.maxUses === null || code.usedCount < code.maxUses); return <Card key={code.id} className="border-slate-100 shadow-sm"><CardContent className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-black text-slate-800">{team?.name ?? "فريق محذوف"}</p><p className="mt-1 text-xs text-slate-500">{code.maxUses === null ? "استخدامات مفتوحة" : `${code.usedCount}/${code.maxUses} استخدام`} · {expiryText(code.expiresAt)}</p></div><Badge className={usable ? "border-0 bg-emerald-100 text-emerald-800" : "border-0 bg-slate-100 text-slate-600"}>{usable ? "نشط" : "غير متاح"}</Badge></div><div className="mt-3 flex items-center justify-between gap-2" dir="ltr"><code className="select-all rounded bg-slate-50 px-2 py-1 text-xs font-bold text-slate-800">{code.code}</code><div className="flex gap-1"><Button onClick={() => copy(code.code)} variant="ghost" size="icon" className="h-8 w-8" aria-label="نسخ الرمز"><Copy className="h-4 w-4" /></Button><Button onClick={() => void openQr(code.code, team?.name ?? "الفريق")} variant="ghost" size="icon" className="h-8 w-8 text-teal-700 hover:bg-teal-50" aria-label="عرض QR"><QrCode className="h-4 w-4" /></Button>{code.isActive ? <Button disabled={revokeCode.isPending} onClick={() => revokeCode.mutate({ codeId: code.id })} variant="ghost" size="icon" className="h-8 w-8 text-rose-700 hover:bg-rose-50 hover:text-rose-800" aria-label="إلغاء الرمز"><X className="h-4 w-4" /></Button> : null}</div></div></CardContent></Card>; })}</div></section> : null}

    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2 text-lg font-black text-slate-900"><ClipboardList className="h-5 w-5 text-violet-700" />سجل تدقيق رموز الدعوة</div><p className="mt-1 text-xs leading-5 text-slate-500">يسجل نوع العملية ووقتها والفريق والرمز كمعرّف تشغيلي فقط؛ لا يعرض أسماء أو IP أو محتوى رمز الدعوة.</p></div><select value={auditGroupId} onChange={event => setAuditGroupId(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="all">كل الفرق</option>{teams.map(team => <option key={team.groupId} value={String(team.groupId)}>{team.name}</option>)}</select></div>{auditLog.isLoading ? <p className="py-8 text-center text-sm font-bold text-slate-500">جارٍ تحميل سجل التدقيق…</p> : auditLog.error ? <Alert variant="destructive" className="mt-4"><CircleAlert className="h-4 w-4" /><AlertTitle>تعذر تحميل سجل التدقيق</AlertTitle><AlertDescription>{auditLog.error.message}</AlertDescription></Alert> : !auditEvents.length ? <p className="py-8 text-center text-sm text-slate-500">لا توجد عمليات رمز دعوة مسجلة ضمن الفلتر الحالي.</p> : <div className="mt-4 space-y-2">{auditEvents.map(event => { const meta = auditActionMeta[event.action]; const eventTeam = teams.find(team => team.groupId === event.groupId); return <div key={event.id} className="flex flex-col gap-2 rounded-2xl bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><Badge className={meta.className}>{meta.label}</Badge><p className="text-sm font-bold text-slate-700">{eventTeam?.name ?? (event.groupId ? `فريق #${event.groupId}` : "فريق غير محدد")}</p></div><div className="flex items-center justify-between gap-3 text-xs text-slate-500 sm:justify-end"><span>رمز #{event.joinCodeId ?? "—"}</span><time dateTime={event.createdAt.toISOString()}>{dateText(event.createdAt)}</time></div></div>; })}</div>}</section>
    <div className="flex items-center gap-2 text-xs text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-600" />التصدير والسجل يعرضان مؤشرات فرق مجمعة ومعرّفات تشغيلية فقط؛ لا توجد درجات أو إجابات أو أسماء متدربين.</div>

    <Dialog open={Boolean(qrDialog)} onOpenChange={open => { if (!open) { setQrDialog(null); setQrDataUrl(null); } }}><DialogContent className="max-w-md" dir="rtl"><DialogHeader><DialogTitle className="flex items-center gap-2 text-right font-black"><QrCode className="h-5 w-5 text-teal-700" />QR لانضمام {qrDialog?.teamName ?? "الفريق"}</DialogTitle><DialogDescription className="text-right leading-6">يُنشأ هذا الرمز محلياً على جهازك. امسحه بالهاتف لفتح صفحة الانضمام مع تعبئة رمز الدعوة.</DialogDescription></DialogHeader><div className="flex min-h-64 items-center justify-center rounded-3xl border border-dashed border-teal-200 bg-teal-50 p-5">{qrLoading ? <p className="text-sm font-bold text-teal-800">جارٍ توليد QR محلياً…</p> : qrDataUrl ? <img src={qrDataUrl} alt={`رمز QR للانضمام إلى ${qrDialog?.teamName ?? "الفريق"}`} className="h-64 w-64 max-w-full rounded-xl bg-white p-3 shadow-sm" /> : <p className="text-sm text-slate-500">تعذر توليد صورة QR.</p>}</div>{qrDialog ? <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-600">رابط الانضمام</p><code className="mt-2 block break-all text-left text-[11px] text-slate-700" dir="ltr">{qrDialog.joinUrl}</code></div> : null}<div className="grid grid-cols-1 gap-2 sm:grid-cols-3"><Button disabled={!qrDialog} onClick={() => qrDialog && copy(qrDialog.joinUrl)} variant="outline" className="font-bold"><Copy className="ml-2 h-4 w-4" />نسخ الرابط</Button><Button disabled={!qrDataUrl} onClick={downloadQr} variant="outline" className="font-bold"><Download className="ml-2 h-4 w-4" />تنزيل PNG</Button><Button disabled={!qrDialog} onClick={() => qrDialog && copy(qrDialog.code)} className="bg-teal-700 font-bold hover:bg-teal-800"><KeyRound className="ml-2 h-4 w-4" />نسخ الرمز</Button></div></DialogContent></Dialog>

    <Dialog open={reportGroupId !== null} onOpenChange={open => { if (!open) { setReportGroupId(null); setReportStartDate(""); setReportEndDate(""); } }}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto" dir="rtl">
        <DialogHeader><DialogTitle className="flex items-center gap-2 text-right font-black"><FileText className="h-5 w-5 text-teal-700" />تقرير أداء الفريق</DialogTitle><DialogDescription className="text-right leading-6">حدّد نطاقاً زمنياً اختياريًا؛ تظل كل النتائج مجمعة ومحمية بحد الخصوصية.</DialogDescription></DialogHeader>
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"><label className="text-xs font-bold text-slate-700">من<Input type="date" value={reportStartDate} onChange={event => setReportStartDate(event.target.value)} className="mt-2 bg-white" /></label><label className="text-xs font-bold text-slate-700">إلى<Input type="date" value={reportEndDate} onChange={event => setReportEndDate(event.target.value)} className="mt-2 bg-white" /></label><Button variant="outline" onClick={() => { setReportStartDate(""); setReportEndDate(""); }} className="self-end font-bold"><RotateCcw className="ml-2 h-4 w-4" />كل المدة</Button></div>
        {teamReport.isLoading ? <p className="py-12 text-center text-sm font-bold text-slate-500">جارٍ إعداد التقرير…</p> : teamReport.error ? <Alert variant="destructive"><CircleAlert className="h-4 w-4" /><AlertTitle>تعذر إعداد التقرير</AlertTitle><AlertDescription>{teamReport.error.message}</AlertDescription></Alert> : activeReport ? <div className="space-y-4"><div className="rounded-2xl bg-slate-950 p-5 text-white"><p className="text-sm font-bold text-teal-300">تقرير دوري مجمّع</p><h2 className="mt-2 text-2xl font-black">{activeReport.team.name}</h2><p className="mt-2 text-xs text-slate-300">{reportPeriodText(activeReport.period)} · أُنشئ {dateText(activeReport.generatedAt)}</p></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{activeReport.team.trainingMemberCount}</p><p className="mt-1 text-[11px] text-slate-500">مُسندون</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{activeReport.team.engagedMemberCount}</p><p className="mt-1 text-[11px] text-slate-500">بدؤوا التدريب</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{metricText(activeReport.team.averageReadiness)}</p><p className="mt-1 text-[11px] text-slate-500">متوسط الجاهزية</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black">{metricText(activeReport.team.completionRate)}</p><p className="mt-1 text-[11px] text-slate-500">إتمام الهدف</p></div></div><div className="grid grid-cols-3 gap-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 text-center"><div><p className="text-lg font-black text-teal-800">{activeReport.joinCodeActivity.issuedCount}</p><p className="mt-1 text-[10px] text-teal-700">رموز صادرة</p></div><div><p className="text-lg font-black text-teal-800">{activeReport.joinCodeActivity.activeCount}</p><p className="mt-1 text-[10px] text-teal-700">رموز نشطة</p></div><div><p className="text-lg font-black text-teal-800">{activeReport.joinCodeActivity.usedCount}</p><p className="mt-1 text-[10px] text-teal-700">استخدامات الرموز</p></div></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm font-black text-slate-800">التوصية التالية</p><p className="mt-2 text-sm leading-7 text-slate-600">{activeReport.team.recommendation}</p></div><Alert className="border-teal-100 bg-teal-50"><LockKeyhole className="h-4 w-4 text-teal-700" /><AlertTitle className="font-black text-teal-900">خصوصية محفوظة</AlertTitle><AlertDescription className="mt-1 text-teal-800">{activeReport.privacyNotice}</AlertDescription></Alert><div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Button onClick={() => downloadTeamReportCsv(activeReport)} className="bg-teal-700 font-bold hover:bg-teal-800"><Download className="ml-2 h-4 w-4" />تنزيل CSV للفريق</Button><Button onClick={() => printTeamReport(activeReport) ? toast.success("تم فتح نسخة قابلة للطباعة؛ اختر «حفظ كـ PDF» إذا احتجت نسخة PDF.") : toast.error("السماح بالنوافذ المنبثقة مطلوب للطباعة.")} variant="outline" className="font-bold"><Printer className="ml-2 h-4 w-4" />طباعة التقرير</Button></div></div> : null}
      </DialogContent>
    </Dialog>
  </div>;
}
