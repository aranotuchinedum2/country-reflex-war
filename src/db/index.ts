import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * DATABASE_URL is OPTIONAL for local/dev: without it the game runs fully
 * (matchmaking, rounds, live leaderboard) with an in-memory leaderboard that
 * resets when the server restarts. In production set DATABASE_URL to a
 * Postgres connection string (e.g. Neon free tier) so country scores persist.
 * Server authority is identical either way; only score persistence changes.
 */
const databaseUrl = process.env.DATABASE_URL?.trim() || null;

export const hasDatabase = databaseUrl !== null;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool: Pool | null = databaseUrl
  ? (globalForDb.__arenaNextJsPostgresqlPool ??
    new Pool({
      connectionString: databaseUrl,
      // Neon/Render Postgres require TLS; local Postgres usually does not.
      ssl: /localhost|127\.0\.0\.1/.test(databaseUrl) ? undefined : { rejectUnauthorized: false },
    }))
  : null;

if (pool && process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = pool ? drizzle(pool) : null;
