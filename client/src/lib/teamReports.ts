export type Team = {
  groupId: number;
  name: string;
  description: string | null;
  trainingMemberCount: number;
  engagedMemberCount: number;
  privacyThresholdMet: boolean;
  averageReadiness: number | null;
  averageQuizScore: number | null;
  averageScenarioCorrect: number | null;
  completionRate: number | null;
  achievementCount: number | null;
  recommendation: string;
};

export type ReadinessFilter = "all" | "ready" | "needs-focus" | "priority" | "protected";
export type SortOption = "readiness-desc" | "readiness-asc" | "engagement-desc" | "name-asc";

export function readinessText(score: number | null) {
  if (score === null) return "تجميع محمي";
  if (score >= 75) return "جاهزية جيدة";
  if (score >= 60) return "تحتاج تركيز";
  return "أولوية تدريب";
}

function csvCell(value: string | number | null) {
  let text = value === null ? "—" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildTeamsCsv(teams: readonly Team[]) {
  const rows: Array<Array<string | number | null>> = [
    ["الفريق", "الحالة", "المسندون", "بدأوا التدريب", "متوسط الجاهزية", "متوسط الاختبار", "معدل الإتمام", "الإنجازات", "التوصية"],
    ...teams.map(team => [team.name, readinessText(team.averageReadiness), team.trainingMemberCount, team.engagedMemberCount, team.averageReadiness, team.averageQuizScore, team.completionRate, team.achievementCount, team.recommendation]),
  ];
  return "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\n");
}

export function filterAndSortTeams(teams: readonly Team[], options: { search: string; filter: ReadinessFilter; sort: SortOption }) {
  const term = options.search.trim().toLocaleLowerCase("ar-EG");
  return teams.filter(team => {
    const name = team.name.toLocaleLowerCase("ar-EG");
    const description = (team.description ?? "").toLocaleLowerCase("ar-EG");
    if (term && !name.includes(term) && !description.includes(term)) return false;
    if (options.filter === "all") return true;
    if (options.filter === "protected") return !team.privacyThresholdMet;
    if (team.averageReadiness === null) return false;
    if (options.filter === "ready") return team.averageReadiness >= 75;
    if (options.filter === "needs-focus") return team.averageReadiness >= 60 && team.averageReadiness < 75;
    return team.averageReadiness < 60;
  }).sort((a, b) => {
    if (options.sort === "name-asc") return a.name.localeCompare(b.name, "ar");
    if (options.sort === "engagement-desc") return b.engagedMemberCount - a.engagedMemberCount;
    const aScore = a.averageReadiness ?? -1;
    const bScore = b.averageReadiness ?? -1;
    return options.sort === "readiness-asc" ? aScore - bScore : bScore - aScore;
  });
}
