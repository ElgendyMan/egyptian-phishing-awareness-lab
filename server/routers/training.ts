import { z } from "zod";
import {
  assignUserToTrainingTeam,
  completeTrainingSessionForUser,
  createTrainingTeam,
  getTrainingAdminOverview,
  getTrainingProgressForUser,
  resetTrainingProgressForUser,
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
  admin: router({
    overview: adminProcedure.query(() => getTrainingAdminOverview()),
    createTeam: adminProcedure.input(z.object({ name: z.string().trim().min(3).max(120), description: z.string().trim().max(600).optional() })).mutation(({ input }) => createTrainingTeam(input).then(id => ({ id }))),
    assignUser: adminProcedure.input(z.object({ userId: z.number().int().positive(), groupId: z.number().int().positive() })).mutation(({ input }) => assignUserToTrainingTeam(input)),
  }),
});
