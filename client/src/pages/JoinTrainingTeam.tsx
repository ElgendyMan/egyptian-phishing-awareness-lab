import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, KeyRound, ShieldCheck, UserRoundCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

export default function JoinTrainingTeam() {
  const { isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const [code, setCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("code")?.trim().toUpperCase().slice(0, 32) ?? "";
  });
  const joinMutation = trpc.training.joinTeam.useMutation({
    onSuccess: async data => {
      setCode("");
      await utils.training.progress.invalidate();
      toast.success(data.alreadyJoined ? `أنت بالفعل ضمن فريق ${data.team.name}.` : `تم انضمامك لفريق ${data.team.name}.`);
    },
    onError: error => toast.error(error.message || "الرمز غير صالح أو لم يعد متاحاً."),
  });

  return <main className="min-h-screen w-full overflow-x-hidden bg-[#f5fbfb] px-4 py-8 text-slate-900 sm:py-14" dir="rtl">
    <div className="mx-auto w-full min-w-0 max-w-3xl">
      <Link href="/lab" className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 transition hover:text-teal-700"><ArrowLeft className="h-4 w-4" />العودة للمختبر</Link>
      <Card className="mt-6 w-full min-w-0 overflow-hidden border-slate-100 bg-white shadow-xl shadow-slate-900/5"><CardContent className="p-0"><section className="bg-slate-950 px-6 py-9 text-white sm:px-10"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-400 text-slate-950"><KeyRound className="h-6 w-6" /></div><p className="mt-6 text-sm font-bold text-teal-300">انضمام ذاتي آمن</p><h1 className="mt-2 break-words text-3xl font-black sm:text-4xl">انضم لفريقك برمز الدعوة.</h1><p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">الرمز يحدده المدير ويمكنه تحديد مدة صلاحيته وعدد مرات استخدامه أو إلغاؤه في أي وقت.</p></section><section className="p-6 sm:p-10">{loading ? <p className="text-sm font-bold text-slate-500">جارٍ التحقق من جلستك…</p> : !isAuthenticated ? <div><h2 className="text-xl font-black">سجل دخولك أولاً</h2><p className="mt-2 text-sm leading-7 text-slate-600">نربط انضمامك بحسابك حتى يظهر تقدمك ضمن مؤشرات فريقك المجمعة، بدون عرض نتائجك الفردية للمدير.</p><Button onClick={() => startLogin()} className="mt-6 bg-teal-700 font-bold hover:bg-teal-800"><UserRoundCheck className="ml-2 h-4 w-4" />تسجيل الدخول والمتابعة</Button></div> : <div><h2 className="text-xl font-black">أدخل رمز فريقك</h2><p className="mt-2 text-sm leading-7 text-slate-600">لا تدخل أي رمز وصلك من رسالة أو جهة غير موثوقة. اطلبه من مدير الفريق عبر قناة معتمدة.</p><div className="mt-6 flex flex-col gap-3 sm:flex-row" dir="ltr"><Input value={code} onChange={event => setCode(event.target.value.toUpperCase())} onKeyDown={event => { if (event.key === "Enter" && code.trim().length >= 6) joinMutation.mutate({ code }); }} maxLength={32} placeholder="SAFEJOIN1234" className="h-12 min-w-0 flex-1 text-center font-mono tracking-widest" /><Button disabled={code.trim().length < 6 || joinMutation.isPending} onClick={() => joinMutation.mutate({ code })} className="h-12 bg-teal-700 px-6 font-bold hover:bg-teal-800">{joinMutation.isPending ? "جارٍ التحقق…" : "انضم للفريق"}</Button></div><div className="mt-6 flex gap-3 rounded-2xl bg-teal-50 p-4 text-teal-900"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" /><p className="text-xs leading-6">لا تُعرض درجاتك أو إجاباتك للمدير. تظهر فقط مؤشرات الفريق بعد توافر حد الخصوصية المقرر.</p></div></div>}</section></CardContent></Card>
    </div>
  </main>;
}
