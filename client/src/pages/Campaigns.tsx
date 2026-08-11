import { EmptyPanel } from "@/components/EmptyPanel";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { scenarios } from "@/lib/scenarios";
import { trpc } from "@/lib/trpc";
import { AlertCircle, CheckCircle2, ClipboardCheck, Play, Plus, Send, ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

export default function Campaigns() {
  const utils = trpc.useUtils();
  const groups = trpc.awareness.groups.list.useQuery();
  const campaigns = trpc.awareness.campaigns.list.useQuery();
  const create = trpc.awareness.campaigns.create.useMutation({ onSuccess: result => { toast.success(`تم إنشاء الحملة وتخصيص ${result.assigned} مشارك مجهّل.`); utils.awareness.campaigns.list.invalidate(); utils.awareness.dashboard.invalidate(); setTitle(""); setMessage(""); }, onError: error => toast.error(error.message || "تعذر إنشاء الحملة. حاول مرة أخرى.") });
  const activate = trpc.awareness.campaigns.activate.useMutation({ onSuccess: () => { toast.success("تم تنشيط الحملة داخل بيئة التدريب."); utils.awareness.campaigns.list.invalidate(); utils.awareness.dashboard.invalidate(); }, onError: error => toast.error(error.message || "تعذر تنشيط الحملة.") });
  const [title, setTitle] = useState("");
  const [scenarioKey, setScenarioKey] = useState<(typeof scenarios)[number]["key"]>("data-update");
  const [groupId, setGroupId] = useState("");
  const [message, setMessage] = useState("");
  const [authorized, setAuthorized] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!groupId) return toast.error("اختر مجموعة مستهدفة أولاً.");
    if (!authorized) return toast.error("يلزم تأكيد التفويض التنظيمي قبل إنشاء الحملة.");
    create.mutate({ title, scenarioKey, targetGroupId: Number(groupId), customMessage: message || undefined, authorizationConfirmed: true });
  }

  if (groups.isError || campaigns.isError) return <div className="page-shell"><PageHeader eyebrow="إدارة المحاكاة" title="حملات واعية، بلا انتحال" description="كل حملة مبنية على سيناريو صناعي، ولا تتضمن أي حقول تسجيل دخول أو جمع كلمات مرور." /><EmptyPanel icon={<AlertCircle className="h-5 w-5" />} title="تعذر تحميل إدارة الحملات" description={(groups.error ?? campaigns.error)?.message || "تحقق من اتصال قاعدة البيانات ثم حدّث الصفحة."} /></div>;

  return <div className="page-shell">
    <PageHeader eyebrow="إدارة المحاكاة" title="حملات واعية، بلا انتحال" description="كل حملة مبنية على سيناريو صناعي، ولا تتضمن أي حقول تسجيل دخول أو جمع كلمات مرور. التنشيط هنا يجهز تدريب الرابط فقط ولا يرسل رسائل خارج المنصة." />
    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.35fr]">
      <Card className="h-fit border-slate-100 shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Plus className="h-5 w-5 text-teal-700" />إنشاء حملة جديدة</CardTitle></CardHeader><CardContent>
        <form className="space-y-5" onSubmit={submit}>
          <div className="space-y-2"><Label htmlFor="title">اسم الحملة</Label><Input id="title" value={title} onChange={event => setTitle(event.target.value)} placeholder="مثال: توعية الربع الثالث" required /></div>
          <div className="space-y-2"><Label htmlFor="scenario">السيناريو التدريبي</Label><select id="scenario" value={scenarioKey} onChange={event => setScenarioKey(event.target.value as typeof scenarioKey)} className="field-select">{scenarios.map(scenario => <option key={scenario.key} value={scenario.key}>{scenario.title}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="group">المجموعة المستهدفة</Label><select id="group" value={groupId} onChange={event => setGroupId(event.target.value)} className="field-select"><option value="">اختر مجموعة</option>{(groups.data ?? []).map(group => <option key={group.id} value={group.id}>{group.name} — {group.participantCount} مشارك</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="message">صياغة تعليمية مخصصة <span className="text-slate-400">اختياري</span></Label><Textarea id="message" value={message} onChange={event => setMessage(event.target.value)} placeholder="أضف سياقاً تعليمياً، لا نصاً منتحلاً لجهة حقيقية." className="min-h-24" /></div>
          <label className="flex gap-3 rounded-xl border border-teal-100 bg-teal-50/70 p-3 text-sm leading-6 text-slate-700"><Checkbox checked={authorized} onCheckedChange={value => setAuthorized(value === true)} className="mt-1" /><span><b className="text-teal-900">أؤكد وجود تفويض مكتوب.</b><br />وأؤكد عدم استخدام أي هوية أو علامة أو بيانات حقيقية في الحملة.</span></label>
          <Button type="submit" disabled={create.isPending || groups.isLoading} className="w-full bg-teal-700 hover:bg-teal-800"><Send className="ml-2 h-4 w-4" />{create.isPending ? "جارٍ الإنشاء..." : "إنشاء حملة مصرح بها"}</Button>
        </form>
      </CardContent></Card>
      <section>
        <div className="mb-4 flex items-center gap-2 text-sm text-slate-500"><ShieldCheck className="h-4 w-4 text-teal-700" />نتائج الحملة تُحفظ بمعرّفات تدريبية فقط.</div>
        {campaigns.isLoading ? <div className="h-64 animate-pulse rounded-2xl bg-slate-100" /> : !(campaigns.data?.length) ? <EmptyPanel icon={<ClipboardCheck className="h-5 w-5" />} title="لا توجد حملات حالياً" description="أنشئ أول حملة بعد إضافة مجموعة مشاركين مجهّلين." /> : <div className="space-y-3">{campaigns.data.map(campaign => {
          const scenario = scenarios.find(item => item.key === campaign.scenarioKey);
          return <Card key={campaign.id} className="border-slate-100 shadow-sm"><CardContent className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-black text-slate-900">{campaign.title}</h2><Badge className={campaign.status === "active" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-600 hover:bg-slate-100"}>{campaign.status === "active" ? "نشطة" : campaign.status === "draft" ? "مسودة" : "مكتملة"}</Badge></div><p className="mt-2 text-sm text-slate-500">{scenario?.title ?? "سيناريو تدريبي"} · {campaign.metrics?.assigned ?? 0} مشارك · نقر {campaign.metrics?.clickRate ?? 0}%</p></div>{campaign.status === "draft" ? <Button onClick={() => activate.mutate({ campaignId: campaign.id })} disabled={activate.isPending} variant="outline" className="border-teal-200 text-teal-800 hover:bg-teal-50"><Play className="ml-2 h-4 w-4" />تنشيط داخلي</Button> : <div className="flex items-center gap-2 text-sm font-bold text-emerald-700"><CheckCircle2 className="h-4 w-4" />تفويض موثق</div>}</CardContent></Card>;
        })}</div>}
      </section>
    </div>
  </div>;
}
