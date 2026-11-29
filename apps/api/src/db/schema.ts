import { relations, sql } from "drizzle-orm";
import { boolean, jsonb, pgTable, text, timestamp, uniqueIndex, varchar, index } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: varchar("id", { length: 64 }).primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userPreferences = pgTable("user_preferences", {
  userId: varchar("user_id", { length: 64 }).primaryKey().references(() => users.id, { onDelete: "cascade" }),
  theme: varchar("theme", { length: 32 }).notNull().default("sand"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const agentIdentities = pgTable("agent_identities", {
  userId: varchar("user_id", { length: 64 }).primaryKey().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull().default("Helm"),
  tone: varchar("tone", { length: 32 }).notNull().default("warm"),
  avatar: varchar("avatar", { length: 32 }).notNull().default("sky"),
  showChatUpdates: boolean("show_chat_updates").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const threads = pgTable("threads", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  archived: boolean("archived").notNull().default(false),
  isMain: boolean("is_main").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userMainIdx: uniqueIndex("threads_user_main_idx").on(table.userId).where(sql`${table.isMain} = true`),
}));

export const notifications = pgTable("notifications", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 300 }).notNull(),
  body: text("body").notNull().default(""),
  read: boolean("read").notNull().default(false),
  taskId: varchar("task_id", { length: 64 }),
  actionId: varchar("action_id", { length: 64 }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const threadMessages = pgTable("thread_messages", {
  id: varchar("id", { length: 64 }).primaryKey(),
  threadId: varchar("thread_id", { length: 64 }).notNull().references(() => threads.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 32 }).notNull(),
  text: text("text").notNull().default(""),
  cards: jsonb("cards").$type<unknown[]>().notNull().default([]),
  toolTrace: jsonb("tool_trace").$type<unknown[]>().notNull().default([]),
  runId: varchar("run_id", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  threadCreatedIdx: index("thread_messages_thread_created_idx").on(table.threadId, table.createdAt),
  userThreadIdx: index("thread_messages_user_thread_idx").on(table.userId, table.threadId),
}));

export const chatRuns = pgTable("chat_runs", {
  id: varchar("id", { length: 64 }).primaryKey(),
  threadId: varchar("thread_id", { length: 64 }).notNull().references(() => threads.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 32 }).notNull().default("queued"),
  model: varchar("model", { length: 200 }),
  provider: varchar("provider", { length: 64 }),
  promptMessageId: varchar("prompt_message_id", { length: 64 }),
  assistantMessageId: varchar("assistant_message_id", { length: 64 }),
  error: jsonb("error").$type<Record<string, unknown> | null>(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userStatusIdx: index("chat_runs_user_status_idx").on(table.userId, table.status),
  threadCreatedIdx: index("chat_runs_thread_created_idx").on(table.threadId, table.createdAt),
}));

export const messageAttachments = pgTable("message_attachments", {
  id: varchar("id", { length: 64 }).primaryKey(),
  threadId: varchar("thread_id", { length: 64 }).notNull().references(() => threads.id, { onDelete: "cascade" }),
  messageId: varchar("message_id", { length: 64 }).references(() => threadMessages.id, { onDelete: "set null" }),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  fileId: varchar("file_id", { length: 64 }),
  artifactId: varchar("artifact_id", { length: 64 }),
  name: varchar("name", { length: 500 }).notNull(),
  mimeType: varchar("mime_type", { length: 200 }).notNull().default("application/octet-stream"),
  size: varchar("size", { length: 32 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  threadIdx: index("message_attachments_thread_idx").on(table.threadId, table.createdAt),
  messageIdx: index("message_attachments_message_idx").on(table.messageId),
}));

export const computerSessions = pgTable("computer_sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  threadId: varchar("thread_id", { length: 64 }).references(() => threads.id, { onDelete: "set null" }),
  status: varchar("status", { length: 32 }).notNull().default("idle"),
  title: varchar("title", { length: 300 }).notNull().default("Computer session"),
  url: text("url").notNull().default(""),
  controlState: varchar("control_state", { length: 32 }).notNull().default("agent"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userUpdatedIdx: index("computer_sessions_user_updated_idx").on(table.userId, table.updatedAt),
}));

export const choiceSelections = pgTable("choice_selections", {
  id: varchar("id", { length: 64 }).primaryKey(),
  threadId: varchar("thread_id", { length: 64 }).notNull().references(() => threads.id, { onDelete: "cascade" }),
  messageId: varchar("message_id", { length: 64 }).notNull().references(() => threadMessages.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  panelId: varchar("panel_id", { length: 64 }).notNull(),
  optionId: varchar("option_id", { length: 64 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueSelection: uniqueIndex("choice_selections_message_panel_user_idx").on(table.messageId, table.panelId, table.userId),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences, { fields: [users.id], references: [userPreferences.userId] }),
  identity: one(agentIdentities, { fields: [users.id], references: [agentIdentities.userId] }),
  sessions: many(sessions),
  threads: many(threads),
  notifications: many(notifications),
  messages: many(threadMessages),
  chatRuns: many(chatRuns),
  attachments: many(messageAttachments),
  computerSessions: many(computerSessions),
  choiceSelections: many(choiceSelections),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const threadsRelations = relations(threads, ({ one, many }) => ({
  user: one(users, { fields: [threads.userId], references: [users.id] }),
  messages: many(threadMessages),
  runs: many(chatRuns),
  attachments: many(messageAttachments),
  computerSessions: many(computerSessions),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}));

export const threadMessagesRelations = relations(threadMessages, ({ one, many }) => ({
  thread: one(threads, { fields: [threadMessages.threadId], references: [threads.id] }),
  user: one(users, { fields: [threadMessages.userId], references: [users.id] }),
  attachments: many(messageAttachments),
  choiceSelections: many(choiceSelections),
}));

export const chatRunsRelations = relations(chatRuns, ({ one }) => ({
  thread: one(threads, { fields: [chatRuns.threadId], references: [threads.id] }),
  user: one(users, { fields: [chatRuns.userId], references: [users.id] }),
}));

export const messageAttachmentsRelations = relations(messageAttachments, ({ one }) => ({
  thread: one(threads, { fields: [messageAttachments.threadId], references: [threads.id] }),
  message: one(threadMessages, { fields: [messageAttachments.messageId], references: [threadMessages.id] }),
  user: one(users, { fields: [messageAttachments.userId], references: [users.id] }),
}));

export const computerSessionsRelations = relations(computerSessions, ({ one }) => ({
  user: one(users, { fields: [computerSessions.userId], references: [users.id] }),
  thread: one(threads, { fields: [computerSessions.threadId], references: [threads.id] }),
}));

export const choiceSelectionsRelations = relations(choiceSelections, ({ one }) => ({
  thread: one(threads, { fields: [choiceSelections.threadId], references: [threads.id] }),
  message: one(threadMessages, { fields: [choiceSelections.messageId], references: [threadMessages.id] }),
  user: one(users, { fields: [choiceSelections.userId], references: [users.id] }),
}));
