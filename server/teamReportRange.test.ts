import { describe, expect, it } from "vitest";
import { normalizeTeamReportPeriod } from "./teamReportRange";

describe("team report date range", () => {
  it("creates inclusive UTC boundaries for calendar dates", () => {
    const period = normalizeTeamReportPeriod({ startDate: "2026-08-01", endDate: "2026-08-12" });
    expect(period.startAt?.toISOString()).toBe("2026-08-01T00:00:00.000Z");
    expect(period.endAt?.toISOString()).toBe("2026-08-12T23:59:59.999Z");
  });

  it("rejects malformed dates and reversed periods", () => {
    expect(() => normalizeTeamReportPeriod({ startDate: "2026/08/01" })).toThrow("YYYY-MM-DD");
    expect(() => normalizeTeamReportPeriod({ startDate: "2026-08-12", endDate: "2026-08-01" })).toThrow("بداية الفترة");
  });
});
