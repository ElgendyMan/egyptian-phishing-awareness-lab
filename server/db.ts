import { and, desc, eq, gt, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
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
  trainingAchievements,
  trainingTeamJoinCodes,
  trainingProgress,
  trainingTeamMemberships,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { getTrainingJoinCodeAvailability, joinCodeFailureMessage } from "./trainingJoinCodes";
import { findExpiringJoinCodes } from "./joinCodeExpiryAlerts";
import { normalizeTeamReportPeriod, type TeamReportPeriodInput } from "./teamReportRange";
import { currentTrainingPlan } from "./trainingPlans";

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

export type TrainingProgressInput = {
  decisions: Record<string, "مشبوهة" | "آمنة">;
  quizAnswers: Record<string, number>;
  urlChecks: number;
  scenarioCorrect: number;
  quizScore: number;
  readiness: number;
};

type TrainingProgressState = TrainingProgressInput & {
  completedSessions: string[];
  streakDays: number;
  lastCompletedDate?: string;
};

const emptyTrainingProgress: TrainingProgressState = {
  decisions: {},
  quizAnswers: {},
  completedSessions: [],
  urlChecks: 0,
  scenarioCorrect: 0,
  quizScore: 0,
  readiness: 0,
  streakDays: 0,
};

function parseStoredObject<T extends Record<string, unknown>>(value: string, fallback: T) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as T : fallback;
  } catch {
    return fallback;
  }
}

function parseStoredDates(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

function asTrainingState(row: typeof trainingProgress.$inferSelect | undefined): TrainingProgressState {
  if (!row) return emptyTrainingProgress;
  return {
    decisions: parseStoredObject(row.scenarioDecisions, {}) as Record<string, "مشبوهة" | "آمنة">,
    quizAnswers: parseStoredObject(row.quizAnswers, {}) as Record<string, number>,
    completedSessions: parseStoredDates(row.completedSessions),
    urlChecks: row.urlChecks,
    scenarioCorrect: row.scenarioCorrect,
    quizScore: row.quizScore,
    readiness: row.readiness,
    streakDays: row.streakDays,
    lastCompletedDate: row.lastCompletedDate ?? undefined,
  };
}

export function achievementKeysForProgress(progress: Pick<TrainingProgressInput, "scenarioCorrect" | "quizScore" | "urlChecks" | "readiness"> & Pick<TrainingProgressState, "streakDays">) {
  const keys: string[] = [];
  if (progress.scenarioCorrect >= 3) keys.push("inbox-spotter");
  if (progress.urlChecks >= 2) keys.push("link-sleuth");
  if (progress.quizScore >= 75) keys.push("decision-ready");
  if (progress.streakDays >= 3) keys.push("consistent-practice");
  if (progress.readiness >= 85) keys.push("lab-ready");
  return keys;
}

export async function getTrainingProgressForUser(userId: number) {
  const db = await requireDb();
  const [progressRows, achievementRows, membershipRows] = await Promise.all([
    db.select().from(trainingProgress).where(eq(trainingProgress.userId, userId)).limit(1),
    db.select({ achievementKey: trainingAchievements.achievementKey, earnedAt: trainingAchievements.earnedAt }).from(trainingAchievements).where(eq(trainingAchievements.userId, userId)),
    db.select().from(trainingTeamMemberships).where(eq(trainingTeamMemberships.userId, userId)).limit(1),
  ]);
  const membership = membershipRows[0];
  const teamRows = membership
    ? await db.select({ id: participantGroups.id, name: participantGroups.name }).from(participantGroups).where(eq(participantGroups.id, membership.groupId)).limit(1)
    : [];
  return {
    state: asTrainingState(progressRows[0]),
    achievements: achievementRows.map(row => ({ key: row.achievementKey, earnedAt: row.earnedAt })),
    team: teamRows[0] ?? null,
  };
}

export async function saveTrainingProgressForUser(userId: number, input: TrainingProgressInput) {
  const db = await requireDb();
  const currentRows = await db.select().from(trainingProgress).where(eq(trainingProgress.userId, userId)).limit(1);
  const current = asTrainingState(currentRows[0]);
  const safeInput: TrainingProgressInput = {
    decisions: input.decisions,
    quizAnswers: input.quizAnswers,
    urlChecks: Math.max(0, Math.min(20, input.urlChecks)),
    scenarioCorrect: Math.max(0, Math.min(3, input.scenarioCorrect)),
    quizScore: Math.max(0, Math.min(100, input.quizScore)),
    readiness: Math.max(0, Math.min(100, input.readiness)),
  };
  const values = {
    userId,
    scenarioDecisions: JSON.stringify(safeInput.decisions),
    quizAnswers: JSON.stringify(safeInput.quizAnswers),
    completedSessions: JSON.stringify(current.completedSessions),
    urlChecks: safeInput.urlChecks,
    scenarioCorrect: safeInput.scenarioCorrect,
    quizScore: safeInput.quizScore,
    readiness: safeInput.readiness,
    streakDays: current.streakDays,
    lastCompletedDate: current.lastCompletedDate ?? null,
  };
  await db.insert(trainingProgress).values(values).onDuplicateKeyUpdate({
    set: {
      scenarioDecisions: values.scenarioDecisions,
      quizAnswers: values.quizAnswers,
      urlChecks: values.urlChecks,
      scenarioCorrect: values.scenarioCorrect,
      quizScore: values.quizScore,
      readiness: values.readiness,
    },
  });
  const keys = achievementKeysForProgress({ ...safeInput, streakDays: current.streakDays });
  for (const achievementKey of keys) {
    await db.insert(trainingAchievements).values({ userId, achievementKey }).onDuplicateKeyUpdate({ set: { achievementKey } });
  }
  return getTrainingProgressForUser(userId);
}

export async function completeTrainingSessionForUser(userId: number, dayKey: string) {
  const db = await requireDb();
  const currentRows = await db.select().from(trainingProgress).where(eq(trainingProgress.userId, userId)).limit(1);
  const current = asTrainingState(currentRows[0]);
  const previousDay = new Date(`${dayKey}T12:00:00Z`);
  previousDay.setUTCDate(previousDay.getUTCDate() - 1);
  const yesterdayKey = previousDay.toISOString().slice(0, 10);
  const alreadyRecorded = current.completedSessions.includes(dayKey);
  const completedSessions = alreadyRecorded ? current.completedSessions : [dayKey, ...current.completedSessions].slice(0, 8);
  const streakDays = alreadyRecorded ? current.streakDays : current.lastCompletedDate === yesterdayKey ? current.streakDays + 1 : 1;
  const values = {
    userId,
    scenarioDecisions: JSON.stringify(current.decisions),
    quizAnswers: JSON.stringify(current.quizAnswers),
    completedSessions: JSON.stringify(completedSessions),
    urlChecks: current.urlChecks,
    scenarioCorrect: current.scenarioCorrect,
    quizScore: current.quizScore,
    readiness: current.readiness,
    streakDays,
    lastCompletedDate: alreadyRecorded ? current.lastCompletedDate ?? null : dayKey,
  };
  await db.insert(trainingProgress).values(values).onDuplicateKeyUpdate({
    set: {
      completedSessions: values.completedSessions,
      streakDays: values.streakDays,
      lastCompletedDate: values.lastCompletedDate,
    },
  });
  const keys = achievementKeysForProgress({ ...current, streakDays });
  for (const achievementKey of keys) {
    await db.insert(trainingAchievements).values({ userId, achievementKey }).onDuplicateKeyUpdate({ set: { achievementKey } });
  }
  return getTrainingProgressForUser(userId);
}

export async function resetTrainingProgressForUser(userId: number) {
  const db = await requireDb();
  await Promise.all([
    db.delete(trainingProgress).where(eq(trainingProgress.userId, userId)),
    db.delete(trainingAchievements).where(eq(trainingAchievements.userId, userId)),
  ]);
  return getTrainingProgressForUser(userId);
}

type TrainingTeamSummaryInput = {
  groups: Array<{ id: number; name: string; description: string | null }>;
  memberships: Array<{ groupId: number; userId: number }>;
  progressRows: Array<{ userId: number; readiness: number; quizScore: number; scenarioCorrect: number }>;
  achievements: Array<{ userId: number }>;
};

const average = (values: number[]) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;

export function summarizeTrainingTeams(input: TrainingTeamSummaryInput) {
  return input.groups.map(group => {
    const memberIds = input.memberships.filter(member => member.groupId === group.id).map(member => member.userId);
    const progress = input.progressRows.filter(item => memberIds.includes(item.userId));
    const privacyThresholdMet = progress.length >= 3;
    const readiness = average(progress.map(item => item.readiness));
    const completed = progress.filter(item => item.readiness >= 75).length;
    const achievementCount = input.achievements.filter(item => memberIds.includes(item.userId)).length;
    const recommendation = progress.length === 0
      ? "عيّن المتدربين للفريق ثم اطلب منهم بدء المختبر لتظهر مؤشرات مجمّعة."
      : !privacyThresholdMet
        ? "تُخفى المقارنة إلى أن يكتمل تقدم ثلاثة متدربين على الأقل لحماية الخصوصية."
        : readiness < 60
          ? "ركّز على محاكاة الرسائل وقراءة مؤشرات الاستعجال قبل الانتقال للاختبار."
          : readiness < 75
            ? "عزّز فحص الروابط والإبلاغ داخل الفريق لرفع الجاهزية."
            : "الجاهزية جيدة؛ أضف سيناريوهات متدرجة للحفاظ على مستوى الفريق.";
    return {
      groupId: group.id,
      name: group.name,
      description: group.description,
      trainingMemberCount: memberIds.length,
      engagedMemberCount: progress.length,
      privacyThresholdMet,
      averageReadiness: privacyThresholdMet ? readiness : null,
      averageQuizScore: privacyThresholdMet ? average(progress.map(item => item.quizScore)) : null,
      averageScenarioCorrect: privacyThresholdMet ? average(progress.map(item => item.scenarioCorrect)) : null,
      completionRate: privacyThresholdMet ? percentage(completed, progress.length) : null,
      achievementCount: privacyThresholdMet ? achievementCount : null,
      recommendation,
    };
  });
}

export async function getTrainingAdminOverview() {
  const db = await requireDb();
  const [groups, memberships, progressRows, achievements, userRows, joinCodeRows] = await Promise.all([
    db.select().from(participantGroups),
    db.select({ groupId: trainingTeamMemberships.groupId, userId: trainingTeamMemberships.userId }).from(trainingTeamMemberships),
    db.select({ userId: trainingProgress.userId, readiness: trainingProgress.readiness, quizScore: trainingProgress.quizScore, scenarioCorrect: trainingProgress.scenarioCorrect }).from(trainingProgress),
    db.select({ userId: trainingAchievements.userId }).from(trainingAchievements),
    db.select({ id: users.id, name: users.name, role: users.role }).from(users),
    db.select().from(trainingTeamJoinCodes).orderBy(desc(trainingTeamJoinCodes.createdAt)),
  ]);
  const teams = summarizeTrainingTeams({ groups, memberships, progressRows, achievements });
  const teamByUserId = new Map(memberships.map(member => [member.userId, member.groupId]));
  return {
    teams,
    users: userRows.filter(user => user.role !== "admin").map(user => ({
      userId: user.id,
      displayName: user.name?.trim() || `مستخدم #${user.id}`,
      groupId: teamByUserId.get(user.id) ?? null,
    })),
    joinCodes: joinCodeRows.map(item => ({
      id: item.id,
      groupId: item.groupId,
      code: item.code,
      maxUses: item.maxUses,
      usedCount: item.usedCount,
      expiresAt: item.expiresAt,
      isActive: item.isActive,
      createdAt: item.createdAt,
    })),
    privacyNotice: "لا تعرض هذه اللوحة نتائج الأفراد؛ تظهر مؤشرات الفريق فقط بعد وجود ثلاثة متدربين لديهم تقدم مسجل على الأقل.",
  };
}

export async function createTrainingTeam(input: { name: string; description?: string }) {
  return createGroup(input);
}

export async function getTeamDetailedReport(groupId: number, periodInput?: TeamReportPeriodInput) {
  const db = await requireDb();
  const period = normalizeTeamReportPeriod(periodInput);
  const now = new Date();
  const [groupRows, membershipRows, codeRows, auditRows] = await Promise.all([
    db.select({ id: participantGroups.id, name: participantGroups.name, description: participantGroups.description }).from(participantGroups).where(eq(participantGroups.id, groupId)).limit(1),
    db.select({ groupId: trainingTeamMemberships.groupId, userId: trainingTeamMemberships.userId }).from(trainingTeamMemberships).where(eq(trainingTeamMemberships.groupId, groupId)),
    db.select({ id: trainingTeamJoinCodes.id, groupId: trainingTeamJoinCodes.groupId, createdAt: trainingTeamJoinCodes.createdAt, expiresAt: trainingTeamJoinCodes.expiresAt, isActive: trainingTeamJoinCodes.isActive }).from(trainingTeamJoinCodes).where(eq(trainingTeamJoinCodes.groupId, groupId)),
    db.select({ action: auditLogs.action, createdAt: auditLogs.createdAt }).from(auditLogs).where(and(eq(auditLogs.groupId, groupId), sql`${auditLogs.action} in ('join_code_created', 'join_code_used')`)),
  ]);
  const group = groupRows[0];
  if (!group) throw new Error("الفريق المحدد غير موجود.");
  const memberIds = membershipRows.map(member => member.userId);
  const timeFilters = [
    ...(period.startAt ? [gte(trainingProgress.updatedAt, period.startAt)] : []),
    ...(period.endAt ? [lte(trainingProgress.updatedAt, period.endAt)] : []),
  ];
  const achievementTimeFilters = [
    ...(period.startAt ? [gte(trainingAchievements.earnedAt, period.startAt)] : []),
    ...(period.endAt ? [lte(trainingAchievements.earnedAt, period.endAt)] : []),
  ];
  let progressRows: Array<{ userId: number; readiness: number; quizScore: number; scenarioCorrect: number }> = [];
  let achievementRows: Array<{ userId: number }> = [];
  if (memberIds.length) {
    [progressRows, achievementRows] = await Promise.all([
      db.select({ userId: trainingProgress.userId, readiness: trainingProgress.readiness, quizScore: trainingProgress.quizScore, scenarioCorrect: trainingProgress.scenarioCorrect }).from(trainingProgress).where(and(inArray(trainingProgress.userId, memberIds), ...timeFilters)),
      db.select({ userId: trainingAchievements.userId }).from(trainingAchievements).where(and(inArray(trainingAchievements.userId, memberIds), ...achievementTimeFilters)),
    ]);
  }
  const [team] = summarizeTrainingTeams({ groups: [group], memberships: membershipRows, progressRows, achievements: achievementRows });
  const insidePeriod = (date: Date) => (!period.startAt || date >= period.startAt) && (!period.endAt || date <= period.endAt);
  const teamCodes = codeRows.filter(code => insidePeriod(code.createdAt));
  const scopedAuditRows = auditRows.filter(event => insidePeriod(event.createdAt));
  return {
    generatedAt: now,
    period: { startDate: period.startDate, endDate: period.endDate },
    team,
    joinCodeActivity: {
      issuedCount: teamCodes.length,
      activeCount: teamCodes.filter(code => code.isActive && (!code.expiresAt || code.expiresAt > now)).length,
      usedCount: scopedAuditRows.filter(event => event.action === "join_code_used").length,
    },
    privacyNotice: "لا تعرض هذه اللوحة نتائج الأفراد؛ تظهر مؤشرات الفريق فقط بعد وجود ثلاثة متدربين لديهم تقدم مسجل خلال الفترة المختارة على الأقل.",
  };
}

export async function getTrainingJoinCodeExpiryAlerts(input?: { warningDays?: number }) {
  const db = await requireDb();
  const warningDays = Math.min(Math.max(input?.warningDays ?? 3, 1), 30);
  const now = new Date();
  const [groups, codes] = await Promise.all([
    db.select({ id: participantGroups.id, name: participantGroups.name }).from(participantGroups),
    db.select({ id: trainingTeamJoinCodes.id, groupId: trainingTeamJoinCodes.groupId, expiresAt: trainingTeamJoinCodes.expiresAt, isActive: trainingTeamJoinCodes.isActive }).from(trainingTeamJoinCodes).where(and(eq(trainingTeamJoinCodes.isActive, true), gt(trainingTeamJoinCodes.expiresAt, now), lte(trainingTeamJoinCodes.expiresAt, new Date(now.getTime() + warningDays * 86_400_000)))),
  ]);
  const groupNames = new Map(groups.map(group => [group.id, group.name]));
  return findExpiringJoinCodes(codes, now, warningDays).map(code => ({
    id: code.id,
    groupId: code.groupId,
    groupName: groupNames.get(code.groupId) ?? `فريق #${code.groupId}`,
    expiresAt: code.expiresAt!,
    daysRemaining: code.daysRemaining,
  }));
}

export async function assignUserToTrainingTeam(input: { userId: number; groupId: number }) {
  const db = await requireDb();
  const [groupRows, userRows] = await Promise.all([
    db.select({ id: participantGroups.id }).from(participantGroups).where(eq(participantGroups.id, input.groupId)).limit(1),
    db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, input.userId)).limit(1),
  ]);
  if (!groupRows[0]) throw new Error("الفريق المحدد غير موجود.");
  if (!userRows[0] || userRows[0].role === "admin") throw new Error("المستخدم المحدد غير متاح للإسناد إلى فريق تدريبي.");
  await db.insert(trainingTeamMemberships).values(input).onDuplicateKeyUpdate({ set: { groupId: input.groupId } });
  return { success: true } as const;
}

export type JoinCodeAuditAction = "join_code_created" | "join_code_revoked" | "join_code_used";

/** Stores only operational IDs and an action type; no code value, name, IP, or device data. */
export async function logJoinCodeAuditEvent(input: { actorUserId: number; action: JoinCodeAuditAction; joinCodeId: number; groupId: number }) {
  const db = await requireDb();
  await db.insert(auditLogs).values({
    actorUserId: input.actorUserId,
    action: input.action,
    groupId: input.groupId,
    joinCodeId: input.joinCodeId,
    details: null,
  });
}

export async function getJoinCodeAuditLog(input?: { groupId?: number; limit?: number }) {
  const db = await requireDb();
  const limit = Math.min(Math.max(input?.limit ?? 100, 1), 200);
  const selection = {
    id: auditLogs.id,
    action: auditLogs.action,
    groupId: auditLogs.groupId,
    joinCodeId: auditLogs.joinCodeId,
    createdAt: auditLogs.createdAt,
  };
  const actionFilter = sql`${auditLogs.action} in ('join_code_created', 'join_code_revoked', 'join_code_used')`;
  if (input?.groupId) {
    return db.select(selection).from(auditLogs).where(and(eq(auditLogs.groupId, input.groupId), actionFilter)).orderBy(desc(auditLogs.createdAt)).limit(limit);
  }
  return db.select(selection).from(auditLogs).where(actionFilter).orderBy(desc(auditLogs.createdAt)).limit(limit);
}

export async function createTrainingTeamJoinCode(input: { groupId: number; createdByUserId: number; maxUses?: number; expiresAt?: Date }) {
  const db = await requireDb();
  const [group] = await db.select({ id: participantGroups.id }).from(participantGroups).where(eq(participantGroups.id, input.groupId)).limit(1);
  if (!group) throw new Error("الفريق المحدد غير موجود.");

  const code = nanoid(12).toUpperCase();
  const result = await db.insert(trainingTeamJoinCodes).values({
    groupId: input.groupId,
    code,
    maxUses: input.maxUses ?? null,
    expiresAt: input.expiresAt ?? null,
    createdByUserId: input.createdByUserId,
  });
  const joinCodeId = Number(result[0].insertId);
  await logJoinCodeAuditEvent({ actorUserId: input.createdByUserId, action: "join_code_created", joinCodeId, groupId: input.groupId });
  return { code };
}

export async function revokeTrainingTeamJoinCode(input: { codeId: number; actorUserId: number }) {
  const db = await requireDb();
  const [joinCode] = await db.select({ id: trainingTeamJoinCodes.id, groupId: trainingTeamJoinCodes.groupId, isActive: trainingTeamJoinCodes.isActive }).from(trainingTeamJoinCodes).where(eq(trainingTeamJoinCodes.id, input.codeId)).limit(1);
  if (!joinCode) throw new Error("رمز الانضمام المحدد غير موجود.");
  if (joinCode.isActive) {
    await db.update(trainingTeamJoinCodes).set({ isActive: false }).where(eq(trainingTeamJoinCodes.id, input.codeId));
    await logJoinCodeAuditEvent({ actorUserId: input.actorUserId, action: "join_code_revoked", joinCodeId: joinCode.id, groupId: joinCode.groupId });
  }
  return { success: true } as const;
}

export async function joinTrainingTeamWithCode(input: { userId: number; code: string }) {
  const db = await requireDb();
  const normalizedCode = input.code.trim().toUpperCase();
  if (!normalizedCode) throw new Error("اكتب رمز الانضمام أولاً.");

  const outcome = await db.transaction(async tx => {
    const [joinCode] = await tx.select().from(trainingTeamJoinCodes).where(eq(trainingTeamJoinCodes.code, normalizedCode)).limit(1);
    if (!joinCode) throw new Error("رمز الانضمام غير صالح أو تم إلغاؤه.");
    const now = new Date();
    const availability = getTrainingJoinCodeAvailability(joinCode, now);
    if (!availability.usable) throw new Error(joinCodeFailureMessage(availability.reason));

    const [team] = await tx.select({ id: participantGroups.id, name: participantGroups.name }).from(participantGroups).where(eq(participantGroups.id, joinCode.groupId)).limit(1);
    if (!team) throw new Error("الفريق المرتبط بهذا الرمز لم يعد متاحاً.");

    const [membership] = await tx.select().from(trainingTeamMemberships).where(eq(trainingTeamMemberships.userId, input.userId)).limit(1);
    if (membership?.groupId === team.id) return { success: true as const, alreadyJoined: true, team, joinCodeId: joinCode.id };

    const teamMemberships = await tx.select({ id: trainingTeamMemberships.id }).from(trainingTeamMemberships).where(eq(trainingTeamMemberships.groupId, team.id));
    if (teamMemberships.length >= currentTrainingPlan().maxLearnersPerTeam) throw new Error(`الفريق وصل إلى الحد الأقصى للمتدربين في خطة ${currentTrainingPlan().label}.`);

    const atomicAvailability = [
      eq(trainingTeamJoinCodes.id, joinCode.id),
      eq(trainingTeamJoinCodes.isActive, true),
      or(isNull(trainingTeamJoinCodes.expiresAt), gt(trainingTeamJoinCodes.expiresAt, now)),
      ...(joinCode.maxUses === null ? [] : [lt(trainingTeamJoinCodes.usedCount, joinCode.maxUses)]),
    ];
    const result = await tx.update(trainingTeamJoinCodes).set({ usedCount: sql`${trainingTeamJoinCodes.usedCount} + 1` }).where(and(...atomicAvailability));
    const rawResult = (Array.isArray(result) ? result[0] : result) as { affectedRows?: number };
    if (!rawResult.affectedRows) throw new Error("رمز الانضمام لم يعد متاحاً. جرّب رمزاً آخر.");

    await tx.insert(trainingTeamMemberships).values({ userId: input.userId, groupId: team.id }).onDuplicateKeyUpdate({ set: { groupId: team.id } });
    return { success: true as const, alreadyJoined: false, team, joinCodeId: joinCode.id };
  });
  if (!outcome.alreadyJoined) {
    await logJoinCodeAuditEvent({ actorUserId: input.userId, action: "join_code_used", joinCodeId: outcome.joinCodeId, groupId: outcome.team.id });
  }
  return { success: outcome.success, alreadyJoined: outcome.alreadyJoined, team: outcome.team };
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
