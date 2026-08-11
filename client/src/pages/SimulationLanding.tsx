import { Button } from "@/components/ui/button";
import { scenarioByKey } from "@/lib/scenarios";
import { trpc } from "@/lib/trpc";
import { AlertCircle, BadgeCheck, CheckCircle2, Flag, LockKeyhole, Mail, MousePointerClick, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useRoute } from "wouter";

export default function SimulationLanding() {
  const [, params] = useRoute("/training/:code");
  const code = params?.code ?? "";
  const context = trpc.awareness.landing.context.useQuery({ code }, { enabled: Boolean(code) });
  const interaction = trpc.awareness.landing.interaction.useMutation();
  const [reported, setReported] = useState(false);
  useEffect(() => { if (context.data) { interaction.mutate({ code, type: "opened" }); interaction.mutate({ code, type: "clicked" }); } }, [context.data, code]);
  if (context.isLoading) return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">جارٍ فتح التدريب...</div>;
  if (!context.data) return <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6"><div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-sm"><AlertCircle className="mx-auto h-10 w-10 text-amber-500" /><h1 className="mt-4 text-xl font-black text-slate-900">رابط التدريب غير متاح</h1><p className="mt-3 text-sm leading-6 text-slate-500">قد تكون الحملة غير نشطة أو انتهت صلاحية رابطها.</p></div></div>;
  const scenario = scenarioByKey(context.data.scenarioKey);
  const ScenarioIcon = scenario.icon;
  function report() { interaction.mutate({ code, type: "reported" }); setReported(true); }
  return <main className="min-h-screen bg-[radial-gradient(circle_at_top,_#ccfbf1,_#f8fafc_42%)] p-5 sm:p-10" dir="rtl"><div className="mx-auto max-w-xl"><div className="mb-5 flex items-center justify-between px-2 text-xs font-bold text-slate-500"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-teal-700" />بيئة تدريبية محمية</span><span>وعي رقمي</span></div><section className="overflow-hidden rounded-3xl border border-white bg-white shadow-2xl shadow-teal-950/10"><div className="border-b border-slate-100 p-6"><div className="flex items-start gap-4"><div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${scenario.accent}`}><ScenarioIcon className="h-5 w-5" /></div><div className="min-w-0"><p className="text-xs text-slate-400">من: {scenario.sender}</p><h1 className="mt-1 text-lg font-black leading-7 text-slate-900">{scenario.subject}</h1></div></div></div><div className="p-6"><div className="rounded-2xl bg-slate-50 p-5"><Mail className="h-5 w-5 text-teal-700" /><p className="mt-4 text-sm leading-7 text-slate-600">{context.data.customMessage || "هذه رسالة تدريبية ضمن برنامج توعوي مصرح به. لاحظ الإحساس بالاستعجال وراجع المصدر قبل اتخاذ أي إجراء."}</p></div><div className="mt-6 rounded-2xl border border-teal-100 bg-teal-50 p-5"><div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" /><div><h2 className="font-black text-teal-950">تدريب توعوي: لقد وصلت إلى الرابط</h2><p className="mt-2 text-sm leading-6 text-teal-900">لا توجد أي صفحة تسجيل دخول هنا، ولم تُجمع أو تُطلب منك كلمات مرور أو رموز أو بيانات شخصية.</p></div></div></div><div className="mt-6 grid gap-3 sm:grid-cols-2"><Button onClick={report} disabled={reported} className="bg-teal-700 hover:bg-teal-800"><Flag className="ml-2 h-4 w-4" />{reported ? "تم تسجيل الإبلاغ" : "أبلغ عن الرسالة"}</Button><div className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-bold text-slate-600"><MousePointerClick className="h-4 w-4" />توقف، تحقق، ثم تصرف</div></div></div><div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50 p-5 text-xs leading-5 text-slate-500"><LockKeyhole className="h-4 w-4 shrink-0 text-teal-700" />يتم قياس الزيارة والنقر والإبلاغ فقط عبر معرف تدريبي عشوائي، دون بيانات حساسة.</div></section><p className="mt-5 text-center text-sm font-bold text-teal-900">الدرس: {scenario.lesson}</p></div></main>;
}
