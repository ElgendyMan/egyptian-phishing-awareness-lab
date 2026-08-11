import { describe, expect, it } from "vitest";
import { createCampaign, isSafeTrainingCopy, validateCampaignCreation } from "./db";
import { anonymizeIndividualResult, campaignCreateInput, landingInteractionInput } from "./routers/awareness";

describe("ضوابط خصوصية محاكاة التوعية", () => {
  it("يرفض أي صياغة تدريبية تطلب بيانات اعتماد أو رموز تحقق", () => {
    expect(isSafeTrainingCopy("يرجى مراجعة إعدادات الحساب التعليمية.")).toBe(true);
    expect(isSafeTrainingCopy("أدخل كلمة المرور الآن")).toBe(false);
    expect(isSafeTrainingCopy("Send your OTP to proceed")).toBe(false);
    expect(() => campaignCreateInput.parse({
      title: "توعية الفريق",
      scenarioKey: "security-notice",
      customMessage: "Enter your password",
      targetGroupId: 1,
      authorizationConfirmed: true,
    })).toThrow();
  });

  it("يعرض النتائج الفردية بمعرّف تدريبي فقط دون حقول تعريفية", () => {
    const result = anonymizeIndividualResult("P-ANON-102", new Set(["opened", "reported"]));
    expect(result).toEqual({ pseudonym: "P-ANON-102", opened: true, clicked: false, reported: true });
    expect(Object.keys(result)).toEqual(["pseudonym", "opened", "clicked", "reported"]);
    expect(result).not.toHaveProperty("participantId");
    expect(result).not.toHaveProperty("email");
    expect(result).not.toHaveProperty("password");
  });
});

describe("التحقق من إنشاء الحملات وتفاعلات صفحة التدريب", () => {
  it("يفرض التفويض التنظيمي ومعرّف مجموعة صالح", () => {
    expect(() => validateCampaignCreation({ authorizationConfirmed: false, targetGroupId: 1 })).toThrow("يلزم تأكيد التفويض");
    expect(() => validateCampaignCreation({ authorizationConfirmed: true, scopeConfirmed: true, privacyConfirmed: true, approvalReference: "APP-1", expiresAt: new Date(Date.now() + 86400000), targetGroupId: 0 })).toThrow("المجموعة المستهدفة غير صالحة");
    expect(() => campaignCreateInput.parse({
      title: "توعية الفريق",
      scenarioKey: "data-update",
      targetGroupId: -1,
      authorizationConfirmed: true,
      scopeConfirmed: true,
      privacyConfirmed: true,
      approvalReference: "APP-1",
      expiresAt: new Date(Date.now() + 86400000),
    })).toThrow();
  });

  it("يرفض إنشاء حملة عند الإشارة إلى مجموعة غير موجودة في الطبقة الخلفية", async () => {
    const noGroupDatabase = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    };

    await expect(createCampaign({
      title: "توعية الفريق",
      scenarioKey: "security-notice",
      targetGroupId: 999,
      authorizationConfirmed: true,
      scopeConfirmed: true,
      privacyConfirmed: true,
      approvalReference: "APP-1",
      expiresAt: new Date(Date.now() + 86400000),
      createdByUserId: 1,
    }, noGroupDatabase as never)).rejects.toThrow("المجموعة المستهدفة غير موجودة");
  });

  it("يقبل أحداث الوعي المسموح بها فقط", () => {
    const code = "safetraining01";
    expect(landingInteractionInput.parse({ code, type: "opened" }).type).toBe("opened");
    expect(landingInteractionInput.parse({ code, type: "clicked" }).type).toBe("clicked");
    expect(landingInteractionInput.parse({ code, type: "reported" }).type).toBe("reported");
    expect(() => landingInteractionInput.parse({ code, type: "submitted_credentials" })).toThrow();
    expect(() => landingInteractionInput.parse({ code: "short", type: "opened" })).toThrow();
  });
});
