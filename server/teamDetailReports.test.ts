import { describe, expect, it } from "vitest";
import { buildTeamDetailReportCsv } from "../client/src/lib/teamDetailReports";

describe("team detail report CSV", () => {
  it("exports aggregate team metrics and the invitation activity without individual data", () => {
    const csv = buildTeamDetailReportCsv({
      generatedAt: new Date("2026-08-12T08:00:00Z"),
      period: { startDate: "2026-08-01", endDate: "2026-08-12" },
      team: {
        groupId: 4,
        name: "فريق الدعم",
        description: null,
        trainingMemberCount: 5,
        engagedMemberCount: 4,
        privacyThresholdMet: true,
        averageReadiness: 78,
        averageQuizScore: 81,
        averageScenarioCorrect: 2,
        completionRate: 75,
        achievementCount: 6,
        recommendation: "الجاهزية جيدة",
      },
      joinCodeActivity: { issuedCount: 2, activeCount: 1, usedCount: 4 },
      privacyNotice: "مؤشرات مجمعة فقط",
    });

    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain('"فريق الدعم"');
    expect(csv).toContain('"متوسط الجاهزية","78%"');
    expect(csv).toContain('"استخدامات الرموز","4"');
    expect(csv).toContain('"بداية الفترة","2026-08-01"');
    expect(csv).not.toContain("اسم متدرب");
    expect(csv).not.toContain("إجابة فردية");
  });

  it("neutralizes spreadsheet formulas in administrator-controlled text before export", () => {
    const csv = buildTeamDetailReportCsv({
      generatedAt: new Date("2026-08-12T08:00:00Z"),
      period: { startDate: null, endDate: null },
      team: {
        groupId: 8,
        name: "=HYPERLINK(\"https://unsafe.example\")",
        description: null,
        trainingMemberCount: 3,
        engagedMemberCount: 3,
        privacyThresholdMet: true,
        averageReadiness: 70,
        averageQuizScore: 70,
        averageScenarioCorrect: 2,
        completionRate: 67,
        achievementCount: 2,
        recommendation: "توصية",
      },
      joinCodeActivity: { issuedCount: 1, activeCount: 1, usedCount: 1 },
      privacyNotice: "مؤشرات مجمعة فقط",
    });

    expect(csv).toContain("\"'=HYPERLINK(\"\"https://unsafe.example\"\")\"");
  });
});
