// Shared between server (authoritative) and client (optimistic feedback only).

export const WIN_ROUNDS = 3; // first to three, best of five
export const MAX_ROUNDS = 5;
export const MATCH_BONUS = 3;
export const MIN_DELAY_MS = 1200;
export const MAX_DELAY_MS = 4500;
export const BOT_OFFER_MS = 12000;
export const VS_MS = 3500;

/** Target radius, in units of min(playWidth, playHeight). */
export const TARGET_R = 0.15;
/** Safe play-area margin on every side (normalised 0..1). Covers worst-case aspect ratios. */
export const SAFE_MARGIN = 0.18;

export interface Point {
  x: number;
  y: number;
}

function toUnits(p: Point, aspect: number): Point {
  const a = Math.min(4, Math.max(0.25, aspect || 1));
  return a >= 1 ? { x: p.x * a, y: p.y } : { x: p.x, y: p.y / a };
}

/** Exact bullseye hit test. `aspect` = playWidth / playHeight of the tapping client. */
export function isHit(target: Point, tap: Point, aspect: number, slack = 1): boolean {
  const t = toUnits(target, aspect);
  const p = toUnits(tap, aspect);
  return Math.hypot(t.x - p.x, t.y - p.y) <= TARGET_R * slack;
}

export interface LeaderRow {
  code: string;
  points: number;
  matchesWon: number;
  matchesPlayed: number;
  roundsWon: number;
  fastestMs: number | null;
}

export type RankedRow = LeaderRow & { rank: number };

export interface Pulse {
  /** false in local/dev without DATABASE_URL: leaderboard is in-memory only. */
  persistent: boolean;
  online: number;
  searching: number;
  total: number;
  rows: RankedRow[];
  me: RankedRow | null;
}

export type RoundEndReason = "hit" | "too_soon";

export interface MatchInfo {
  id: string;
  oppCountry: string | null;
  oppBot: boolean;
  practice: boolean;
  resume: boolean;
  vsMs: number;
}

export interface RoundEndInfo {
  round: number;
  winner: "you" | "opp";
  reason: RoundEndReason;
  reactionMs: number | null;
  scores: [number, number];
  target: Point;
}

export interface MatchEndInfo {
  winner: "you" | "opp";
  reason: "score" | "opponent_left";
  scores: [number, number];
  pointsEarned: number;
  bonus: number;
  practice: boolean;
  myCountry: string | null;
  oppCountry: string | null;
  oppBot: boolean;
  rank: number | null;
}
