import { describe, expect, it } from "vitest";
import { analyzeTrainingUrl, calculateReadiness, nextTrainingRecommendation, scoreQuiz } from "../client/src/lib/training";
import { achievementKeysForProgress, summarizeTrainingTeams } from "./db";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createTrainingContext(role: "user" | "admin" | null): TrpcContext {
  return {
    user: role ? {
      id: 101,
      openId: "training-test-user",
      email: "training@example.com",
      name: "Training Test User",
      loginMethod: "manus",
      role,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } : null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("analyzeTrainingUrl", () => {
  it("flags several educational risk indicators without any network request", () => {
    const result = analyzeTrainingUrl("http://secure-login.xn--e1afmkfd.xn--p1ai/reset?otp=123");

    expect(result.riskLevel).toBe("high");
    expect(result.signals.map(signal => signal.id)).toEqual(expect.arrayContaining(["punycode", "credential-language"]));
  });

  it("handles a malformed value with a cautious educational result", () => {
    const result = analyzeTrainingUrl("not a valid url ###");

    expect(result.riskLevel).toBe("medium");
    expect(result.signals[0]?.id).toBe("invalid");
  });
});

describe("training scoring", () => {
  it("calculates quiz percentage from keyed answers", () => {
    const result = scoreQuiz({ "verify-channel": 2, "mfa-code": 1, reporting: 0, "url-reading": 1 });

    expect(result).toEqual({ correct: 3, total: 4, percentage: 75 });
  });

  it("caps readiness and recommends the weakest next skill", () => {
    expect(calculateReadiness({ scenarioCorrect: 8, scenarioTotal: 3, quizScore: 100, urlChecks: 12 })).toBe(100);
    expect(nextTrainingRecommendation({ scenarioCorrect: 1, scenarioTotal: 3, quizScore: 100, urlChecks: 4 })).toContain("محاكاة صندوق الوارد");
  });
});

describe("persistent training progress", () => {
  it("awards only the achievement keys earned from the saved aggregate progress", () => {
    expect(achievementKeysForProgress({ scenarioCorrect: 3, urlChecks: 2, quizScore: 75, readiness: 85, streakDays: 3 })).toEqual([
      "inbox-spotter",
      "link-sleuth",
      "decision-ready",
      "consistent-practice",
      "lab-ready",
    ]);
    expect(achievementKeysForProgress({ scenarioCorrect: 0, urlChecks: 0, quizScore: 0, readiness: 0, streakDays: 0 })).toEqual([]);
  });

  it("hides team comparison metrics until at least three learners have recorded progress", () => {
    const baseInput = {
      groups: [{ id: 1, name: "فريق الدعم", description: null }],
      memberships: [{ groupId: 1, userId: 11 }, { groupId: 1, userId: 12 }, { groupId: 1, userId: 13 }],
      achievements: [{ userId: 11 }, { userId: 12 }, { userId: 13 }],
    };
    const hidden = summarizeTrainingTeams({ ...baseInput, progressRows: [
      { userId: 11, readiness: 70, quizScore: 80, scenarioCorrect: 3 },
      { userId: 12, readiness: 60, quizScore: 70, scenarioCorrect: 2 },
    ] });
    expect(hidden[0]).toMatchObject({ privacyThresholdMet: false, averageReadiness: null, completionRate: null });

    const visible = summarizeTrainingTeams({ ...baseInput, progressRows: [
      { userId: 11, readiness: 70, quizScore: 80, scenarioCorrect: 3 },
      { userId: 12, readiness: 60, quizScore: 70, scenarioCorrect: 2 },
      { userId: 13, readiness: 80, quizScore: 90, scenarioCorrect: 3 },
    ] });
    expect(visible[0]).toMatchObject({ privacyThresholdMet: true, averageReadiness: 70, averageQuizScore: 80, completionRate: 33, achievementCount: 3 });
  });
});

describe("training router access control", () => {
  it("requires an authenticated learner before accessing saved progress", async () => {
    const caller = appRouter.createCaller(createTrainingContext(null));
    await expect(caller.training.progress()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("prevents non-admin users from reading the team comparison dashboard", async () => {
    const caller = appRouter.createCaller(createTrainingContext("user"));
    await expect(caller.training.admin.overview()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
