import type { Team } from "./teamReports";

export type TeamDetailReport = {
  generatedAt: Date;
  period: { startDate: string | null; endDate: string | null };
  team: Team;
  joinCodeActivity: { issuedCount: number; activeCount: number; usedCount: number };
  privacyNotice: string;
};

const formatDate = (date: Date) => new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(date);
const percentageValue = (value: number | null) => value === null ? "محمي" : `${value}%`;
const escapeCsvCell = (value: string | number) => {
  const text = String(value);
  const neutralized = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${neutralized.replaceAll('"', '""')}"`;
};

/** Creates a UTF-8 spreadsheet export containing team aggregates only. */
export function buildTeamDetailReportCsv(report: TeamDetailReport) {
  const { team, joinCodeActivity } = report;
  const rows = [
    ["البند", "القيمة"],
    ["الفريق", team.name],
    ["تاريخ الإصدار", formatDate(report.generatedAt)],
    ["بداية الفترة", report.period.startDate ?? "بداية السجل"],
    ["نهاية الفترة", report.period.endDate ?? "حتى الآن"],
    ["المسندون", team.trainingMemberCount],
    ["بدأوا التدريب", team.engagedMemberCount],
    ["متوسط الجاهزية", percentageValue(team.averageReadiness)],
    ["متوسط الاختبار", percentageValue(team.averageQuizScore)],
    ["متوسط المحاكاة", team.averageScenarioCorrect === null ? "محمي" : `${team.averageScenarioCorrect}/3`],
    ["إتمام هدف الجاهزية", percentageValue(team.completionRate)],
    ["الإنجازات", team.achievementCount ?? "محمي"],
    ["رموز صادرة", joinCodeActivity.issuedCount],
    ["رموز نشطة", joinCodeActivity.activeCount],
    ["استخدامات الرموز", joinCodeActivity.usedCount],
  ];
  return `\ufeff${rows.map(row => row.map(escapeCsvCell).join(",")).join("\n")}`;
}
