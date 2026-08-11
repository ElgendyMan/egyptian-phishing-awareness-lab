import { describe, expect, it } from "vitest";
import { findExpiringJoinCodes } from "./joinCodeExpiryAlerts";

describe("join code expiry alerts", () => {
  it("returns active expiring codes only and orders the nearest first", () => {
    const now = new Date("2026-08-11T12:00:00Z");
    const alerts = findExpiringJoinCodes([
      { id: 1, groupId: 5, isActive: true, expiresAt: new Date("2026-08-13T12:00:00Z") },
      { id: 2, groupId: 5, isActive: true, expiresAt: new Date("2026-08-12T12:00:00Z") },
      { id: 3, groupId: 5, isActive: false, expiresAt: new Date("2026-08-12T12:00:00Z") },
      { id: 4, groupId: 5, isActive: true, expiresAt: new Date("2026-08-20T12:00:00Z") },
      { id: 5, groupId: 5, isActive: true, expiresAt: null },
    ], now, 3);

    expect(alerts.map(alert => alert.id)).toEqual([2, 1]);
    expect(alerts[0].daysRemaining).toBe(1);
  });
});
