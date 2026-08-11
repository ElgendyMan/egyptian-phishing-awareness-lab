export type JoinCodeExpiryCandidate = { id: number; groupId: number; expiresAt: Date | null; isActive: boolean };

/** Selects only still-active, not-yet-expired codes that fall inside the administrator's warning window. */
export function findExpiringJoinCodes(codes: JoinCodeExpiryCandidate[], now: Date, warningDays: number) {
  const cutoff = new Date(now.getTime() + warningDays * 86_400_000);
  return codes
    .filter(code => code.isActive && code.expiresAt && code.expiresAt > now && code.expiresAt <= cutoff)
    .sort((left, right) => left.expiresAt!.getTime() - right.expiresAt!.getTime())
    .map(code => ({ ...code, daysRemaining: Math.max(1, Math.ceil((code.expiresAt!.getTime() - now.getTime()) / 86_400_000)) }));
}
