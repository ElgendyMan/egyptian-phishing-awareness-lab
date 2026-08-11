import { describe, expect, it } from "vitest";
import { analyzeTrainingUrl, calculateReadiness, nextTrainingRecommendation, scoreQuiz } from "../client/src/lib/training";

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
