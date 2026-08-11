import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { trpc } from "@/lib/trpc";
import { BarChart3, CheckCircle2, CircleAlert, LockKeyhole, Plus, ShieldCheck, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";

function readinessTone(score: number | null) {
  if (score === null) return "bg-slate-100 text-slate-600";
  if (score >= 75) return "bg-emerald-100 text-emerald-800";
  if (score >= 60) return "bg-amber-100 text-amber-800";
  return "bg-rose-100 text-rose-800";
}

function readinessText(score: number | null) {
  if (score === null) return "تجميع محمي";
  if (score >= 75) return "جاهزية جيدة";
  if (score >= 60) return "تحتاج تركيز";
  return "أولوية تدريب";
}

export default function TrainingTeams() {
  const utils = trpc.useUtils();
  const overview = trpc.training.admin.overview.useQuery();
  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");

  const refreshOverview = () => utils.training.admin.overview.invalidate();
  const createTeam = trpc.training.admin.createTeam.useMutation({
    onSuccess: async () => {
      setTeamName("");
      setTeamDescription("");
      await refreshOverview();
    },
  });
  const assignUser = trpc.training.admin.assignUser.useMutation({
    onSuccess: async () => {
      setSelectedUserId("");
      await refreshOverview();
    },
  });

  const teams = overview.data?.teams ?? [];
  const comparableTeams = teams.filter(team => team.privacyThresholdMet);
  const highestReadiness = useMemo(() => Math.max(0, ...comparableTeams.map(team => team.averageReadiness ?? 0)), [comparableTeams]);
  const teamError = createTeam.error?.message ?? assignUser.error?.message;

  if (overview.isLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center text-sm font-bold text-slate-500">جارٍ تحميل مؤشرات الفرق…</div>;
  }

  if (overview.error || !overview.data) {
    return <div className="mx-auto max-w-3xl py-10"><Alert variant="destructive"><CircleAlert className="h-4 w-4" /><AlertTitle>لا يمكن فتح لوحة جاهزية الفرق</AlertTitle><AlertDescription>هذه الصفحة متاحة لمدير المنصة فقط. تأكد من صلاحيات حسابك ثم أعد المحاولة.</AlertDescription></Alert></div>;
  }

  return (
    <div className="space-y-7" dir="rtl">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-8 text-white shadow-xl shadow-slate-900/10 sm:px-8">
        <div className="absolute -left-12 -top-12 h-48 w-48 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-teal-300"><BarChart3 className="h-4 w-4" />لوحة جاهزية الفرق</div>
            <h1 className="mt-3 text-3xl font-black sm:text-4xl">قارن الاتجاهات، مش الأشخاص.</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">البيانات المعروضة مُجمّعة على مستوى الفريق. لا تظهر درجات أو إجابات الأفراد، وتُخفى المقارنة حتى يسجل تقدم ثلاثة متدربين على الأقل.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><p className="text-2xl font-black">{teams.length}</p><p className="mt-1 text-xs text-slate-300">فرق مُدارة</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><p className="text-2xl font-black">{comparableTeams.length}</p><p className="mt-1 text-xs text-slate-300">فرق قابلة للمقارنة</p></div>
            <div className="hidden rounded-2xl border border-white/10 bg-white/10 px-4 py-3 sm:block"><p className="text-2xl font-black">{highestReadiness}%</p><p className="mt-1 text-xs text-slate-300">أعلى جاهزية</p></div>
          </div>
        </div>
      </section>

      <Alert className="border-teal-100 bg-teal-50 text-teal-950"><LockKeyhole className="h-4 w-4 text-teal-700" /><AlertTitle className="font-black text-teal-900">ضابط الخصوصية نشط</AlertTitle><AlertDescription className="mt-1 leading-6 text-teal-800">{overview.data.privacyNotice}</AlertDescription></Alert>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card className="border-slate-100 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2 text-lg font-black"><Plus className="h-5 w-5 text-teal-700" />إنشاء فريق تدريبي</CardTitle></CardHeader><CardContent><div className="space-y-3"><Input value={teamName} onChange={event => setTeamName(event.target.value)} placeholder="مثال: فريق الدعم الفني" maxLength={120} /><Input value={teamDescription} onChange={event => setTeamDescription(event.target.value)} placeholder="وصف مختصر اختياري" maxLength={600} /><Button disabled={teamName.trim().length < 3 || createTeam.isPending} onClick={() => createTeam.mutate({ name: teamName, description: teamDescription.trim() || undefined })} className="w-full bg-teal-700 font-bold hover:bg-teal-800">{createTeam.isPending ? "جارٍ الإنشاء…" : "إنشاء الفريق"}</Button></div></CardContent></Card>
        <Card className="border-slate-100 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2 text-lg font-black"><UsersRound className="h-5 w-5 text-violet-700" />إسناد متدرب لفريق</CardTitle></CardHeader><CardContent><div className="space-y-3"><select value={selectedUserId} onChange={event => setSelectedUserId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"><option value="">اختر مستخدماً مسجلاً</option>{overview.data.users.map(user => <option key={user.userId} value={String(user.userId)}>{user.displayName}{user.groupId ? " — له فريق حالياً" : ""}</option>)}</select><select value={selectedGroupId} onChange={event => setSelectedGroupId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"><option value="">اختر فريقاً</option>{teams.map(team => <option key={team.groupId} value={String(team.groupId)}>{team.name}</option>)}</select><Button disabled={!selectedUserId || !selectedGroupId || assignUser.isPending} onClick={() => assignUser.mutate({ userId: Number(selectedUserId), groupId: Number(selectedGroupId) })} className="w-full bg-violet-700 font-bold hover:bg-violet-800">{assignUser.isPending ? "جارٍ الإسناد…" : "حفظ الإسناد"}</Button></div></CardContent></Card>
      </section>

      {teamError ? <Alert variant="destructive"><CircleAlert className="h-4 w-4" /><AlertTitle>تعذر حفظ التعديل</AlertTitle><AlertDescription>{teamError}</AlertDescription></Alert> : null}

      <section className="grid gap-5 xl:grid-cols-2">
        {teams.map(team => <Card key={team.groupId} className="border-slate-100 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-black text-slate-950">{team.name}</h2><p className="mt-1 min-h-5 text-xs text-slate-500">{team.description || "لا يوجد وصف للفريق."}</p></div><Badge className={readinessTone(team.averageReadiness)}>{readinessText(team.averageReadiness)}</Badge></div><div className="mt-6 grid grid-cols-3 gap-3"><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black text-slate-900">{team.trainingMemberCount}</p><p className="mt-1 text-[11px] text-slate-500">مُسندون</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black text-slate-900">{team.engagedMemberCount}</p><p className="mt-1 text-[11px] text-slate-500">بدؤوا التدريب</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-xl font-black text-slate-900">{team.privacyThresholdMet ? `${team.completionRate}%` : "—"}</p><p className="mt-1 text-[11px] text-slate-500">إتمام الهدف</p></div></div>{team.privacyThresholdMet ? <div className="mt-5"><div className="flex items-center justify-between text-sm"><span className="font-bold text-slate-700">متوسط الجاهزية</span><span className="font-black text-teal-700">{team.averageReadiness}%</span></div><Progress value={team.averageReadiness ?? 0} className="mt-2 h-2 bg-slate-100 [&>div]:bg-teal-600" /><div className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-teal-50 p-2"><p className="font-black text-teal-800">{team.averageQuizScore}%</p><p className="mt-1 text-[10px] text-teal-700">اختبار</p></div><div className="rounded-xl bg-violet-50 p-2"><p className="font-black text-violet-800">{team.averageScenarioCorrect}/3</p><p className="mt-1 text-[10px] text-violet-700">محاكاة</p></div><div className="rounded-xl bg-amber-50 p-2"><p className="font-black text-amber-800">{team.achievementCount}</p><p className="mt-1 text-[10px] text-amber-700">إنجازات</p></div></div></div> : <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600"><LockKeyhole className="mb-2 h-4 w-4 text-slate-500" />تحتاج هذه المجموعة إلى ثلاثة متدربين ذوي تقدم محفوظ لفتح المؤشرات المقارنة.</div>}<div className="mt-5 flex gap-2 rounded-2xl bg-slate-50 p-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" /><p className="text-xs leading-6 text-slate-600">{team.recommendation}</p></div></CardContent></Card>)}
      </section>

      {!teams.length ? <Card className="border-dashed border-slate-200"><CardContent className="py-12 text-center"><UsersRound className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-4 font-black text-slate-800">أنشئ أول فريق تدريبي</h2><p className="mt-2 text-sm text-slate-500">بعد إنشاء الفريق، اسند له مستخدمين مسجلين ثم تظهر النتائج المجمعة تلقائياً عند بدء التدريب.</p></CardContent></Card> : null}

      <div className="flex items-center gap-2 text-xs text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-600" />لا توجد درجات فردية أو إجابات أو أسماء متدربين داخل بطاقات المقارنة.</div>
    </div>
  );
}
