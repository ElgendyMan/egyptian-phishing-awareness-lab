import { describe, expect, it, vi } from "vitest";

vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    assignUserToTrainingTeam: vi.fn(),
    completeTrainingSessionForUser: vi.fn(),
    createTrainingTeam: vi.fn(),
    getTrainingAdminOverview: vi.fn(),
    getTrainingProgressForUser: vi.fn(),
    resetTrainingProgressForUser: vi.fn(),
    saveTrainingProgressForUser: vi.fn(),
  };
});

import { getTrainingAdminOverview } from "./db";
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
