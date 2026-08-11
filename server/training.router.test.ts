import { describe, expect, it, vi } from "vitest";

vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    assignUserToTrainingTeam: vi.fn(),
    completeTrainingSessionForUser: vi.fn(),
    createTrainingTeamJoinCode: vi.fn(),
    createTrainingTeam: vi.fn(),
    getJoinCodeAuditLog: vi.fn(),
    getTrainingAdminOverview: vi.fn(),
    getTrainingProgressForUser: vi.fn(),
    getTeamDetailedReport: vi.fn(),
    joinTrainingTeamWithCode: vi.fn(),
    resetTrainingProgressForUser: vi.fn(),
    revokeTrainingTeamJoinCode: vi.fn(),
    saveTrainingProgressForUser: vi.fn(),
  };
});

import { createTrainingTeamJoinCode, getJoinCodeAuditLog, getTrainingAdminOverview, getTeamDetailedReport, joinTrainingTeamWithCode } from "./db";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createAdminContext(): TrpcContext {
  return {
    user: {
      id: 7,
      openId: "admin-training-test",
      email: "admin@example.com",
      name: "Admin User",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function createLearnerContext(): TrpcContext {
  return {
    ...createAdminContext(),
    user: {
      ...createAdminContext().user!,
      id: 18,
      openId: "learner-training-test",
      role: "user",
    },
  };
}

describe("training admin overview", () => {
  it("returns the intentional empty dashboard state for an authorized admin", async () => {
    vi.mocked(getTrainingAdminOverview).mockResolvedValue({
      teams: [],
      users: [],
      privacyNotice: "لا تُعرض نتائج الأفراد؛ تظهر مؤشرات الفرق فقط بعد وجود ثلاثة متدربين لديهم تقدم مسجل على الأقل.",
    });
    const caller = appRouter.createCaller(createAdminContext());

    await expect(caller.training.admin.overview()).resolves.toEqual({
      teams: [],
      users: [],
      privacyNotice: "لا تُعرض نتائج الأفراد؛ تظهر مؤشرات الفرق فقط بعد وجود ثلاثة متدربين لديهم تقدم مسجل على الأقل.",
    });
    expect(getTrainingAdminOverview).toHaveBeenCalledOnce();
  });
});

describe("training team join codes", () => {
  it("creates a bounded code with the authenticated admin as its creator", async () => {
    vi.mocked(createTrainingTeamJoinCode).mockResolvedValue({ code: "SAFEJOIN1234" });
    const caller = appRouter.createCaller(createAdminContext());

    await expect(caller.training.admin.createJoinCode({ groupId: 4, maxUses: 8, expiresInDays: 7 })).resolves.toEqual({ code: "SAFEJOIN1234" });
    expect(createTrainingTeamJoinCode).toHaveBeenCalledWith(expect.objectContaining({ groupId: 4, maxUses: 8, createdByUserId: 7, expiresAt: expect.any(Date) }));
  });

  it("allows a signed-in learner to use a supplied join code", async () => {
    vi.mocked(joinTrainingTeamWithCode).mockResolvedValue({ success: true, alreadyJoined: false, team: { id: 4, name: "فريق الدعم" } });
    const caller = appRouter.createCaller(createLearnerContext());

    await expect(caller.training.joinTeam({ code: " safejoin1234 " })).resolves.toEqual({ success: true, alreadyJoined: false, team: { id: 4, name: "فريق الدعم" } });
    expect(joinTrainingTeamWithCode).toHaveBeenCalledWith({ userId: 18, code: "safejoin1234" });
  });
});

describe("training audit log and team reports", () => {
  it("returns non-identifying join-code events to an authorized admin", async () => {
    vi.mocked(getJoinCodeAuditLog).mockResolvedValue([
      { id: 9, action: "join_code_created", groupId: 4, joinCodeId: 12, createdAt: new Date("2026-08-12T08:00:00Z") },
    ]);
    const caller = appRouter.createCaller(createAdminContext());

    await expect(caller.training.admin.auditLog({ groupId: 4, limit: 20 })).resolves.toHaveLength(1);
    expect(getJoinCodeAuditLog).toHaveBeenCalledWith({ groupId: 4, limit: 20 });
  });

  it("returns a team-level report only to an authorized admin", async () => {
    vi.mocked(getTeamDetailedReport).mockResolvedValue({
      generatedAt: new Date("2026-08-12T08:00:00Z"),
      team: { groupId: 4, name: "فريق الدعم", trainingMemberCount: 4, engagedMemberCount: 3, privacyThresholdMet: true, averageReadiness: 78, averageQuizScore: 81, averageScenarioCorrect: 2, completionRate: 67, achievementCount: 6, description: null, recommendation: "الجاهزية جيدة" },
      joinCodeActivity: { issuedCount: 2, activeCount: 1, usedCount: 3 },
      privacyNotice: "مؤشرات مجمعة فقط",
    });
    const adminCaller = appRouter.createCaller(createAdminContext());
    const learnerCaller = appRouter.createCaller(createLearnerContext());

    await expect(adminCaller.training.admin.teamReport({ groupId: 4 })).resolves.toMatchObject({ team: { groupId: 4, averageReadiness: 78 } });
    await expect(learnerCaller.training.admin.teamReport({ groupId: 4 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(getTeamDetailedReport).toHaveBeenCalledWith(4);
  });
});
