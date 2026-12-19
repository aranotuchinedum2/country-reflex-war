import { db, hasDatabase } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  if (!hasDatabase || !db) {
    // Local/dev mode: in-memory leaderboard, still healthy.
    return Response.json({ ok: true, database: "memory", persistent: false });
  }
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, database: "postgres", persistent: true });
  } catch {
    return Response.json({ ok: false, database: "postgres", persistent: true }, { status: 500 });
  }
}
