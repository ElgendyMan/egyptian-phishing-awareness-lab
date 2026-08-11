import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { nanoid } from "nanoid";
import {
  campaignAssignments,
  campaigns,
  groupMemberships,
  InsertUser,
  participantGroups,
  participants,
  simulationEvents,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة حالياً.");
  return db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId, lastSignedIn: user.lastSignedIn ?? new Date() };
  const updateSet: Record<string, unknown> = { lastSignedIn: values.lastSignedIn };
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  values.role = user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user");
  updateSet.role = values.role;
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getAwarenessSnapshot() {
  const db = await requireDb();
  const [groups, participantRows, memberships, campaignRows, assignments, events] = await Promise.all([
    db.select().from(participantGroups),
    db.select().from(participants),
    db.select().from(groupMemberships),
    db.select().from(campaigns),
    db.select().from(campaignAssignments),
    db.select().from(simulationEvents),
  ]);
  return { groups, participants: participantRows, memberships, campaigns: campaignRows, assignments, events };
}

type Snapshot = Awaited<ReturnType<typeof getAwarenessSnapshot>>;

const percentage = (numerator: number, denominator: number) =>
  denominator === 0 ? 0 : Math.round((numerator / denominator) * 100);

const sensitiveCredentialPatterns = [
  /\bpassword\b/i,
  /\bpasscode\b/i,
  /\botp\b/i,
  /verification\s+code/i,
  /كلمة\s*المرور/,
  /رمز\s*(التحقق|التأكيد)/,
];

export function isSafeTrainingCopy(message?: string) {
  return !message || !sensitiveCredentialPatterns.some(pattern => pattern.test(message));
}

export function validateCampaignCreation(input: { authorizationConfirmed: boolean; targetGroupId: number; customMessage?: string }) {
  if (!input.authorizationConfirmed) throw new Error("يلزم تأكيد التفويض التنظيمي قبل إنشاء الحملة.");
  if (!Number.isInteger(input.targetGroupId) || input.targetGroupId < 1) throw new Error("المجموعة المستهدفة غير صالحة.");
  if (!isSafeTrainingCopy(input.customMessage)) throw new Error("لا تسمح المنصة بأي نص يطلب كلمات مرور أو رموز تحقق أو بيانات اعتماد.");
}

export function assertTargetGroupExists(group: { id: number } | undefined) {
  if (!group) throw new Error("المجموعة المستهدفة غير موجودة أو لم تعد متاحة.");
  return group;
}

function eventSets(events: Snapshot["events"]) {
  const byAssignment = new Map<number, Set<"opened" | "clicked" | "reported">>();
  for (const event of events) {
    const current = byAssignment.get(event.assignmentId) ?? new Set<"opened" | "clicked" | "reported">();
    current.add(event.type);
    byAssignment.set(event.assignmentId, current);
  }
  return byAssignment;
}

export function summarizeAwareness(snapshot: Snapshot) {
  const eventsByAssignment = eventSets(snapshot.events);
  const campaignMetrics = snapshot.campaigns.map(campaign => {
    const assignments = snapshot.assignments.filter(item => item.campaignId === campaign.id);
    const opened = assignments.filter(item => eventsByAssignment.get(item.id)?.has("opened")).length;
    const clicked = assignments.filter(item => eventsByAssignment.get(item.id)?.has("clicked")).length;
    const reported = assignments.filter(item => eventsByAssignment.get(item.id)?.has("reported")).length;
    return {
      campaignId: campaign.id,
      assigned: assignments.length,
      opened,
      clicked,
      reported,
      openRate: percentage(opened, assignments.length),
      clickRate: percentage(clicked, assignments.length),
      reportRate: percentage(reported, assignments.length),
    };
  });
  const assigned = snapshot.assignments.length;
  const clicked = campaignMetrics.reduce((sum, item) => sum + item.clicked, 0);
  const reported = campaignMetrics.reduce((sum, item) => sum + item.reported, 0);
  return {
    totalParticipants: snapshot.participants.filter(item => item.active).length,
    totalAssignments: assigned,
    clickRate: percentage(clicked, assigned),
    reportRate: percentage(reported, assigned),
    campaignMetrics,
  };
}

export async function createGroup(input: { name: string; description?: string }) {
  const db = await requireDb();
  const result = await db.insert(participantGroups).values({ name: input.name, description: input.description ?? null });
  return Number(result[0].insertId);
}

export async function createPseudonymousParticipants(input: { groupId: number; count: number }) {
  const db = await requireDb();
  const group = await db.select({ id: participantGroups.id }).from(participantGroups).where(eq(participantGroups.id, input.groupId)).limit(1);
  if (!group[0]) throw new Error("المجموعة المحددة غير موجودة.");
  const participantIds: number[] = [];
  for (let index = 0; index < input.count; index += 1) {
    const result = await db.insert(participants).values({ referenceCode: `P-${nanoid(10).toUpperCase()}` });
    participantIds.push(Number(result[0].insertId));
  }
  await db.insert(groupMemberships).values(participantIds.map(participantId => ({ groupId: input.groupId, participantId })));
  return participantIds.length;
}

export async function createCampaign(input: {
  title: string;
  scenarioKey: string;
  customMessage?: string;
  targetGroupId: number;
  authorizationConfirmed: boolean;
  createdByUserId: number;
}, dbOverride?: Awaited<ReturnType<typeof requireDb>>) {
  validateCampaignCreation(input);
  const db = dbOverride ?? await requireDb();
  const targetGroup = await db.select({ id: participantGroups.id }).from(participantGroups).where(eq(participantGroups.id, input.targetGroupId)).limit(1);
  assertTargetGroupExists(targetGroup[0]);
  const campaignResult = await db.insert(campaigns).values({
    title: input.title,
    scenarioKey: input.scenarioKey,
    customMessage: input.customMessage ?? null,
    targetGroupId: input.targetGroupId,
    authorizationConfirmed: true,
    createdByUserId: input.createdByUserId,
  });
  const campaignId = Number(campaignResult[0].insertId);
  const members = await db.select({ participantId: groupMemberships.participantId }).from(groupMemberships).where(eq(groupMemberships.groupId, input.targetGroupId));
  if (members.length > 0) {
    await db.insert(campaignAssignments).values(members.map(member => ({
      campaignId,
      participantId: member.participantId,
      publicCode: nanoid(24),
    })));
  }
  return { campaignId, assigned: members.length };
}

export async function activateCampaign(campaignId: number) {
  const db = await requireDb();
  const campaign = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (!campaign[0]) throw new Error("الحملة غير موجودة.");
  if (!campaign[0].authorizationConfirmed) throw new Error("لا يمكن تفعيل حملة بلا تفويض مُسجّل.");
  await db.update(campaigns).set({ status: "active", activatedAt: new Date() }).where(eq(campaigns.id, campaignId));
}

export async function getLandingContext(publicCode: string) {
  const db = await requireDb();
  const assignment = await db.select().from(campaignAssignments).where(eq(campaignAssignments.publicCode, publicCode)).limit(1);
  if (!assignment[0]) return null;
  const campaign = await db.select().from(campaigns).where(eq(campaigns.id, assignment[0].campaignId)).limit(1);
  if (!campaign[0] || campaign[0].status !== "active") return null;
  return { campaignId: campaign[0].id, title: campaign[0].title, scenarioKey: campaign[0].scenarioKey, customMessage: campaign[0].customMessage };
}

export async function recordSimulationEvent(input: { publicCode: string; type: "opened" | "clicked" | "reported" }) {
  const db = await requireDb();
  const assignment = await db.select().from(campaignAssignments).where(eq(campaignAssignments.publicCode, input.publicCode)).limit(1);
  if (!assignment[0]) return { recorded: false };
  const campaign = await db.select().from(campaigns).where(eq(campaigns.id, assignment[0].campaignId)).limit(1);
  if (!campaign[0] || campaign[0].status !== "active") return { recorded: false };
  const existing = await db.select({ id: simulationEvents.id }).from(simulationEvents).where(and(
    eq(simulationEvents.assignmentId, assignment[0].id),
    eq(simulationEvents.type, input.type),
  )).limit(1);
  if (!existing[0]) await db.insert(simulationEvents).values({ campaignId: campaign[0].id, assignmentId: assignment[0].id, type: input.type });
  return { recorded: true };
}
