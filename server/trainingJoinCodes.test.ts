import { describe, expect, it } from "vitest";
import { getTrainingJoinCodeAvailability, joinCodeFailureMessage } from "./trainingJoinCodes";

const now = new Date("2026-08-11T18:00:00.000Z");

describe("training join-code availability", () => {
  it("accepts an active code that has remaining uses and future expiry", () => {
    expect(getTrainingJoinCodeAvailability({ isActive: true, expiresAt: new Date("2026-08-12T18:00:00.000Z"), maxUses: 2, usedCount: 1 }, now)).toEqual({ usable: true });
  });

  it("rejects revoked, expired, and exhausted codes with distinct reasons", () => {
    expect(getTrainingJoinCodeAvailability({ isActive: false, expiresAt: null, maxUses: null, usedCount: 0 }, now)).toEqual({ usable: false, reason: "invalid" });
    expect(getTrainingJoinCodeAvailability({ isActive: true, expiresAt: now, maxUses: null, usedCount: 0 }, now)).toEqual({ usable: false, reason: "expired" });
    expect(getTrainingJoinCodeAvailability({ isActive: true, expiresAt: null, maxUses: 1, usedCount: 1 }, now)).toEqual({ usable: false, reason: "limit-reached" });
    expect(joinCodeFailureMessage("expired")).toBe("انتهت صلاحية رمز الانضمام.");
  });
});
