import {
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uuid,
  varchar,
  primaryKey,
} from "drizzle-orm/pg-core";
import type { UIMessage } from "ai";
// Types only: drizzle-kit must not have to load the shared package.
import type { Profession } from "@helthtw/shared/accounts";
import type { IncidentStepType } from "@helthtw/shared/incidents";
import type { Answers } from "@helthtw/shared/questionnaires";

// The server creates the ID. Tables with account data reference it with onDelete: "cascade".
export const accountsTable = pgTable("accounts", {
  id: uuid().primaryKey().defaultRandom(),
  profession: varchar({ length: 50 }).$type<Profession>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One row per signed-in device. A passkey (#94) adds devices to the same account.
// Only the SHA-256 of the token: a database leak gives no working session.
export const sessionsTable = pgTable(
  "sessions",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    // Public handle for the device list, so the token hash never leaves the server.
    id: uuid().notNull().unique().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    userAgent: varchar("user_agent", { length: 300 }),
    // Updated at most once a day by requireAccount.
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.accountId), unique().on(table.id, table.accountId)],
);

// One subscription per signed-in device. Deleting its session or account removes it.
export const pushSubscriptionsTable = pgTable(
  "push_subscriptions",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").notNull().unique(),
    endpoint: text().notNull().unique(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index().on(table.accountId),
    // The device must belong to the same account as the subscription.
    foreignKey({
      name: "push_subscriptions_session_account_fkey",
      columns: [table.sessionId, table.accountId],
      foreignColumns: [sessionsTable.id, sessionsTable.accountId],
    }).onDelete("cascade"),
  ],
);

// A passkey signs in to its account from any device (#94). Several per account are allowed.
export const passkeysTable = pgTable(
  "passkeys",
  {
    // Credential ID and public key as base64url, as the WebAuthn library hands them over.
    id: varchar({ length: 1024 }).primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    publicKey: text("public_key").notNull(),
    counter: integer().notNull(),
    transports: jsonb().$type<string[]>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.accountId)],
);

// One row per issued challenge, deleted when used: a captured response cannot be replayed.
// `accountId` is set for registration, null for sign-in.
export const webauthnChallengesTable = pgTable("webauthn_challenges", {
  challenge: varchar({ length: 64 }).primaryKey(),
  accountId: uuid("account_id").references(() => accountsTable.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// No status column: it counts as answered once a response points to it, and as due once
// `dueAt` has passed. The questionnaire itself is defined in the shared package, by its id.
export const scheduledQuestionnairesTable = pgTable(
  "scheduled_questionnaires",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    questionnaireId: varchar("questionnaire_id", { length: 100 }).notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index().on(table.accountId, table.dueAt),
    unique().on(table.id, table.accountId, table.questionnaireId),
  ],
);

// The composite foreign key checks that account and questionnaire of a response match
// its scheduled questionnaire.
export const questionnaireResponsesTable = pgTable(
  "questionnaire_responses",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    questionnaireId: varchar("questionnaire_id", { length: 100 }).notNull(),
    scheduledId: integer("scheduled_id").unique(),
    answers: jsonb().$type<Answers>().notNull(),
    score: integer(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index().on(table.accountId, table.createdAt),
    foreignKey({
      columns: [table.scheduledId, table.accountId, table.questionnaireId],
      foreignColumns: [
        scheduledQuestionnairesTable.id,
        scheduledQuestionnairesTable.accountId,
        scheduledQuestionnairesTable.questionnaireId,
      ],
    }),
  ],
);

// One unfinished questionnaire per account: the answers so far. Replaced on every save and
// deleted once the questionnaire is sent. Health data: never log `answers`.
export const questionnaireDraftsTable = pgTable(
  "questionnaire_drafts",
  {
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    questionnaireId: varchar("questionnaire_id", { length: 100 }).notNull(),
    answers: jsonb().$type<Answers>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.questionnaireId] })],
);

// No status or progress column: closed once `closedAt` is set, progress comes from the steps.
// `date`, `time` and `note` are health data: never log them.
export const incidentsTable = pgTable(
  "incidents",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    // When the incident happened, in local time. A string, so no time zone shifts the day.
    date: date({ mode: "string" }).notNull(),
    time: time(),
    note: text(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index().on(table.accountId, table.date)],
);

// Aftercare steps the person checks off, e.g. "tips", created open with the incident.
// Questionnaires are no rows here: they are steps through `scheduled_questionnaires` (#67)
// and done once answered, so "done" is never stored twice.
export const incidentStepsTable = pgTable(
  "incident_steps",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    incidentId: integer("incident_id")
      .notNull()
      .references(() => incidentsTable.id, { onDelete: "cascade" }),
    // Checked with Zod instead of a Postgres enum, so a new type needs no migration.
    type: varchar({ length: 50 }).$type<IncidentStepType>().notNull(),
    // Open while null. The backend sets the time, the person only checks the step off.
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique().on(table.incidentId, table.type)],
);

// One row per UIMessage of the account's single chat. Rows are inserted, never updated.
export const chatMessagesTable = pgTable(
  "chat_messages",
  {
    id: varchar({ length: 64 }).notNull(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    role: varchar({ length: 16 }).$type<"user" | "assistant">().notNull(),
    parts: jsonb().$type<UIMessage["parts"]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.id] }),
    index().on(table.accountId, table.createdAt),
  ],
);

// Records safety rule activations without storing chat content.
export const safetyEventsTable = pgTable(
  "safety_events",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accountsTable.id, { onDelete: "cascade" }),
    ruleName: varchar("rule_name", { length: 100 }).notNull(),
    result: varchar("result", { length: 100 }).notNull(),
    category: varchar("category", { length: 100 }),
    layer: varchar("layer", { length: 100 }).notNull().default("llm"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.accountId, table.createdAt)],
);
