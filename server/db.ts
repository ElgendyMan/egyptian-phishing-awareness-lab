import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { nanoid } from "nanoid";
import {
  adminNotifications,
  auditLogs,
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
  const [groups, participantRows, memberships, campaignRows, assignments, events, notifications, audits] = await Promise.all([
    db.select().from(participantGroups),
    db.select().from(participants),
    db.select().from(groupMemberships),
    db.select().from(campaigns),
    db.select().from(campaignAssignments),
    db.select().from(simulationEvents),
    db.select().from(adminNotifications),
    db.select().from(auditLogs),
  ]);
  return { groups, participants: participantRows, memberships, campaigns: campaignRows, assignments, events, notifications, audits };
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

export function validateCampaignCreation(input: { authorizationConfirmed: boolean; scopeConfirmed: boolean; privacyConfirmed: boolean; approvalReference: string; expiresAt: Date; targetGroupId: number; customMessage?: string }) {
  if (!input.authorizationConfirmed) throw new Error("يلزم تأكيد التفويض التنظيمي قبل إنشاء الحملة.");
  if (!input.scopeConfirmed) throw new Error("يلزم تأكيد أن نطاق المجموعة مصرح به قبل إنشاء الحملة.");
  if (!input.privacyConfirmed) throw new Error("يلزم تأكيد ضوابط الخصوصية قبل إنشاء الحملة.");
  if (input.approvalReference.trim().length < 3) throw new Error("أدخل مرجع موافقة صالحاً للحملة.");
  if (input.expiresAt.getTime() <= Date.now()) throw new Error("تاريخ انتهاء الحملة يجب أن يكون مستقبلياً.");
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

type CampaignMetrics = ReturnType<typeof summarizeAwareness>["campaignMetrics"][number];

export function deriveCampaignIntelligence(metrics: CampaignMetrics | undefined) {
  if (!metrics || metrics.assigned === 0) {
    return { maturityScore: 0, riskScore: 0, riskLevel: "unrated" as const, recommendation: "فعّل الحملة المصرح بها لجمع مؤشرات وعي مجمّعة." };
  }
  const riskScore = Math.min(100, Math.round(metrics.clickRate * 1.35 + Math.max(0, 30 - metrics.reportRate) * 0.8));
  const maturityScore = Math.max(0, Math.min(100, 100 - riskScore));
  const riskLevel = riskScore >= 55 ? "high" as const : riskScore >= 30 ? "medium" as const : "low" as const;
  const recommendation = metrics.clickRate >= 25
    ? "ركّز على تدريب التحقق من الروابط ورفع البلاغات داخل المجموعة المستهدفة."
    : metrics.reportRate < 20
      ? "عزّز سلوك الإبلاغ السريع عبر تدريب قصير وتمرين متابعة مصرح به."
      : "المؤشرات إيجابية؛ استخدم سيناريو مختلفاً في الجولة القادمة للحفاظ على جودة القياس.";
  return { maturityScore, riskScore, riskLevel, recommendation };
}

/** Aggregate only event type and pseudonymous assignment IDs into daily trend metrics. */
export function buildDailyAwarenessTrend(snapshot: Snapshot) {
  const byDay = new Map<string, { assignments: Set<number>; clicks: Set<number>; reports: Set<number> }>();
  for (const event of snapshot.events) {
    if (!event.occurredAt) continue;
    const day = new Date(event.occurredAt).toISOString().slice(0, 10);
    const entry = byDay.get(day) ?? { assignments: new Set<number>(), clicks: new Set<number>(), reports: new Set<number>() };
    entry.assignments.add(event.assignmentId);
    if (event.type === "clicked") entry.clicks.add(event.assignmentId);
    if (event.type === "reported") entry.reports.add(event.assignmentId);
    byDay.set(day, entry);
  }
  return Array.from(byDay.entries()).sort(([left], [right]) => left.localeCompare(right)).slice(-14).map(([day, entry]) => {
    const assigned = entry.assignments.size;
    const clickRate = assigned ? Math.round((entry.clicks.size / assigned) * 100) : 0;
    const reportRate = assigned ? Math.round((entry.reports.size / assigned) * 100) : 0;
    const maturityScore = Math.max(0, Math.min(100, 100 - Math.round(clickRate * 1.35 + Math.max(0, 30 - reportRate) * 0.8)));
    return { day, clickRate, reportRate, maturityScore };
  });
}

export function campaignGovernanceState(campaign: Snapshot["campaigns"][number]) {
  const hasFutureExpiry = !!campaign.expiresAt && campaign.expiresAt.getTime() > Date.now();
  return {
    authorization: campaign.authorizationConfirmed,
    scope: campaign.scopeConfirmed,
    privacy: campaign.privacyConfirmed,
    approvalReference: Boolean(campaign.approvalReference),
    expiry: hasFutureExpiry,
    ready: campaign.authorizationConfirmed && campaign.scopeConfirmed && campaign.privacyConfirmed && Boolean(campaign.approvalReference) && hasFutureExpiry,
  };
}

async function writeAuditLog(db: Awaited<ReturnType<typeof requireDb>>, input: { actorUserId?: number | null; action: "campaign_created" | "campaign_activated" | "campaign_archived" | "notification_read"; campaignId?: number | null; details?: string | null }) {
  await db.insert(auditLogs).values({ actorUserId: input.actorUserId ?? null, action: input.action, campaignId: input.campaignId ?? null, details: input.details ?? null });
}

async function writeNotification(db: Awaited<ReturnType<typeof requireDb>>, input: { dedupeKey: string; severity: "info" | "warning" | "critical"; title: string; description: string; campaignId?: number | null }) {
  await db.insert(adminNotifications).values({ ...input, campaignId: input.campaignId ?? null }).onDuplicateKeyUpdate({ set: { dedupeKey: input.dedupeKey } });
}

async function archiveCampaign(db: Awaited<ReturnType<typeof requireDb>>, campaign: Snapshot["campaigns"][number]) {
  if (campaign.status !== "active" || !campaign.expiresAt || campaign.expiresAt.getTime() > Date.now()) return false;
  await db.update(campaigns).set({ status: "completed", completedAt: new Date() }).where(eq(campaigns.id, campaign.id));
  await Promise.all([
    writeAuditLog(db, { actorUserId: campaign.createdByUserId, action: "campaign_archived", campaignId: campaign.id, details: "أرشفة تلقائية لانتهاء نافذة المحاكاة." }),
    writeNotification(db, { dedupeKey: `expiry-${campaign.id}`, severity: "info", title: "تمت أرشفة حملة تلقائياً", description: `انتهت نافذة الوصول الآمنة لحملة «${campaign.title}».`, campaignId: campaign.id }),
  ]);
  return true;
}

export async function archiveExpiredCampaigns() {
  const db = await requireDb();
  const activeCampaigns = await db.select().from(campaigns).where(eq(campaigns.status, "active"));
  const archived = await Promise.all(activeCampaigns.map(campaign => archiveCampaign(db, campaign)));
  return archived.filter(Boolean).length;
}

export async function getAutomationCenter() {
  await archiveExpiredCampaigns();
  const snapshot = await getAwarenessSnapshot();
  const summary = summarizeAwareness(snapshot);
  const campaignInsights = snapshot.campaigns.map(campaign => {
    const metrics = summary.campaignMetrics.find(item => item.campaignId === campaign.id);
    return { campaignId: campaign.id, title: campaign.title, status: campaign.status, governance: campaignGovernanceState(campaign), ...deriveCampaignIntelligence(metrics) };
  });
  const activeCampaigns = snapshot.campaigns.filter(item => item.status === "active");
  return {
    health: {
      privacyGuard: true,
      credentialCapture: false,
      activeCampaigns: activeCampaigns.length,
      unattendedExpiries: activeCampaigns.filter(item => !item.expiresAt || item.expiresAt.getTime() <= Date.now()).length,
      governanceReady: campaignInsights.filter(item => item.governance.ready).length,
    },
    notifications: snapshot.notifications.filter(item => !item.isRead).slice(-8).reverse(),
    audits: snapshot.audits.slice(-10).reverse(),
    campaignInsights,
    dailyTrend: buildDailyAwarenessTrend(snapshot),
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
  scopeConfirmed: boolean;
  privacyConfirmed: boolean;
  approvalReference: string;
  expiresAt: Date;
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
    scopeConfirmed: input.scopeConfirmed,
    privacyConfirmed: input.privacyConfirmed,
    approvalReference: input.approvalReference.trim(),
    expiresAt: input.expiresAt,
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
  await Promise.all([
    writeAuditLog(db, { actorUserId: input.createdByUserId, action: "campaign_created", campaignId, details: `إنشاء حملة مصرح بها مع نافذة انتهاء ${input.expiresAt.toISOString()}.` }),
    writeNotification(db, { dedupeKey: `created-${campaignId}`, severity: "info", title: "تم إنشاء حملة جديدة", description: `الحملة «${input.title}» جاهزة للمراجعة قبل التنشيط.`, campaignId }),
  ]);
  return { campaignId, assigned: members.length };
}

export async function activateCampaign(campaignId: number, actorUserId?: number) {
  const db = await requireDb();
  const campaign = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (!campaign[0]) throw new Error("الحملة غير موجودة.");
  if (!campaignGovernanceState(campaign[0]).ready) throw new Error("لا يمكن تفعيل الحملة قبل اكتمال قائمة الحوكمة ونافذة الصلاحية.");
  await db.update(campaigns).set({ status: "active", activatedAt: new Date() }).where(eq(campaigns.id, campaignId));
  await Promise.all([
    writeAuditLog(db, { actorUserId: actorUserId ?? campaign[0].createdByUserId, action: "campaign_activated", campaignId, details: "تفعيل حملة ضمن نافذة تدريب مصرح بها." }),
    writeNotification(db, { dedupeKey: `activated-${campaignId}`, severity: "info", title: "الحملة نشطة الآن", description: `تم تفعيل «${campaign[0].title}» داخل بيئة التدريب المصرح بها.`, campaignId }),
  ]);
}

export async function getLandingContext(publicCode: string) {
  const db = await requireDb();
  const assignment = await db.select().from(campaignAssignments).where(eq(campaignAssignments.publicCode, publicCode)).limit(1);
  if (!assignment[0]) return null;
  const campaign = await db.select().from(campaigns).where(eq(campaigns.id, assignment[0].campaignId)).limit(1);
  if (campaign[0]) await archiveCampaign(db, campaign[0]);
  if (!campaign[0] || campaign[0].status !== "active") return null;
  return { campaignId: campaign[0].id, title: campaign[0].title, scenarioKey: campaign[0].scenarioKey, customMessage: campaign[0].customMessage };
}

export async function recordSimulationEvent(input: { publicCode: string; type: "opened" | "clicked" | "reported" }) {
  const db = await requireDb();
  const assignment = await db.select().from(campaignAssignments).where(eq(campaignAssignments.publicCode, input.publicCode)).limit(1);
  if (!assignment[0]) return { recorded: false };
  const campaign = await db.select().from(campaigns).where(eq(campaigns.id, assignment[0].campaignId)).limit(1);
  if (campaign[0]) await archiveCampaign(db, campaign[0]);
  if (!campaign[0] || campaign[0].status !== "active") return { recorded: false };
  const existing = await db.select({ id: simulationEvents.id }).from(simulationEvents).where(and(
    eq(simulationEvents.assignmentId, assignment[0].id),
    eq(simulationEvents.type, input.type),
  )).limit(1);
  if (!existing[0]) {
    await db.insert(simulationEvents).values({ campaignId: campaign[0].id, assignmentId: assignment[0].id, type: input.type });
    if (input.type === "clicked") {
      const campaignEvents = await db.select().from(simulationEvents).where(eq(simulationEvents.campaignId, campaign[0].id));
      const assignments = await db.select({ id: campaignAssignments.id }).from(campaignAssignments).where(eq(campaignAssignments.campaignId, campaign[0].id));
      const uniqueClicked = new Set(campaignEvents.filter(event => event.type === "clicked").map(event => event.assignmentId)).size;
      if (assignments.length >= 5 && (uniqueClicked / assignments.length) >= 0.35) {
        await writeNotification(db, { dedupeKey: `risk-${campaign[0].id}`, severity: "warning", title: "معدل نقر يحتاج متابعة", description: `تجاوز معدل النقر 35% في «${campaign[0].title}». راجع التوصية التوعوية المجمّعة.`, campaignId: campaign[0].id });
      }
    }
  }
  return { recorded: true };
}

export async function markNotificationRead(notificationId: number, actorUserId: number) {
  const db = await requireDb();
  const notification = await db.select().from(adminNotifications).where(eq(adminNotifications.id, notificationId)).limit(1);
  if (!notification[0]) throw new Error("التنبيه غير موجود.");
  await db.update(adminNotifications).set({ isRead: true }).where(eq(adminNotifications.id, notificationId));
  await writeAuditLog(db, { actorUserId, action: "notification_read", campaignId: notification[0].campaignId, details: `تمت قراءة التنبيه: ${notification[0].title}` });
  return { success: true };
}
