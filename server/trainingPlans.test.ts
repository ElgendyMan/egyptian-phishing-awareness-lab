import { describe, expect, it } from "vitest";
import { getTrainingPlan, PRODUCT_PLANS, resolveTrainingPlanId } from "../shared/plans";


describe("training plan limits", () => {
  it("defaults unknown values to the bounded free trial", () => {
    expect(resolveTrainingPlanId(undefined)).toBe("free_trial");
    expect(resolveTrainingPlanId("invalid")).toBe("free_trial");
    expect(getTrainingPlan(resolveTrainingPlanId("invalid")).maxTeams).toBe(1);
  });

  it("keeps Pro limits explicitly larger without enabling payments", () => {
    expect(PRODUCT_PLANS.pro.maxTeams).toBeGreaterThan(PRODUCT_PLANS.free_trial.maxTeams);
    expect(PRODUCT_PLANS.pro.maxLearnersPerTeam).toBeGreaterThan(PRODUCT_PLANS.free_trial.maxLearnersPerTeam);
    expect(PRODUCT_PLANS.pro.reports).toBe("advanced");
    expect(PRODUCT_PLANS.free_trial.reports).toBe("basic");
  });
});
