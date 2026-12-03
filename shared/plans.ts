export type TrainingPlanId = "free_trial" | "pro";

export type TrainingPlan = {
  id: TrainingPlanId;
  label: string;
  description: string;
  maxTeams: number;
  maxLearnersPerTeam: number;
  maxActiveJoinCodesPerTeam: number;
  reports: "basic" | "advanced";
  includes: readonly string[];
};

export const PRODUCT_PLANS: Record<TrainingPlanId, TrainingPlan> = {
  free_trial: {
    id: "free_trial",
    label: "Free Trial",
    description: "تجربة عملية لفريق واحد قبل التوسع.",
    maxTeams: 1,
    maxLearnersPerTeam: 10,
    maxActiveJoinCodesPerTeam: 2,
    reports: "basic",
    includes: ["فريق واحد", "حتى 10 متدربين", "مختبر التوعية كامل", "تقرير فريق أساسي"],
  },
  pro: {
    id: "pro",
    label: "Pro للشركات",
    description: "قياس جاهزية عدة فرق مع تقارير إدارية متقدمة.",
    maxTeams: 20,
    maxLearnersPerTeam: 500,
    maxActiveJoinCodesPerTeam: 50,
    reports: "advanced",
    includes: ["حتى 20 فريقاً", "حتى 500 متدرب لكل فريق", "تقارير زمنية وCSV والطباعة", "سجل تدقيق ورموز متعددة"],
  },
};

export function resolveTrainingPlanId(value: string | undefined): TrainingPlanId {
  return value?.trim().toLowerCase() === "pro" ? "pro" : "free_trial";
}

export function getTrainingPlan(id: TrainingPlanId): TrainingPlan {
  return PRODUCT_PLANS[id];
}
