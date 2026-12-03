import { getTrainingPlan, resolveTrainingPlanId, type TrainingPlan } from "../shared/plans";
import { ENV } from "./_core/env";

export function currentTrainingPlan(): TrainingPlan {
  return getTrainingPlan(resolveTrainingPlanId(ENV.trainingPlan));
}

export function trainingPlanSummary() {
  const plan = currentTrainingPlan();
  return {
    id: plan.id,
    label: plan.label,
    description: plan.description,
    maxTeams: plan.maxTeams,
    maxLearnersPerTeam: plan.maxLearnersPerTeam,
    maxActiveJoinCodesPerTeam: plan.maxActiveJoinCodesPerTeam,
    reports: plan.reports,
    includes: plan.includes,
  };
}
