import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { privacyPromise, scenarios } from "@/lib/scenarios";
import { BookOpenCheck, CheckCircle2, MailWarning } from "lucide-react";

export default function Library() {
  const PromiseIcon = privacyPromise.icon;
  return <div className="page-shell"><PageHeader eyebrow="مكتبة المحتوى" title="سيناريوهات صناعية قابلة للتخصيص" description="هذه القوالب للتدريب الداخلي فقط. كل أسماء المرسلين والخدمات افتراضية، ولا تمثل مؤسسة أو علامة تجارية حقيقية." />
    <div className="mb-6 flex gap-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 text-sm leading-6 text-teal-900"><PromiseIcon className="mt-0.5 h-5 w-5 shrink-0" /><p><b>{privacyPromise.title}:</b> {privacyPromise.text}</p></div>
    <div className="grid gap-5 lg:grid-cols-3">{scenarios.map(scenario => { const Icon = scenario.icon; return <Card key={scenario.key} className="group overflow-hidden border-slate-100 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"><CardContent className="p-0"><div className="flex items-center justify-between border-b border-slate-100 p-5"><div className={`flex h-11 w-11 items-center justify-center rounded-2xl border ${scenario.accent}`}><Icon className="h-5 w-5" /></div><Badge variant="outline" className="border-slate-200 text-slate-500">صناعي</Badge></div><div className="p-5"><h2 className="text-lg font-black text-slate-950">{scenario.title}</h2><p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">{scenario.subtitle}</p><div className="mt-5 rounded-xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-bold text-slate-500"><MailWarning className="h-3.5 w-3.5" />{scenario.sender}</div><p className="mt-2 text-sm font-bold leading-6 text-slate-700">{scenario.subject}</p></div><div className="mt-5 flex gap-2 text-sm leading-6 text-slate-600"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-teal-700" /><span>{scenario.lesson}</span></div></div></CardContent></Card>; })}</div>
    <div className="mt-8 flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><BookOpenCheck className="h-6 w-6 text-teal-700" /><p className="text-sm leading-6 text-slate-600">عند إنشاء حملة، يمكنك اختيار أحد هذه السيناريوهات وكتابة سياق تعليمي إضافي بدون تقليد هوية أو نبرة جهة حقيقية.</p></div>
  </div>;
}
