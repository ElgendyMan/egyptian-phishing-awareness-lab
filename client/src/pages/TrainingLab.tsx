import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/_core/hooks/useAuth";
import { Progress } from "@/components/ui/progress";
import { startLogin } from "@/const";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import {
  analyzeTrainingUrl,
  calculateReadiness,
  nextTrainingRecommendation,
  quizQuestions,
  scoreQuiz,
  trainingScenarios,
  type RiskLevel,
} from "@/lib/training";
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  BookOpenCheck,
  BrainCircuit,
  Check,
  ChevronLeft,
  CircleAlert,
  Clock3,
  ExternalLink,
  Flag,
  Gauge,
  KeyRound,
  Link2,
  MailWarning,
  MousePointerClick,
  RefreshCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Decision = "مشبوهة" | "آمنة";
type LabState = {
  decisions: Record<string, Decision | undefined>;
  quizAnswers: Record<string, number | undefined>;
  urlChecks: number;
  completedSessions: string[];
  streakDays: number;
  lastCompletedDate?: string;
};

const defaultState: LabState = { decisions: {}, quizAnswers: {}, urlChecks: 0, completedSessions: [], streakDays: 0 };

const riskStyles: Record<RiskLevel, { label: string; className: string }> = {
  low: { label: "قراءة أولية هادئة", className: "bg-emerald-100 text-emerald-800" },
  medium: { label: "تحتاج تحقق إضافي", className: "bg-amber-100 text-amber-800" },
  high: { label: "مؤشرات قوية للتوقف", className: "bg-rose-100 text-rose-800" },
};

function toProgressPayload(state: LabState) {
  const decisions = Object.fromEntries(Object.entries(state.decisions).filter(([, value]) => value !== undefined)) as Record<string, Decision>;
  const quizAnswers = Object.fromEntries(Object.entries(state.quizAnswers).filter(([, value]) => value !== undefined)) as Record<string, number>;
  const scenarioCorrect = trainingScenarios.filter(scenario => decisions[scenario.id] === scenario.category).length;
  const quiz = scoreQuiz(quizAnswers);
  return {
    decisions,
    quizAnswers,
    urlChecks: state.urlChecks,
    scenarioCorrect,
    quizScore: quiz.percentage,
    readiness: calculateReadiness({ scenarioCorrect, scenarioTotal: trainingScenarios.length, quizScore: quiz.percentage, urlChecks: state.urlChecks }),
  };
}

function readinessLabel(score: number) {
  if (score >= 85) return "مستعد لتمييز أغلب الإشارات";
  if (score >= 60) return "تبني أساساً عملياً جيداً";
  return "ابدأ بالخطوات الأساسية";
}

export default function TrainingLab() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const progressQuery = trpc.training.progress.useQuery(undefined, { enabled: isAuthenticated, retry: false, refetchOnWindowFocus: false });
  const [state, setState] = useState<LabState>(defaultState);
  const [activeScenarioId, setActiveScenarioId] = useState(trainingScenarios[0].id);
  const [urlInput, setUrlInput] = useState("");
  const [didCheckUrl, setDidCheckUrl] = useState(false);
  const [showQuizResults, setShowQuizResults] = useState(false);
  const [remoteStateLoaded, setRemoteStateLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "restoring" | "restored" | "saving" | "saved" | "error">("idle");
  const [teamCode, setTeamCode] = useState("");

  const saveProgressMutation = trpc.training.saveProgress.useMutation({
    onMutate: () => setSyncStatus("saving"),
    onSuccess: () => setSyncStatus("saved"),
    onError: () => {
      setSyncStatus("error");
      toast.error("تعذر حفظ التقدم الآن. جرّب مرة أخرى بعد قليل.");
    },
  });
  const completeSessionMutation = trpc.training.completeSession.useMutation({
    onSuccess: async data => {
      setState({ ...data.state });
      await utils.training.progress.invalidate();
      toast.success("اتسجلت جلسة التدريب واتحدّثت إنجازاتك.");
    },
    onError: () => toast.error("تعذر تسجيل الجلسة. لم نفقد تقدمك داخل الصفحة."),
  });
  const resetProgressMutation = trpc.training.resetProgress.useMutation({
    onSuccess: async data => {
      setState({ ...data.state });
      setShowQuizResults(false);
      setDidCheckUrl(false);
      await utils.training.progress.invalidate();
      toast.success("تمت إعادة ضبط تقدمك المحفوظ.");
    },
    onError: () => toast.error("تعذر إعادة ضبط التقدم المحفوظ."),
  });
  const joinTeamMutation = trpc.training.joinTeam.useMutation({
    onSuccess: async data => {
      setTeamCode("");
      await utils.training.progress.invalidate();
      toast.success(data.alreadyJoined ? `أنت بالفعل ضمن فريق ${data.team.name}.` : `تم انضمامك لفريق ${data.team.name}.`);
    },
    onError: error => toast.error(error.message || "تعذر الانضمام بهذا الرمز."),
  });

  useEffect(() => {
    if (!isAuthenticated) {
      setRemoteStateLoaded(false);
      setSyncStatus("idle");
      return;
    }
    if (progressQuery.isFetching) setSyncStatus("restoring");
    if (progressQuery.error) setSyncStatus("error");
    if (!progressQuery.data) return;
    setState({ ...progressQuery.data.state });
    setRemoteStateLoaded(true);
    setSyncStatus("restored");
  }, [isAuthenticated, progressQuery.data, progressQuery.error, progressQuery.isFetching]);

  useEffect(() => {
    if (!isAuthenticated || !remoteStateLoaded) return;
    saveProgressMutation.mutate(toProgressPayload(state));
    // Progress is deliberately saved only when the signed-in learner changes their in-product state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, isAuthenticated, remoteStateLoaded]);

  const activeScenario = trainingScenarios.find(scenario => scenario.id === activeScenarioId) ?? trainingScenarios[0];
  const decision = state.decisions[activeScenario.id];
  const scenarioCorrect = trainingScenarios.filter(scenario => state.decisions[scenario.id] === scenario.category).length;
  const quiz = scoreQuiz(state.quizAnswers);
  const readiness = calculateReadiness({ scenarioCorrect, scenarioTotal: trainingScenarios.length, quizScore: quiz.percentage, urlChecks: state.urlChecks });
  const recommendation = nextTrainingRecommendation({ scenarioCorrect, scenarioTotal: trainingScenarios.length, quizScore: quiz.percentage, urlChecks: state.urlChecks });
  const linkAnalysis = useMemo(() => analyzeTrainingUrl(urlInput), [urlInput]);
  const completedSkills = [scenarioCorrect === trainingScenarios.length, state.urlChecks >= 2, quiz.percentage >= 75].filter(Boolean).length;
  const today = new Date().toLocaleDateString("en-CA");

  const updateState = (updater: (current: LabState) => LabState) => setState(current => updater(current));

  const submitDecision = (value: Decision) => {
    updateState(current => ({
      ...current,
      decisions: { ...current.decisions, [activeScenario.id]: value },
    }));
  };

  const runUrlCheck = () => {
    if (!urlInput.trim()) return;
    if (!didCheckUrl) {
      updateState(current => ({ ...current, urlChecks: current.urlChecks + 1 }));
      setDidCheckUrl(true);
    }
  };

  const saveQuizAnswer = (questionId: string, answer: number) => {
    setShowQuizResults(false);
    updateState(current => ({ ...current, quizAnswers: { ...current.quizAnswers, [questionId]: answer } }));
  };

  const finishSession = () => {
    if (!isAuthenticated) return startLogin();
    completeSessionMutation.mutate({ dayKey: today });
  };

  return (
    <div className="min-h-screen bg-[#f5fbfb] text-slate-900" dir="rtl">
      <header className="sticky top-0 z-30 border-b border-teal-100/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 font-black tracking-tight text-slate-950">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-lg shadow-teal-700/20"><ShieldCheck className="h-5 w-5" /></span>
            <span>مختبر الوعي</span>
          </Link>
          <div className="flex items-center gap-2">
            {isAuthenticated ? <Badge variant="secondary" className={cn("hidden border-0 px-3 py-1 sm:inline-flex", syncStatus === "error" ? "bg-rose-50 text-rose-800" : "bg-teal-50 text-teal-800")}><BadgeCheck className="ml-1.5 h-3.5 w-3.5" />{syncStatus === "restoring" ? "جارٍ استعادة تقدمك" : syncStatus === "saving" ? "جارٍ حفظ تقدمك" : syncStatus === "error" ? "تعذر مزامنة التقدم" : syncStatus === "restored" ? "تمت استعادة تقدمك" : syncStatus === "saved" ? "تم حفظ تقدمك" : progressQuery.data?.team?.name ?? "تقدمك محفوظ بحسابك"}</Badge> : <Button onClick={() => startLogin()} variant="outline" size="sm" className="hidden border-teal-200 text-teal-800 sm:inline-flex">سجّل دخولك للحفظ الدائم</Button>}
            <Link href="/dashboard"><Button variant="ghost" size="sm" className="font-bold text-slate-600">لوحة الإدارة<ChevronLeft className="mr-1 h-4 w-4" /></Button></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        {isAuthenticated && progressQuery.error ? <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><span>تعذر استعادة تقدمك المحفوظ حالياً. يمكنك الاستمرار وسنحاول الحفظ عند أي تعديل جديد.</span><Button onClick={() => progressQuery.refetch()} variant="outline" size="sm" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100">إعادة المحاولة</Button></div> : null}
        <section className="mb-5 rounded-2xl border border-teal-100 bg-white p-4 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-5">
          <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><KeyRound className="h-5 w-5" /></span><div><h2 className="font-black text-slate-900">انضم لفريقك برمز آمن</h2><p className="mt-1 text-xs leading-5 text-slate-500">اطلب الرمز من مدير فريقك فقط. يمكن للمدير إلغاء الرمز أو تحديد صلاحيته وعدد استخداماته.</p></div></div>
          {isAuthenticated ? <div className="mt-4 flex gap-2 sm:mt-0"><Input value={teamCode} onChange={event => setTeamCode(event.target.value.toUpperCase())} placeholder={progressQuery.data?.team?.name ? `فريقك: ${progressQuery.data.team.name}` : "اكتب رمز الفريق"} maxLength={32} className="h-10 min-w-0 sm:w-52" dir="ltr" /><Button disabled={teamCode.trim().length < 6 || joinTeamMutation.isPending} onClick={() => joinTeamMutation.mutate({ code: teamCode })} className="h-10 shrink-0 bg-teal-700 font-bold hover:bg-teal-800">{joinTeamMutation.isPending ? "جارٍ الانضمام…" : "انضم"}</Button></div> : <Button onClick={() => startLogin()} className="mt-4 bg-teal-700 font-bold hover:bg-teal-800 sm:mt-0">سجّل دخولك للانضمام</Button>}
        </section>
        <section className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-8 text-white shadow-2xl shadow-slate-950/15 sm:px-9 sm:py-11">
          <div className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-teal-400/20 blur-3xl" />
          <div className="absolute -bottom-20 right-1/4 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="relative grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-end">
            <div>
              <div className="mb-4 flex items-center gap-2 text-sm font-bold text-teal-300"><BrainCircuit className="h-4 w-4" />مختبر شخصي ضد التصيد</div>
              <h1 className="max-w-3xl text-3xl font-black leading-[1.25] sm:text-5xl">درّب عينك قبل ما أي رسالة تحاول تستعجلك.</h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">محاكاة غير قابلة للإرسال، قراءة محلية للروابط، اختبار بملاحظات فورية، وخطة تتغير تلقائياً حسب قراراتك. لا نفتح روابط ولا نطلب منك بيانات حساسة. {isAuthenticated ? "تقدمك وإنجازاتك محفوظة بحسابك." : "سجّل دخولك لحفظ تقدمك وإنجازاتك بشكل دائم."}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#inbox"><Button className="bg-teal-400 font-black text-slate-950 hover:bg-teal-300">ابدأ المحاكاة<ArrowLeft className="mr-2 h-4 w-4" /></Button></a>
                <a href="#response"><Button variant="outline" className="border-white/20 bg-white/5 font-bold text-white hover:bg-white/10 hover:text-white">لو شكيت في رسالة، أعمل إيه؟</Button></a>
              </div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/10 p-5 backdrop-blur">
              <div className="flex items-center justify-between"><span className="text-sm font-bold text-slate-200">مؤشر الجاهزية</span><Gauge className="h-5 w-5 text-teal-300" /></div>
              <div className="mt-4 flex items-end justify-between gap-3"><strong className="text-5xl font-black">{readiness}<span className="text-xl text-teal-300">%</span></strong><Badge className="border-0 bg-white/10 text-white hover:bg-white/10">{readinessLabel(readiness)}</Badge></div>
              <Progress value={readiness} className="mt-4 h-2 bg-white/10 [&>div]:bg-teal-300" />
              <p className="mt-4 text-xs leading-6 text-slate-300">المؤشر تعليمي ويقيس أداءك داخل هذا المختبر فقط، وليس حكماً على أمنك الفعلي.</p>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "سيناريوهات تم حلها", value: `${scenarioCorrect}/${trainingScenarios.length}`, icon: MailWarning, tone: "bg-rose-50 text-rose-700" },
            { label: "درجة الاختبار", value: `${quiz.percentage}%`, icon: Target, tone: "bg-violet-50 text-violet-700" },
            { label: "فحوصات محلية", value: state.urlChecks, icon: SearchCheck, tone: "bg-amber-50 text-amber-700" },
            { label: "سلسلة التدريب", value: `${state.streakDays} أيام`, icon: Trophy, tone: "bg-teal-50 text-teal-700" },
          ].map(item => {
            const Icon = item.icon;
            return <Card key={item.label} className="border-slate-100 bg-white shadow-sm"><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs font-bold text-slate-500">{item.label}</p><p className="mt-2 text-2xl font-black text-slate-950">{item.value}</p></div><span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", item.tone)}><Icon className="h-5 w-5" /></span></CardContent></Card>;
          })}
        </section>

        <section id="inbox" className="mt-9 grid scroll-mt-24 gap-6 xl:grid-cols-[0.84fr_1.16fr]">
          <Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><MailWarning className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">1. صندوق وارد تدريبي</h2><p className="mt-1 text-xs leading-5 text-slate-500">صنّف كل رسالة. لا توجد رسائل حقيقية أو إرسال فعلي.</p></div></div><div className="mt-5 space-y-2">{trainingScenarios.map(scenario => {
            const isActive = scenario.id === activeScenario.id;
            const scenarioDecision = state.decisions[scenario.id];
            return <button type="button" key={scenario.id} onClick={() => setActiveScenarioId(scenario.id)} className={cn("w-full rounded-2xl border p-4 text-right transition-all", isActive ? "border-teal-300 bg-teal-50 shadow-sm" : "border-slate-100 bg-white hover:border-teal-200 hover:bg-slate-50")}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-black text-slate-800">{scenario.subject}</p><p className="mt-1 truncate text-xs text-slate-500">{scenario.sender}</p></div>{scenarioDecision ? <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full", scenarioDecision === scenario.category ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700")}>{scenarioDecision === scenario.category ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}</span> : <Badge variant="secondary" className="shrink-0 bg-slate-100 text-[10px] text-slate-500">{scenario.difficulty}</Badge>}</div></button>;
          })}</div></CardContent></Card>

          <Card className="overflow-hidden border-slate-100 bg-white shadow-sm"><CardContent className="p-0"><div className="border-b border-slate-100 bg-gradient-to-l from-slate-50 to-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><Badge variant="secondary" className="border-0 bg-slate-100 text-slate-600">{activeScenario.difficulty}</Badge><span className="text-xs font-bold text-slate-400">رسالة محاكاة — لا توجد روابط فعالة</span></div><p className="mt-6 text-sm font-bold text-slate-500">من: <span className="font-medium text-slate-700">{activeScenario.sender}</span></p><h3 className="mt-3 text-xl font-black text-slate-950 sm:text-2xl">{activeScenario.subject}</h3><p className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-600">{activeScenario.preview}</p></div><div className="p-6"><p className="text-sm font-black text-slate-800">قبل ما تقرر: هل الرسالة آمنة أم مشبوهة؟</p><div className="mt-4 flex flex-wrap gap-3"><Button onClick={() => submitDecision("مشبوهة")} className="bg-rose-600 font-bold hover:bg-rose-700"><ShieldAlert className="ml-2 h-4 w-4" />مشبوهة</Button><Button onClick={() => submitDecision("آمنة")} variant="outline" className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"><ShieldCheck className="ml-2 h-4 w-4" />آمنة</Button></div>{decision ? <div className={cn("mt-6 rounded-2xl border p-4", decision === activeScenario.category ? "border-emerald-100 bg-emerald-50" : "border-rose-100 bg-rose-50")}><div className="flex items-center gap-2 font-black"><span className={cn("flex h-6 w-6 items-center justify-center rounded-full", decision === activeScenario.category ? "bg-emerald-600 text-white" : "bg-rose-600 text-white")}>{decision === activeScenario.category ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}</span>{decision === activeScenario.category ? "قرار سليم" : "إعادة قراءة الإشارات"}</div><p className="mt-3 text-sm leading-7 text-slate-700">{activeScenario.explanation}</p><div className="mt-3 flex flex-wrap gap-2">{activeScenario.clues.map(clue => <Badge key={clue} variant="secondary" className="bg-white/80 text-slate-600">{clue}</Badge>)}</div></div> : null}</div></CardContent></Card>
        </section>

        <section className="mt-9 grid gap-6 xl:grid-cols-2">
          <Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Link2 className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">2. محلل روابط تعليمي</h2><p className="mt-1 text-xs leading-5 text-slate-500">يفحص النص محلياً فقط؛ لا يزور الرابط ولا يرسله إلى خدمة خارجية.</p></div></div><label className="mt-5 block text-xs font-bold text-slate-600" htmlFor="training-url">اكتب رابطاً تدريبياً أو مثالاً</label><div className="mt-2 flex gap-2" dir="ltr"><input id="training-url" value={urlInput} onChange={event => { setUrlInput(event.target.value); setDidCheckUrl(false); }} onKeyDown={event => { if (event.key === "Enter") runUrlCheck(); }} placeholder="secure-login.example/reset" className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-left text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100" /><Button onClick={runUrlCheck} className="h-11 bg-slate-900 font-bold hover:bg-slate-800">افحص</Button></div><button type="button" onClick={() => { setUrlInput("https://secure-login.xn--support-4ve.example/reset?otp=123"); setDidCheckUrl(false); }} className="mt-3 text-xs font-bold text-teal-700 hover:text-teal-800">جرّب مثالاً تدريبياً</button>{urlInput.trim() ? <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold text-slate-500">اسم الوجهة المقروء</p><p className="mt-1 break-all font-mono text-sm font-bold text-slate-800" dir="ltr">{linkAnalysis.host || "غير معروف"}</p></div><Badge className={cn("border-0 hover:bg-inherit", riskStyles[linkAnalysis.riskLevel].className)}>{riskStyles[linkAnalysis.riskLevel].label}</Badge></div><div className="mt-4 space-y-2">{linkAnalysis.signals.length ? linkAnalysis.signals.map(signal => <div key={signal.id} className="rounded-xl bg-white p-3"><p className="text-sm font-bold text-slate-800">{signal.label}</p><p className="mt-1 text-xs leading-5 text-slate-500">{signal.explanation}</p></div>) : <p className="rounded-xl bg-white p-3 text-sm leading-6 text-slate-600">{linkAnalysis.note}</p>}</div><p className="mt-3 text-xs leading-5 text-slate-500">{linkAnalysis.signals.length ? linkAnalysis.note : ""}</p></div> : null}</CardContent></Card>

          <Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><BookOpenCheck className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">3. مسار تقدّم واضح</h2><p className="mt-1 text-xs leading-5 text-slate-500">كل مرحلة تبني مهارة محددة، والنظام يرشح لك المرحلة التالية تلقائياً.</p></div></div><div className="mt-6 space-y-4">{[
            { index: "01", title: "لاحظ الإشارة", text: "فرّق بين الاستعجال، طلب الأسرار، وانتحال المرسل.", complete: scenarioCorrect === trainingScenarios.length },
            { index: "02", title: "تحقق باستقلال", text: "اقرأ اسم النطاق واستعمل القناة الرسمية بدلاً من الرابط الوارد.", complete: state.urlChecks >= 2 },
            { index: "03", title: "أبلغ بثقة", text: "ثبت قاعدة التوقف والإبلاغ عبر اجتياز الاختبار بدرجة 75% أو أعلى.", complete: quiz.percentage >= 75 },
          ].map(stage => <div key={stage.index} className="flex gap-3"><span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black", stage.complete ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500")}>{stage.complete ? <Check className="h-4 w-4" /> : stage.index}</span><div className="pt-0.5"><p className="text-sm font-black text-slate-800">{stage.title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{stage.text}</p></div></div>)}</div><div className="mt-6 rounded-2xl bg-teal-50 p-4"><div className="flex items-center gap-2 text-sm font-black text-teal-800"><Sparkles className="h-4 w-4" />التوصية المؤتمتة التالية</div><p className="mt-2 text-sm leading-7 text-teal-900">{recommendation}</p></div></CardContent></Card>
        </section>

        <section className="mt-9 grid gap-6 xl:grid-cols-[1.18fr_0.82fr]">
          <Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><BrainCircuit className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">4. اختبار قرار سريع</h2><p className="mt-1 text-xs leading-5 text-slate-500">خذ قرارك، ثم اقرأ التفسير. المعرفة هنا أهم من جمع النقاط.</p></div></div><Badge variant="secondary" className="border-0 bg-violet-50 text-violet-700">{quiz.correct}/{quiz.total} صحيحة</Badge></div><div className="mt-6 space-y-6">{quizQuestions.map((question, index) => { const selected = state.quizAnswers[question.id]; const isAnswered = selected !== undefined; return <div key={question.id} className="rounded-2xl border border-slate-100 p-4"><div className="flex gap-3"><span className="text-sm font-black text-violet-700">{String(index + 1).padStart(2, "0")}</span><p className="text-sm font-black leading-7 text-slate-800">{question.prompt}</p></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{question.choices.map((choice, choiceIndex) => <button type="button" key={choice} onClick={() => saveQuizAnswer(question.id, choiceIndex)} className={cn("rounded-xl border px-3 py-3 text-right text-sm transition", selected === choiceIndex ? "border-violet-400 bg-violet-50 font-bold text-violet-900" : "border-slate-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/40")}>{choice}</button>)}</div>{isAnswered && showQuizResults ? <p className={cn("mt-3 rounded-xl p-3 text-xs leading-6", selected === question.correctIndex ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}><b>{selected === question.correctIndex ? "إجابة صحيحة: " : "راجع الفكرة: "}</b>{question.explanation}</p> : null}</div>; })}</div><div className="mt-6 flex flex-wrap items-center gap-3"><Button onClick={() => setShowQuizResults(true)} disabled={Object.keys(state.quizAnswers).length < quizQuestions.length} className="bg-violet-700 font-bold hover:bg-violet-800">اعرض التقييم والتفسير</Button><span className="text-xs text-slate-500">لا تظهر النتيجة قبل الإجابة عن كل الأسئلة.</span></div>{showQuizResults ? <div className="mt-5 rounded-2xl bg-violet-50 p-4"><p className="font-black text-violet-900">نتيجتك: {quiz.percentage}%</p><p className="mt-1 text-sm leading-6 text-violet-800">{quiz.percentage >= 75 ? "ممتاز. ثبّت المهارة بمراجعة خطوات الإبلاغ." : "راجع الملاحظات الفورية ثم أعد الإجابة. الهدف هو القرار الصحيح تحت الضغط."}</p></div> : null}</CardContent></Card>

          <div className="space-y-6"><Card id="response" className="scroll-mt-24 border-slate-100 bg-white shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700"><Flag className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">5. مسار الاستجابة</h2><p className="mt-1 text-xs leading-5 text-slate-500">خطوات قصيرة تساعدك ما تتصرفش تحت ضغط.</p></div></div><ol className="mt-5 space-y-4">{[
              ["توقف", "لا تنقر الرابط ولا تفتح المرفق ولا تدخل بيانات."],
              ["تحقق", "افتح القناة الرسمية أو تواصل من رقم/بريد معروف لديك."],
              ["أبلغ", "استخدم قناة الإبلاغ المعتمدة داخل المؤسسة مع لقطة أو بيانات الرسالة."],
              ["احتوِ", "لو أدخلت بيانات، غيّر كلمة المرور من البوابة الرسمية وأبلغ الفريق فوراً."],
            ].map(([title, text], index) => <li key={title} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-50 text-xs font-black text-rose-700">{index + 1}</span><div><p className="text-sm font-black text-slate-800">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{text}</p></div></li>)}</ol></CardContent></Card>

            <Card className="border-0 bg-teal-700 text-white shadow-lg shadow-teal-700/20"><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm font-black">6. ثبّت جلستك</p><p className="mt-1 text-xs leading-5 text-teal-100">{isAuthenticated ? "محفوظة بحسابك وتستمر معك على الأجهزة المختلفة." : "سجّل دخولك لحفظ جلستك وإنجازاتك بشكل دائم."}</p></div><Award className="h-7 w-7 text-teal-200" /></div><div className="mt-5 grid grid-cols-3 gap-3"><div className="rounded-xl bg-white/10 p-3"><p className="text-2xl font-black">{completedSkills}/3</p><p className="mt-1 text-xs text-teal-100">مهارات مكتملة</p></div><div className="rounded-xl bg-white/10 p-3"><p className="text-2xl font-black">{state.completedSessions.length}</p><p className="mt-1 text-xs text-teal-100">جلسات محفوظة</p></div><div className="rounded-xl bg-white/10 p-3"><p className="text-2xl font-black">{progressQuery.data?.achievements.length ?? 0}</p><p className="mt-1 text-xs text-teal-100">إنجازات</p></div></div><Button disabled={authLoading || completeSessionMutation.isPending} onClick={finishSession} className="mt-5 w-full bg-white font-black text-teal-800 hover:bg-teal-50"><BadgeCheck className="ml-2 h-4 w-4" />{isAuthenticated ? completeSessionMutation.isPending ? "جارٍ الحفظ..." : "تسجيل جلسة التدريب" : "سجّل دخولك للحفظ"}</Button>{saveProgressMutation.isPending ? <p className="mt-3 text-center text-xs text-teal-100">جارٍ حفظ تقدمك...</p> : state.completedSessions.length ? <p className="mt-3 text-center text-xs text-teal-100">آخر جلسة: {state.completedSessions[0]}</p> : null}</CardContent></Card>
          </div>
        </section>

        <section className="mt-9 grid gap-4 md:grid-cols-3"><Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5"><Clock3 className="h-5 w-5 text-teal-700" /><h3 className="mt-4 font-black text-slate-900">7. قرارات بدون استعجال</h3><p className="mt-2 text-sm leading-7 text-slate-500">القاعدة العملية: خذ عشر ثوانٍ قبل أي طلب مفاجئ. الضغط الزائف يصبح أضعف لما توقف.</p></CardContent></Card><Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5"><MousePointerClick className="h-5 w-5 text-violet-700" /><h3 className="mt-4 font-black text-slate-900">8. لا توجد نقرات فعلية</h3><p className="mt-2 text-sm leading-7 text-slate-500">المحتوى تعليمي بالكامل. لا يرسل رسائل، لا يجمع كلمات مرور، ولا يفتح أي رابط.</p></CardContent></Card><Card className="border-slate-100 bg-white shadow-sm"><CardContent className="p-5"><CircleAlert className="h-5 w-5 text-rose-700" /><h3 className="mt-4 font-black text-slate-900">9. خصوصية القياس</h3><p className="mt-2 text-sm leading-7 text-slate-500">التقدم محفوظ بحساب المتدرب. لوحة المدير تعرض تجميع الفرق فقط، ولا تُظهر نتائج الأفراد.</p></CardContent></Card></section>

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-center text-xs leading-6 text-slate-500 sm:flex-row sm:text-right"><span>مختبر الوعي — مساحة تدريبية دفاعية تساعدك تتوقف، تتحقق، وتبلغ.</span>{isAuthenticated ? <button type="button" disabled={resetProgressMutation.isPending} onClick={() => resetProgressMutation.mutate()} className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-rose-700 disabled:opacity-60"><RefreshCcw className="h-3.5 w-3.5" />{resetProgressMutation.isPending ? "جارٍ إعادة الضبط..." : "إعادة ضبط تقدمي المحفوظ"}</button> : <button type="button" onClick={() => startLogin()} className="inline-flex items-center gap-1 font-bold text-teal-700 hover:text-teal-800"><BadgeCheck className="h-3.5 w-3.5" />سجّل دخولك للحفظ الدائم</button>}</footer>
      </main>
    </div>
  );
}
