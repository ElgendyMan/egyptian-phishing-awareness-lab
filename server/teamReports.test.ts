import { describe, expect, it } from "vitest";
import { buildTeamsCsv, filterAndSortTeams, type Team } from "../client/src/lib/teamReports";

const teams: Team[] = [
  { groupId: 1, name: "فريق الدعم", description: "خط أول", trainingMemberCount: 8, engagedMemberCount: 6, privacyThresholdMet: true, averageReadiness: 81, averageQuizScore: 79, averageScenarioCorrect: 3, completionRate: 75, achievementCount: 10, recommendation: "ثبّت الممارسة." },
  { groupId: 2, name: "فريق المبيعات", description: "متابعة العملاء", trainingMemberCount: 4, engagedMemberCount: 2, privacyThresholdMet: false, averageReadiness: null, averageQuizScore: null, averageScenarioCorrect: null, completionRate: null, achievementCount: null, recommendation: "أكمل الحد الأدنى للخصوصية." },
  { groupId: 3, name: "فريق العمليات", description: "تشغيل", trainingMemberCount: 7, engagedMemberCount: 5, privacyThresholdMet: true, averageReadiness: 51, averageQuizScore: 55, averageScenarioCorrect: 1, completionRate: 45, achievementCount: 4, recommendation: "ابدأ بمحاكاة الروابط." },
];

describe("team report helpers", () => {
  it("filters protected teams and sorts readiness without exposing personal data", () => {
    expect(filterAndSortTeams(teams, { search: "", filter: "protected", sort: "name-asc" }).map(team => team.groupId)).toEqual([2]);
    expect(filterAndSortTeams(teams, { search: "", filter: "all", sort: "readiness-desc" }).map(team => team.groupId)).toEqual([1, 3, 2]);
  });

  it("creates a UTF-8 CSV and neutralizes spreadsheet formula cells", () => {
    const csv = buildTeamsCsv([{ ...teams[0], name: "=unsafe", recommendation: "+formula" }]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=unsafe");
    expect(csv).toContain("'+formula");
    expect(csv).not.toContain("أسماء متدربين");
  });
});
