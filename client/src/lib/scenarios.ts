import { BadgeCheck, Gift, RefreshCw, ShieldAlert } from "lucide-react";

export const scenarios = [
  {
    key: "data-update",
    title: "طلب تحديث بيانات",
    subtitle: "سيناريو صناعي عن رسالة تطلب مراجعة بيانات الحساب.",
    sender: "بوابة الخدمات الداخلية",
    subject: "إجراء مطلوب: راجع بيانات ملفك خلال 24 ساعة",
    accent: "text-sky-700 bg-sky-50 border-sky-100",
    icon: RefreshCw,
    lesson: "تحقق من هوية المرسل والرابط قبل اتخاذ أي إجراء مستعجل.",
  },
  {
    key: "prize-alert",
    title: "جائزة وهمية",
    subtitle: "سيناريو صناعي يكشف خداع العروض والمكافآت غير المتوقعة.",
    sender: "مركز مكافآت الموظفين",
    subject: "تهانينا، تمت إضافة مكافأة إلى حسابك التدريبي",
    accent: "text-amber-700 bg-amber-50 border-amber-100",
    icon: Gift,
    lesson: "لا تتجاوب مع الجوائز المفاجئة قبل التحقق من القناة الرسمية.",
  },
  {
    key: "security-notice",
    title: "تنبيه أمني مزيف",
    subtitle: "سيناريو صناعي يختبر الاستجابة لرسائل الخوف والاستعجال.",
    sender: "فريق الحماية الرقمية",
    subject: "تنبيه تدريبي: نشاط غير معتاد يحتاج مراجعة",
    accent: "text-violet-700 bg-violet-50 border-violet-100",
    icon: ShieldAlert,
    lesson: "رسائل التخويف تعتمد على الاستعجال؛ توقف وتحقق قبل النقر.",
  },
] as const;

export const scenarioByKey = (key: string) => scenarios.find(item => item.key === key) ?? scenarios[2];

export const privacyPromise = {
  title: "تعهد الخصوصية",
  text: "لا تخزن المنصة كلمات مرور أو محتوى حقول أو عناوين IP. تعرض التقارير المعرّفات التدريبية فقط.",
  icon: BadgeCheck,
};
