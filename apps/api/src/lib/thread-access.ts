import { and, eq } from "drizzle-orm";
import { getDb } from "../db/client.js";
import { threads } from "../db/schema.js";

export async function resolveOwnedThread(userId: string, threadId: string) {
  const db = getDb();
  const [byId] = await db.select().from(threads).where(and(eq(threads.id, threadId), eq(threads.userId, userId))).limit(1);
  if (byId) return byId;
  if (threadId === "main") {
    const [main] = await db.select().from(threads).where(and(eq(threads.userId, userId), eq(threads.isMain, true))).limit(1);
    return main ?? null;
  }
  return null;
}
