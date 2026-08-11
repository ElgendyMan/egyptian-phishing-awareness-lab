import { z } from "zod";
import {
  assignUserToTrainingTeam,
  completeTrainingSessionForUser,
  createTrainingTeamJoinCode,
  createTrainingTeam,
  getJoinCodeAuditLog,
  getTrainingJoinCodeExpiryAlerts,
  getTrainingAdminOverview,
  getTeamDetailedReport,
  getTrainingProgressForUser,
  joinTrainingTeamWithCode,
  resetTrainingProgressForUser,
  revokeTrainingTeamJoinCode,
  saveTrainingProgressForUser,
} from "../db";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";

const decisionsSchema = z.record(z.string().min(1).max(80), z.enum(["مشبوهة", "آمنة"]));
const answersSchema = z.record(z.string().min(1).max(80), z.number().int().min(0).max(5));

const progressInput = z.object({
  decisions: decisionsSchema,
  quizAnswers: answersSchema,
  urlChecks: z.number().int().min(0).max(20),
  scenarioCorrect: z.number().int().min(0).max(3),
  quizScore: z.number().int().min(0).max(100),
  readiness: z.number().int().min(0).max(100),
});

export const trainingRouter = router({
  progress: protectedProcedure.query(({ ctx }) => getTrainingProgressForUser(ctx.user.id)),
  saveProgress: protectedProcedure.input(progressInput).mutation(({ ctx, input }) => saveTrainingProgressForUser(ctx.user.id, input)),
  completeSession: protectedProcedure.input(z.object({ dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).mutation(({ ctx, input }) => completeTrainingSessionForUser(ctx.user.id, input.dayKey)),
  resetProgress: protectedProcedure.mutation(({ ctx }) => resetTrainingProgressForUser(ctx.user.id)),
  joinTeam: protectedProcedure.input(z.object({ code: z.string().trim().min(6).max(32) })).mutation(({ ctx, input }) => joinTrainingTeamWithCode({ userId: ctx.user.id, code: input.code })),
  admin: router({
    overview: adminProcedure.query(() => getTrainingAdminOverview()),
    createTeam: adminProcedure.input(z.object({ name: z.string().trim().min(3).max(120), description: z.string().trim().max(600).optional() })).mutation(({ input }) => createTrainingTeam(input).then(id => ({ id }))),
    assignUser: adminProcedure.input(z.object({ userId: z.number().int().positive(), groupId: z.number().int().positive() })).mutation(({ input }) => assignUserToTrainingTeam(input)),
    createJoinCode: adminProcedure.input(z.object({ groupId: z.number().int().positive(), maxUses: z.number().int().min(1).max(1000).optional(), expiresInDays: z.number().int().min(1).max(90).optional() })).mutation(({ ctx, input }) => {
      const expiresAt = input.expiresInDays ? new Date(Date.now() + input.expiresInDays * 86_400_000) : undefined;
      return createTrainingTeamJoinCode({ groupId: input.groupId, maxUses: input.maxUses, expiresAt, createdByUserId: ctx.user.id });
    }),
    revokeJoinCode: adminProcedure.input(z.object({ codeId: z.number().int().positive() })).mutation(({ ctx, input }) => revokeTrainingTeamJoinCode({ ...input, actorUserId: ctx.user.id })),
    auditLog: adminProcedure.input(z.object({ groupId: z.number().int().positive().optional(), limit: z.number().int().min(1).max(200).optional() }).optional()).query(({ input }) => getJoinCodeAuditLog(input)),
    teamReport: adminProcedure.input(z.object({ groupId: z.number().int().positive(), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })).query(({ input }) => input.startDate || input.endDate ? getTeamDetailedReport(input.groupId, { startDate: input.startDate, endDate: input.endDate }) : getTeamDetailedReport(input.groupId)),
    joinCodeExpiryAlerts: adminProcedure.input(z.object({ warningDays: z.number().int().min(1).max(30).optional() }).optional()).query(({ input }) => getTrainingJoinCodeExpiryAlerts(input)),
  }),
});
