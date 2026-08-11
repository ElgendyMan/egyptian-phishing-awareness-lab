export type RiskLevel = "low" | "medium" | "high";

export type LinkSignal = {
  id: string;
  label: string;
  explanation: string;
  weight: number;
};

export type LinkAnalysis = {
  normalized: string;
  host: string;
  riskLevel: RiskLevel;
  score: number;
  signals: LinkSignal[];
  note: string;
};

export type TrainingScenario = {
  id: string;
  difficulty: "أساسي" | "متوسط" | "متقدم";
  sender: string;
  subject: string;
  preview: string;
  category: "مشبوهة" | "آمنة";
  clues: string[];
  explanation: string;
};

export type QuizQuestion = {
  id: string;
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
  skill: string;
};

export const trainingScenarios: TrainingScenario[] = [
  {
    id: "invoice-update",
    difficulty: "أساسي",
    sender: "Billing Update <billing@vendor-example.co>",
    subject: "مطلوب خلال ساعتين: حدّث بيانات الفاتورة",
    preview: "تجنب إيقاف الخدمة، افتح الرابط الآن لتأكيد الحساب.",
    category: "مشبوهة",
    clues: ["استعجال غير طبيعي", "نطاق المرسل لا يطابق اسم الجهة", "طلب فتح رابط غير متوقع"],
    explanation: "الرسالة تستخدم ضغط الوقت لتجاوز التحقق. لا تفتح الرابط؛ ادخل إلى بوابة المورد المعروفة أو تواصل معه من قناة مستقلة.",
  },
  {
    id: "service-window",
    difficulty: "متوسط",
    sender: "IT Service Desk <service.desk@company.example>",
    subject: "نافذة صيانة مجدولة مساء الخميس",
    preview: "لن تحتاج لأي إجراء. ستُحدّث حالة الخدمة من خلال بوابة الدعم المعتادة.",
    category: "آمنة",
    clues: ["لا تطلب بيانات أو رموز", "توضح قناة رسمية مستقلة", "محتوى متزن بلا ضغط زائف"],
    explanation: "هذه رسالة تشغيلية متزنة ولا تدفعك إلى رابط أو إجراء حساس. مع ذلك، تبقى القاعدة: اعتمد القنوات الرسمية عند وجود أي شك.",
  },
  {
    id: "mfa-reset",
    difficulty: "متقدم",
    sender: "Security Team <security@company-example.support>",
    subject: "تنبيه أمني: أعد ضبط المصادقة الثنائية الآن",
    preview: "استخدم صفحة التحقق المرفقة وأدخل رمز المصادقة كي لا يتم إغلاق حسابك.",
    category: "مشبوهة",
    clues: ["طلب رمز مصادقة", "نطاق يشبه النطاق الحقيقي ولا يطابقه", "تهديد بإغلاق الحساب"],
    explanation: "لا تطلب فرق الحماية رمز المصادقة عبر رسالة أو صفحة وصلتك منها. أبلغ عن الرسالة ثم افتح حسابك فقط من البوابة الرسمية المعروفة.",
  },
];

export const quizQuestions: QuizQuestion[] = [
  {
    id: "verify-channel",
    prompt: "وصلتك رسالة عاجلة تطلب تحديث الحساب من رابط مرفق. ما أول خطوة صحيحة؟",
    choices: ["فتح الرابط بسرعة لتفادي الإيقاف", "الرد على نفس الرسالة وطلب التأكيد", "فتح القناة الرسمية المعروفة والتحقق منها", "إعادة توجيه الرسالة للزملاء"],
    correctIndex: 2,
    explanation: "التحقق من قناة مستقلة يقطع سلسلة الخداع؛ لا تعتمد على الرابط أو بيانات التواصل الموجودة في الرسالة نفسها.",
    skill: "التحقق المستقل",
  },
  {
    id: "mfa-code",
    prompt: "أي إشارة تكفي لإيقاف التعامل مع رسالة حتى لو كان شكلها مقنعاً؟",
    choices: ["وجود شعار الجهة", "طلب كلمة المرور أو رمز المصادقة", "استخدام اسم موظف معروف", "وصولها أثناء ساعات العمل"],
    correctIndex: 1,
    explanation: "كلمات المرور ورموز المصادقة أسرار لا يجب إدخالها من رابط وارد برسالة. توقف وأبلغ فوراً.",
    skill: "حماية بيانات الاعتماد",
  },
  {
    id: "reporting",
    prompt: "بعد اكتشاف رسالة تصيد محتملة، ما التصرف الأفضل؟",
    choices: ["حذفها فقط", "إعادة توجيهها مع الرابط لزملاء كثيرين", "الإبلاغ عبر قناة المؤسسة وعدم فتح المرفقات", "تجربة الرابط من هاتف شخصي"],
    correctIndex: 2,
    explanation: "الإبلاغ المبكر يساعد الفريق على احتواء الرسالة، بينما فتح الرابط أو نشره يزيد المخاطر.",
    skill: "الإبلاغ والاستجابة",
  },
  {
    id: "url-reading",
    prompt: "أي عنصر يجب التركيز عليه عند فحص عنوان موقع؟",
    choices: ["لون زر تسجيل الدخول", "اسم النطاق الحقيقي قبل المسار", "عدد الصور في الصفحة", "لغة الرسالة فقط"],
    correctIndex: 1,
    explanation: "اسم النطاق هو الهوية التقنية للموقع. الكلمات التي تسبقه أو بعده قد تكون مصممة للتشابه والخداع.",
    skill: "قراءة الروابط",
  },
];

const shortenerHosts = new Set(["bit.ly", "tinyurl.com", "t.co", "is.gd", "rb.gy", "cutt.ly"]);

function addSignal(signals: LinkSignal[], id: string, label: string, explanation: string, weight: number) {
  signals.push({ id, label, explanation, weight });
}

export function analyzeTrainingUrl(input: string): LinkAnalysis {
  const value = input.trim();
  if (!value) {
    return { normalized: "", host: "", riskLevel: "low", score: 0, signals: [], note: "اكتب عنواناً للتدريب. التحليل هنا محلي ولا يفتح الرابط أو يتصل به." };
  }

  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      normalized: value,
      host: "",
      riskLevel: "medium",
      score: 2,
      signals: [{ id: "invalid", label: "صيغة غير قابلة للقراءة", explanation: "العنوان لا يبدو كرابط صالح. لا تحاول تخمينه أو فتحه؛ تحقق من المصدر عبر قناة مستقلة.", weight: 2 }],
      note: "لم يتم فتح الرابط أو الاتصال به؛ هذه قراءة نصية فقط.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const signals: LinkSignal[] = [];

  if (candidate.includes("@")) addSignal(signals, "at-sign", "علامة @ داخل الرابط", "ما قبل @ قد يبدو كاسم جهة موثوقة بينما الوجهة الحقيقية تأتي بعدها.", 3);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) addSignal(signals, "ip-host", "استخدام عنوان IP بدل اسم نطاق", "ليس دليلاً قاطعاً وحده، لكنه يحتاج تحققاً إضافياً لأن الهوية أصعب في القراءة.", 2);
  if (host.includes("xn--") || /:\/\/[^/?#]*xn--/i.test(candidate)) addSignal(signals, "punycode", "ترميز نطاق دولي", "قد يُستخدم لعرض حروف تشبه نطاقات معروفة؛ اقرأ النطاق بعناية وتحقق بشكل مستقل.", 3);
  if (shortenerHosts.has(host)) addSignal(signals, "shortener", "رابط مختصر", "الرابط المختصر يخفي الوجهة؛ لا تفتحه قبل التحقق من المصدر عبر وسيلة موثوقة.", 2);
  if ((host.match(/-/g) ?? []).length >= 2) addSignal(signals, "hyphens", "اسم نطاق مزدحم بشرطات", "تراكم الشرطات لا يثبت الخداع، لكنه يستحق فحص اسم النطاق الحقيقي بدقة.", 1);
  if (host.split(".").length >= 5) addSignal(signals, "subdomains", "عدد كبير من النطاقات الفرعية", "قد تُستخدم كلمات موثوقة داخل نطاقات فرعية لتبدو الوجهة مألوفة بينما النطاق الفعلي مختلف.", 1);
  if (/(password|passwd|otp|verify|reset|login)/i.test(`${parsed.pathname}${parsed.search}`)) addSignal(signals, "credential-language", "مسار يتحدث عن الدخول أو التحقق", "لا تدخل كلمة مرور أو رمز مصادقة بناءً على رابط وصل في رسالة غير متوقعة.", 2);

  const score = signals.reduce((total, signal) => total + signal.weight, 0);
  const riskLevel: RiskLevel = score >= 5 ? "high" : score >= 2 ? "medium" : "low";
  const note = signals.length
    ? "هذه مؤشرات تعليمية وليست حكماً نهائياً. لا يفتح المختبر الرابط ولا يرسل بياناته للخارج."
    : "لم تظهر مؤشرات نصية شائعة، وهذا لا يثبت أن الرابط آمن. تحقّق دائماً من المصدر والقناة الرسمية.";

  return { normalized: parsed.toString(), host, riskLevel, score, signals, note };
}

export function scoreQuiz(answers: Record<string, number | undefined>) {
  const correct = quizQuestions.filter(question => answers[question.id] === question.correctIndex).length;
  const total = quizQuestions.length;
  return { correct, total, percentage: Math.round((correct / total) * 100) };
}

export function calculateReadiness(input: { scenarioCorrect: number; scenarioTotal: number; quizScore: number; urlChecks: number }) {
  const scenarioPart = input.scenarioTotal ? (input.scenarioCorrect / input.scenarioTotal) * 45 : 0;
  const quizPart = Math.min(Math.max(input.quizScore, 0), 100) * 0.45;
  const practicePart = Math.min(input.urlChecks, 4) * 2.5;
  return Math.round(Math.min(100, scenarioPart + quizPart + practicePart));
}

export function nextTrainingRecommendation(input: { scenarioCorrect: number; scenarioTotal: number; quizScore: number; urlChecks: number }) {
  if (input.scenarioCorrect < input.scenarioTotal) return "أكمل محاكاة صندوق الوارد؛ ركّز على المرسل والسياق وطلب الإجراء قبل اتخاذ القرار.";
  if (input.urlChecks < 2) return "طبّق فحص الروابط على عنوانين تدريبيين. القراءة الواعية لاسم النطاق مهارة أساسية قبل النقر.";
  if (input.quizScore < 75) return "أعد الاختبار وراجع الشرح الفوري للأسئلة التي أخطأت فيها، ثم حاول رفع النتيجة إلى 75% على الأقل.";
  return "أنت جاهز للمرحلة التالية: راجع خطوات الإبلاغ، وطبّق قاعدة التحقق المستقل في أي رسالة مفاجئة.";
}
