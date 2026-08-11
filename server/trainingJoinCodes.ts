export type JoinCodeCandidate = {
  isActive: boolean;
  expiresAt: Date | null;
  maxUses: number | null;
  usedCount: number;
};

export type JoinCodeAvailability =
  | { usable: true }
  | { usable: false; reason: "invalid" | "expired" | "limit-reached" };

export function getTrainingJoinCodeAvailability(code: JoinCodeCandidate, now = new Date()): JoinCodeAvailability {
  if (!code.isActive) return { usable: false, reason: "invalid" };
  if (code.expiresAt && code.expiresAt <= now) return { usable: false, reason: "expired" };
  if (code.maxUses !== null && code.usedCount >= code.maxUses) return { usable: false, reason: "limit-reached" };
  return { usable: true };
}

export function joinCodeFailureMessage(reason: Exclude<JoinCodeAvailability, { usable: true }>['reason']) {
  if (reason === "expired") return "انتهت صلاحية رمز الانضمام.";
  if (reason === "limit-reached") return "اكتمل الحد الأقصى لاستخدام هذا الرمز.";
  return "رمز الانضمام غير صالح أو تم إلغاؤه.";
}
