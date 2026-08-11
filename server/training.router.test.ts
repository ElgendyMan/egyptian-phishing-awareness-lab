import { describe, expect, it, vi } from "vitest";

vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    assignUserToTrainingTeam: vi.fn(),
    completeTrainingSessionForUser: vi.fn(),
    createTrainingTeamJoinCode: vi.fn(),
    createTrainingTeam: vi.fn(),
    getTrainingAdminOverview: vi.fn(),
    getTrainingProgressForUser: vi.fn(),
    joinTrainingTeamWithCode: vi.fn(),
    resetTrainingProgressForUser: vi.fn(),
    revokeTrainingTeamJoinCode: vi.fn(),
    saveTrainingProgressForUser: vi.fn(),
  };
});

import { createTrainingTeamJoinCode, getTrainingAdminOverview, joinTrainingTeamWithCode } from "./db";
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
