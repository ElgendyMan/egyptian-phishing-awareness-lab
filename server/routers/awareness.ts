import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  activateCampaign,
  archiveExpiredCampaigns,
  createCampaign,
  createGroup,
  createPseudonymousParticipants,
  getAwarenessSnapshot,
  getLandingContext,
  getAutomationCenter,
  isSafeTrainingCopy,
  markNotificationRead,
  recordSimulationEvent,
  summarizeAwareness,
} from "../db";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";

const safeTitle = z.string().trim().min(3).max(160);
export const campaignCreateInput = z.object({
  title: safeTitle,
  scenarioKey: z.enum(["data-update", "prize-alert", "security-notice"]),
  customMessage: z.string().trim().max(1000).optional().refine(isSafeTrainingCopy, {
    message: "لا تسمح المنصة بأي نص يطلب كلمات مرور أو رموز تحقق أو بيانات اعتماد.",
  }),
  targetGroupId: z.number().int().positive(),
  authorizationConfirmed: z.literal(true),
  scopeConfirmed: z.literal(true),
  privacyConfirmed: z.literal(true),
  approvalReference: z.string().trim().min(3).max(80),
  expiresAt: z.coerce.date().refine(value => value.getTime() > Date.now(), { message: "اختر تاريخ انتهاء مستقبلياً." }),
});
export const landingInteractionInput = z.object({
  code: z.string().min(12).max(64),
  type: z.enum(["opened", "clicked", "reported"]),
});
export function anonymizeIndividualResult(referenceCode: string | null | undefined, events: ReadonlySet<"opened" | "clicked" | "reported">) {
  return {
    pseudonym: referenceCode ?? "P-UNKNOWN",
    opened: events.has("opened"),
    clicked: events.has("clicked"),
    reported: events.has("reported"),
  };
}

export const awarenessRouter = router({
  dashboard: adminProcedure.query(async () => {
    await archiveExpiredCampaigns();
    const snapshot = await getAwarenessSnapshot();
    const summary = summarizeAwareness(snapshot);
    const groupSizes = snapshot.groups.map(group => ({
      ...group,
      participantCount: snapshot.memberships.filter(member => member.groupId === group.id).length,
    }));
    return { summary, groups: groupSizes, campaigns: snapshot.campaigns };
  }),

  groups: router({
    list: adminProcedure.query(async () => {
      const snapshot = await getAwarenessSnapshot();
      return snapshot.groups.map(group => ({
        ...group,
        participantCount: snapshot.memberships.filter(member => member.groupId === group.id).length,
      }));
    }),
    create: adminProcedure.input(z.object({ name: safeTitle, description: z.string().trim().max(600).optional() })).mutation(async ({ input }) => {
      return { id: await createGroup(input) };
    }),
  }),

  participants: router({
    list: adminProcedure.query(async () => {
      const snapshot = await getAwarenessSnapshot();
      return snapshot.participants.map(participant => ({
        referenceCode: participant.referenceCode,
        active: participant.active,
        groupIds: snapshot.memberships.filter(member => member.participantId === participant.id).map(member => member.groupId),
      }));
    }),
    addBatch: adminProcedure.input(z.object({ groupId: z.number().int().positive(), count: z.number().int().min(1).max(500) })).mutation(async ({ input }) => {
      return { created: await createPseudonymousParticipants(input) };
    }),
  }),

  campaigns: router({
    list: adminProcedure.query(async () => {
      await archiveExpiredCampaigns();
      const snapshot = await getAwarenessSnapshot();
      const summary = summarizeAwareness(snapshot);
      return snapshot.campaigns.map(campaign => ({
        ...campaign,
        metrics: summary.campaignMetrics.find(metric => metric.campaignId === campaign.id),
      }));
    }),
    create: adminProcedure.input(campaignCreateInput).mutation(async ({ ctx, input }) => createCampaign({ ...input, createdByUserId: ctx.user.id })),
    activate: adminProcedure.input(z.object({ campaignId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      await activateCampaign(input.campaignId, ctx.user.id);
      return { success: true };
    }),
  }),

  automation: router({
    overview: adminProcedure.query(() => getAutomationCenter()),
    refreshLifecycle: adminProcedure.mutation(async () => ({ archived: await archiveExpiredCampaigns() })),
    markNotificationRead: adminProcedure.input(z.object({ notificationId: z.number().int().positive() })).mutation(({ ctx, input }) => markNotificationRead(input.notificationId, ctx.user.id)),
  }),

  reports: router({
    byCampaign: adminProcedure.input(z.object({ campaignId: z.number().int().positive() })).query(async ({ input }) => {
      const snapshot = await getAwarenessSnapshot();
      const campaign = snapshot.campaigns.find(item => item.id === input.campaignId);
      if (!campaign) throw new TRPCError({ code: "NOT_FOUND", message: "الحملة غير موجودة." });
      const metrics = summarizeAwareness(snapshot).campaignMetrics.find(item => item.campaignId === input.campaignId);
      const eventIndex = new Map<number, Set<"opened" | "clicked" | "reported">>();
      for (const event of snapshot.events.filter(item => item.campaignId === input.campaignId)) {
        const set = eventIndex.get(event.assignmentId) ?? new Set<"opened" | "clicked" | "reported">();
        set.add(event.type);
        eventIndex.set(event.assignmentId, set);
      }
      const individualResults = snapshot.assignments.filter(item => item.campaignId === input.campaignId).map(item => {
        const participant = snapshot.participants.find(row => row.id === item.participantId);
        const events = eventIndex.get(item.id) ?? new Set<"opened" | "clicked" | "reported">();
        return anonymizeIndividualResult(participant?.referenceCode, events);
      });
      return { campaign, metrics, individualResults };
    }),
  }),

  landing: router({
    context: publicProcedure.input(z.object({ code: z.string().min(12).max(64) })).query(({ input }) => getLandingContext(input.code)),
    interaction: publicProcedure.input(landingInteractionInput).mutation(({ input }) => recordSimulationEvent({ publicCode: input.code, type: input.type })),
  }),
});
