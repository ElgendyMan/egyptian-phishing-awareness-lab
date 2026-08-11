import { boolean, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Participant data is deliberately pseudonymous. The application does not
 * persist participant names, email addresses, passwords, IP addresses, or
 * browser fingerprints.
 */
export const participantGroups = mysqlTable("participantGroups", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const participants = mysqlTable("participants", {
  id: int("id").autoincrement().primaryKey(),
  referenceCode: varchar("referenceCode", { length: 32 }).notNull().unique(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const groupMemberships = mysqlTable(
  "groupMemberships",
  {
    id: int("id").autoincrement().primaryKey(),
    groupId: int("groupId").notNull(),
    participantId: int("participantId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    groupParticipantIdx: index("group_participant_idx").on(table.groupId, table.participantId),
  }),
);

export const campaignStatus = mysqlEnum("campaignStatus", ["draft", "active", "completed"]);

export const campaigns = mysqlTable(
  "campaigns",
  {
    id: int("id").autoincrement().primaryKey(),
    title: varchar("title", { length: 160 }).notNull(),
    scenarioKey: varchar("scenarioKey", { length: 80 }).notNull(),
    customMessage: text("customMessage"),
    targetGroupId: int("targetGroupId").notNull(),
    status: campaignStatus.default("draft").notNull(),
    authorizationConfirmed: boolean("authorizationConfirmed").default(false).notNull(),
    createdByUserId: int("createdByUserId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    activatedAt: timestamp("activatedAt"),
  },
  table => ({
    campaignGroupIdx: index("campaign_group_idx").on(table.targetGroupId),
    campaignStatusIdx: index("campaign_status_idx").on(table.status),
  }),
);

/** A unique opaque code maps a participant to a single authorized campaign. */
export const campaignAssignments = mysqlTable(
  "campaignAssignments",
  {
    id: int("id").autoincrement().primaryKey(),
    campaignId: int("campaignId").notNull(),
    participantId: int("participantId").notNull(),
    publicCode: varchar("publicCode", { length: 64 }).notNull().unique(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    assignmentCampaignIdx: index("assignment_campaign_idx").on(table.campaignId),
    assignmentParticipantIdx: index("assignment_participant_idx").on(table.participantId),
  }),
);

export const simulationEventType = mysqlEnum("simulationEventType", ["opened", "clicked", "reported"]);

/** Event records contain no sensitive input, network metadata, or identity fields. */
export const simulationEvents = mysqlTable(
  "simulationEvents",
  {
    id: int("id").autoincrement().primaryKey(),
    campaignId: int("campaignId").notNull(),
    assignmentId: int("assignmentId").notNull(),
    type: simulationEventType.notNull(),
    occurredAt: timestamp("occurredAt").defaultNow().notNull(),
  },
  table => ({
    eventCampaignIdx: index("event_campaign_idx").on(table.campaignId),
    eventAssignmentIdx: index("event_assignment_idx").on(table.assignmentId),
  }),
);

export type ParticipantGroup = typeof participantGroups.$inferSelect;
export type Participant = typeof participants.$inferSelect;
export type Campaign = typeof campaigns.$inferSelect;
export type CampaignAssignment = typeof campaignAssignments.$inferSelect;
export type SimulationEvent = typeof simulationEvents.$inferSelect;
