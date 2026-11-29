import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client.js";
import { agentIdentities, notifications, threads, userPreferences, users } from "../db/schema.js";

export const themeSchema = z.enum(["sand", "dusk", "ocean", "forest"]);
export const toneSchema = z.enum(["warm", "concise", "thoughtful"]);
export const avatarSchema = z.enum(["sky", "sand", "lilac"]);

export const preferencesPatchSchema = z.object({
  theme: themeSchema.optional(),
}).strict();

export const identityPatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  tone: toneSchema.optional(),
  avatar: avatarSchema.optional(),
  showChatUpdates: z.boolean().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export async function getOrCreatePreferences(userId: string) {
  const db = getDb();
  const rows = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  if (rows[0]) return rows[0];
  await db.insert(userPreferences).values({ userId, theme: "sand" }).onConflictDoNothing();
  return (await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1))[0]!;
}

export async function getOrCreateIdentity(userId: string) {
  const db = getDb();
  const rows = await db.select().from(agentIdentities).where(eq(agentIdentities.userId, userId)).limit(1);
  if (rows[0]) return rows[0];
  await db.insert(agentIdentities).values({ userId }).onConflictDoNothing();
  return (await db.select().from(agentIdentities).where(eq(agentIdentities.userId, userId)).limit(1))[0]!;
}

export async function getShellSummary(userId: string) {
  const db = getDb();
  const [unreadRow] = await db.select({ count: sql<number>`count(*)::int` }).from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  const [threadRow] = await db.select({ count: sql<number>`count(*)::int` }).from(threads)
    .where(and(eq(threads.userId, userId), eq(threads.archived, false)));
  return {
    unreadNotifications: unreadRow?.count ?? 0,
    awaitingApprovals: 0,
    newIdeas: 0,
    activeTask: null as null | { id: string; title: string; status: string },
    threadCount: threadRow?.count ?? 0,
  };
}

export async function getMePayload(userId: string) {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return null;
  const [preferences, identity, summary] = await Promise.all([
    getOrCreatePreferences(userId),
    getOrCreateIdentity(userId),
    getShellSummary(userId),
  ]);
  return {
    user: { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatarUrl },
    preferences: { theme: preferences.theme },
    identity: {
      name: identity.name,
      tone: identity.tone,
      avatar: identity.avatar,
      showChatUpdates: identity.showChatUpdates,
    },
    summary,
  };
}
