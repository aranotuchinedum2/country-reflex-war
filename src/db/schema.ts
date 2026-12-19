import { integer, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

/**
 * One row per country that has scored at least one point.
 * Only real, human-vs-human rounds ever write here (bot matches never do).
 */
export const countryScores = pgTable("country_scores", {
  countryCode: varchar("country_code", { length: 2 }).primaryKey(),
  points: integer("points").notNull().default(0),
  matchesWon: integer("matches_won").notNull().default(0),
  matchesPlayed: integer("matches_played").notNull().default(0),
  roundsWon: integer("rounds_won").notNull().default(0),
  fastestMs: integer("fastest_ms"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Anonymous match history (no player identifiers are stored). */
export const matchHistory = pgTable("match_history", {
  id: text("id").primaryKey(),
  countryA: varchar("country_a", { length: 2 }).notNull(),
  countryB: varchar("country_b", { length: 2 }).notNull(),
  scoreA: integer("score_a").notNull(),
  scoreB: integer("score_b").notNull(),
  winnerCountry: varchar("winner_country", { length: 2 }).notNull(),
  endReason: text("end_reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
