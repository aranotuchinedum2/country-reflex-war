import { randomInt, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, hasDatabase } from "@/db";
import {
  BOT_OFFER_MS,
  MATCH_BONUS,
  MAX_DELAY_MS,
  MIN_DELAY_MS,
  SAFE_MARGIN,
  VS_MS,
  WIN_ROUNDS,
  isHit,
  type LeaderRow,
  type MatchEndInfo,
  type MatchInfo,
  type Point,
  type Pulse,
  type RankedRow,
  type RoundEndInfo,
} from "@/lib/protocol";
import { resolveCountrySync } from "@/server/geo";

/**
 * Country Reflex War realtime hub.
 *
 * Everything that matters is decided here, on the server:
 *  - matchmaking (never the same stranger twice, different countries preferred)
 *  - the random delay, the target position and the appearance timestamp of every round
 *  - tap validation (too soon / miss / hit), latency-compensated winner and reaction time
 *  - disconnect handling and score persistence
 *
 * Clients only receive the target position at the moment it appears, so reading the
 * network traffic reveals nothing early.
 */

type Slot = 0 | 1;
type Send = (event: string, data: unknown) => void;

interface Conn {
  id: string;
  send: Send;
}

interface Player {
  pid: string;
  ip: string;
  country: string | null;
  conns: Set<Conn>;
  status: "idle" | "queue" | "match";
  queuedAt: number;
  matchId: string | null;
  slot: Slot;
  faced: Set<string>;
  rtts: number[];
  pings: Map<string, number>;
  dropTimer: ReturnType<typeof setTimeout> | null;
  lastSeen: number;
}

interface Side {
  pid: string | null;
  country: string | null;
  bot: boolean;
}

interface Match {
  id: string;
  sides: [Side, Side];
  practice: boolean;
  scores: [number, number];
  round: number;
  phase: "vs" | "wait" | "live" | "between" | "over";
  startAt: number;
  appearAt: number;
  target: Point;
  pending: { slot: Slot; react: number } | null;
  done: [boolean, boolean];
  seqs: [number, number];
  lastTap: [number, number];
  timers: Set<ReturnType<typeof setTimeout>>;
}

const DROP_GRACE_MS = 5000;
const SAME_COUNTRY_AFTER_MS = 5000;
const MIN_HUMAN_REACTION_MS = 60;
const MAX_RTT_COMP_MS = 300;
const DEFAULT_RTT_MS = 100;
const ROUND_PAUSE_MS = 2700;
const BOARD_ROWS = 30;
const BLOCK_SAME_IP = process.env.BLOCK_SAME_IP === "true";

type BoardRow = LeaderRow;

function rnd01(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

function other(s: Slot): Slot {
  return s === 0 ? 1 : 0;
}

class Hub {
  players = new Map<string, Player>();
  matches = new Map<string, Match>();
  board = new Map<string, BoardRow>();
  rankedCache: RankedRow[] | null = null;
  pulseTimer: ReturnType<typeof setTimeout> | null = null;
  writeChain: Promise<void> = Promise.resolve();
  pendingWrites = 0;
  tickN = 0;
  pingSeq = 0;
  ready: Promise<void>;

  constructor() {
    this.ready = this.init().catch((e) => {
      console.error("[hub] init failed", e);
    });
    const iv = setInterval(() => this.tick(), 500);
    iv.unref?.();
  }

  // ---------------------------------------------------------------- persistence

  private async init() {
    if (!hasDatabase || !db) {
      console.warn("[hub] DATABASE_URL not set: using in-memory leaderboard (resets on restart). Set DATABASE_URL in production.");
      return;
    }
    await db.execute(sql`
      create table if not exists country_scores (
        country_code varchar(2) primary key,
        points integer not null default 0,
        matches_won integer not null default 0,
        matches_played integer not null default 0,
        rounds_won integer not null default 0,
        fastest_ms integer,
        updated_at timestamptz not null default now()
      )`);
    await db.execute(sql`
      create table if not exists match_history (
        id text primary key,
        country_a varchar(2) not null,
        country_b varchar(2) not null,
        score_a integer not null,
        score_b integer not null,
        winner_country varchar(2) not null,
        end_reason text not null,
        created_at timestamptz not null default now()
      )`);
    await this.loadBoard();
  }

  private async loadBoard() {
    if (!db) return;
    const res = await db.execute(
      sql`select country_code, points, matches_won, matches_played, rounds_won, fastest_ms from country_scores where points > 0 or matches_played > 0`,
    );
    const next = new Map<string, BoardRow>();
    for (const r of res.rows as Record<string, unknown>[]) {
      const code = String(r.country_code);
      next.set(code, {
        code,
        points: Number(r.points),
        matchesWon: Number(r.matches_won),
        matchesPlayed: Number(r.matches_played),
        roundsWon: Number(r.rounds_won ?? 0),
        fastestMs: r.fastest_ms == null ? null : Number(r.fastest_ms),
      });
    }
    this.board = next;
    this.rankedCache = null;
    this.schedulePulse();
  }

  private award(
    country: string | null,
    d: { points?: number; roundsWon?: number; matchesWon?: number; matchesPlayed?: number; fastest?: number | null },
  ) {
    if (!country) return;
    const row =
      this.board.get(country) ?? { code: country, points: 0, matchesWon: 0, matchesPlayed: 0, roundsWon: 0, fastestMs: null };
    row.points += d.points ?? 0;
    row.matchesWon += d.matchesWon ?? 0;
    row.matchesPlayed += d.matchesPlayed ?? 0;
    row.roundsWon += d.roundsWon ?? 0;
    if (d.fastest != null) row.fastestMs = row.fastestMs == null ? d.fastest : Math.min(row.fastestMs, d.fastest);
    this.board.set(country, row);
    this.rankedCache = null;
    this.schedulePulse();

    if (!db) return; // in-memory dev board: nothing to persist
    this.pendingWrites++;
    this.writeChain = this.writeChain
      .then(async () => {
        await db!.execute(sql`
          insert into country_scores (country_code, points, matches_won, matches_played, rounds_won, fastest_ms, updated_at)
          values (${country}, ${d.points ?? 0}, ${d.matchesWon ?? 0}, ${d.matchesPlayed ?? 0}, ${d.roundsWon ?? 0}, ${d.fastest ?? null}, now())
          on conflict (country_code) do update set
            points = country_scores.points + excluded.points,
            matches_won = country_scores.matches_won + excluded.matches_won,
            matches_played = country_scores.matches_played + excluded.matches_played,
            rounds_won = country_scores.rounds_won + excluded.rounds_won,
            fastest_ms = least(country_scores.fastest_ms, excluded.fastest_ms),
            updated_at = now()`);
      })
      .catch((e) => console.error("[hub] score write failed", e))
      .finally(() => {
        this.pendingWrites--;
      });
  }

  private recordMatch(m: Match, winner: Slot, reason: string) {
    const a = m.sides[0].country;
    const b = m.sides[1].country;
    const w = m.sides[winner].country;
    if (!a || !b || !w || !db) return;
    this.writeChain = this.writeChain
      .then(async () => {
        await db!.execute(sql`
          insert into match_history (id, country_a, country_b, score_a, score_b, winner_country, end_reason)
          values (${m.id}, ${a}, ${b}, ${m.scores[0]}, ${m.scores[1]}, ${w}, ${reason})
          on conflict (id) do nothing`);
      })
      .catch((e) => console.error("[hub] match write failed", e));
  }

  // ---------------------------------------------------------------- leaderboard

  ranked(): RankedRow[] {
    if (!this.rankedCache) {
      this.rankedCache = [...this.board.values()]
        .filter((r) => r.points > 0)
        .sort((a, b) => b.points - a.points || b.matchesWon - a.matchesWon || a.code.localeCompare(b.code))
        .map((r, i) => ({ ...r, rank: i + 1 }));
    }
    return this.rankedCache;
  }

  rankOf(country: string | null): number | null {
    if (!country) return null;
    return this.ranked().find((r) => r.code === country)?.rank ?? null;
  }

  counts() {
    let online = 0;
    let searching = 0;
    for (const p of this.players.values()) {
      if (p.conns.size > 0) {
        online++;
        if (p.status === "queue") searching++;
      }
    }
    return { online, searching };
  }

  pulseFor(p: Player | null, rows: RankedRow[], base: { online: number; searching: number }): Pulse {
    const all = this.ranked();
    return {
      persistent: hasDatabase,
      ...base,
      total: all.length,
      rows,
      me: p?.country ? (all.find((r) => r.code === p.country) ?? null) : null,
    };
  }

  schedulePulse() {
    if (this.pulseTimer) return;
    this.pulseTimer = setTimeout(() => {
      this.pulseTimer = null;
      this.broadcastPulse();
    }, 200);
  }

  broadcastPulse() {
    const base = this.counts();
    const rows = this.ranked().slice(0, BOARD_ROWS);
    for (const p of this.players.values()) {
      if (p.conns.size === 0) continue;
      this.sendPlayer(p, "pulse", this.pulseFor(p, rows, base));
    }
  }

  // ---------------------------------------------------------------- connections

  private sendPlayer(p: Player, event: string, data: unknown) {
    for (const c of p.conns) {
      try {
        c.send(event, data);
      } catch {
        p.conns.delete(c);
      }
    }
  }

  private emit(m: Match, slot: Slot, event: string, data: unknown) {
    const pid = m.sides[slot].pid;
    const p = pid ? this.players.get(pid) : undefined;
    if (p) this.sendPlayer(p, event, data);
  }

  async connect(pid: string, ip: string, country: string | null, send: Send): Promise<() => void> {
    await this.ready;
    let p = this.players.get(pid);
    if (!p) {
      p = {
        pid,
        ip,
        country: null,
        conns: new Set(),
        status: "idle",
        queuedAt: 0,
        matchId: null,
        slot: 0,
        faced: new Set(),
        rtts: [],
        pings: new Map(),
        dropTimer: null,
        lastSeen: Date.now(),
      };
      this.players.set(pid, p);
    }
    if (p.dropTimer) {
      clearTimeout(p.dropTimer);
      p.dropTimer = null;
    }
    p.ip = ip || p.ip;
    if (country) p.country = country;
    p.lastSeen = Date.now();
    const conn: Conn = { id: randomUUID(), send };
    p.conns.add(conn);

    // A fresh connection (re)hydrates the client: hello, resume if needed, then the live board.
    send("hello", { status: p.status, serverTime: Date.now() });
    if (p.status === "match" && p.matchId) this.resume(p, this.matches.get(p.matchId));
    else if (p.status === "match") p.status = "idle";
    this.sendPing(p);
    send("pulse", this.pulseFor(p, this.ranked().slice(0, BOARD_ROWS), this.counts()));
    this.schedulePulse();

    return () => {
      p.conns.delete(conn);
      if (p.conns.size === 0) {
        p.dropTimer = setTimeout(() => this.drop(p), p.status === "match" ? DROP_GRACE_MS : 2500);
        this.schedulePulse();
      }
    };
  }

  private resume(p: Player, m: Match | undefined) {
    if (!m || m.phase === "over") {
      p.status = "idle";
      p.matchId = null;
      return;
    }
    const slot = p.slot;
    const opp = m.sides[other(slot)];
    const info: MatchInfo = {
      id: m.id,
      oppCountry: opp.country,
      oppBot: opp.bot,
      practice: m.practice,
      resume: true,
      vsMs: Math.max(0, m.startAt - Date.now()),
    };
    this.sendPlayer(p, "match", info);
    if (m.round > 0) {
      this.sendPlayer(p, "round", { round: m.round, scores: this.persp(m, slot) });
      if (m.phase === "live") this.sendPlayer(p, "target", { round: m.round, x: m.target.x, y: m.target.y });
    }
  }

  private drop(p: Player) {
    p.dropTimer = null;
    if (p.conns.size > 0) return;
    if (p.status === "queue") {
      p.status = "idle";
      this.schedulePulse();
    } else if (p.status === "match" && p.matchId) {
      const m = this.matches.get(p.matchId);
      if (m) this.onLeave(m, p.slot);
      p.status = "idle";
      p.matchId = null;
    }
  }

  private onLeave(m: Match, slot: Slot) {
    if (m.phase === "over") return;
    const opp = other(slot);
    if (m.practice) {
      this.destroy(m);
      return;
    }
    if (m.round === 0) {
      // Left during the VS countdown: void the match, nobody earns anything.
      this.clearTimers(m);
      m.phase = "over";
      const oppPlayer = m.sides[opp].pid ? this.players.get(m.sides[opp].pid as string) : undefined;
      if (oppPlayer) {
        oppPlayer.status = "idle";
        oppPlayer.matchId = null;
        this.sendPlayer(oppPlayer, "match_void", {});
      }
      this.matches.delete(m.id);
      return;
    }
    this.finishMatch(m, opp, "opponent_left");
  }

  // ---------------------------------------------------------------- latency

  private sendPing(p: Player) {
    if (p.conns.size === 0) return;
    const id = String(++this.pingSeq);
    p.pings.set(id, Date.now());
    if (p.pings.size > 12) p.pings.delete(p.pings.keys().next().value as string);
    this.sendPlayer(p, "ping", { id });
  }

  private rttOf(m: Match, slot: Slot): number {
    const pid = m.sides[slot].pid;
    if (m.sides[slot].bot || !pid) return 0;
    const p = this.players.get(pid);
    if (!p || p.rtts.length === 0) return DEFAULT_RTT_MS;
    return Math.min(MAX_RTT_COMP_MS, Math.max(0, Math.min(...p.rtts)));
  }

  // ---------------------------------------------------------------- actions

  handleAction(pid: string, body: Record<string, unknown>, headers: Headers): { ok: boolean; error?: string } {
    const p = this.players.get(pid);
    if (!p || p.conns.size === 0) return { ok: false, error: "no_stream" };
    p.lastSeen = Date.now();

    switch (body.type) {
      case "join": {
        if (p.status === "match") return { ok: true };
        const country = resolveCountrySync(headers, body.country);
        if (!country) return { ok: false, error: "no_country" };
        p.country = country;
        if (p.status !== "queue") {
          p.status = "queue";
          p.queuedAt = Date.now();
        }
        this.sendPing(p);
        this.matchmake();
        this.schedulePulse();
        return { ok: true };
      }
      case "cancel": {
        if (p.status === "queue") {
          p.status = "idle";
          this.schedulePulse();
        }
        return { ok: true };
      }
      case "bot": {
        if (p.status !== "queue" || !p.country) return { ok: false, error: "not_searching" };
        if (Date.now() - p.queuedAt < BOT_OFFER_MS - 1500) return { ok: false, error: "too_early" };
        this.createMatch(p, null);
        return { ok: true };
      }
      case "pong": {
        const id = String(body.id ?? "");
        const sent = p.pings.get(id);
        if (sent !== undefined) {
          p.pings.delete(id);
          p.rtts.push(Date.now() - sent);
          if (p.rtts.length > 6) p.rtts.shift();
        }
        return { ok: true };
      }
      case "tap": {
        this.handleTap(p, body);
        return { ok: true };
      }
      default:
        return { ok: false, error: "bad_action" };
    }
  }

  // ---------------------------------------------------------------- matchmaking

  private canPair(a: Player, b: Player): boolean {
    if (a === b || a.pid === b.pid) return false;
    if (a.status !== "queue" || b.status !== "queue") return false;
    if (a.conns.size === 0 || b.conns.size === 0) return false;
    if (a.faced.has(b.pid) || b.faced.has(a.pid)) return false; // never the same stranger twice
    if (BLOCK_SAME_IP && a.ip && a.ip === b.ip) return false;
    return true;
  }

  matchmake() {
    const now = Date.now();
    const queue = [...this.players.values()]
      .filter((p) => p.status === "queue" && p.conns.size > 0 && p.country)
      .sort((a, b) => a.queuedAt - b.queuedAt);
    const used = new Set<string>();
    for (const a of queue) {
      if (used.has(a.pid)) continue;
      let cand = queue.find((b) => !used.has(b.pid) && this.canPair(a, b) && b.country !== a.country);
      if (!cand && now - a.queuedAt >= SAME_COUNTRY_AFTER_MS) {
        cand = queue.find((b) => !used.has(b.pid) && this.canPair(a, b));
      }
      if (cand) {
        used.add(a.pid);
        used.add(cand.pid);
        this.createMatch(a, cand);
      }
    }
  }

  private createMatch(a: Player, b: Player | null) {
    const practice = b === null;
    const m: Match = {
      id: randomUUID(),
      sides: [
        { pid: a.pid, country: a.country, bot: false },
        b ? { pid: b.pid, country: b.country, bot: false } : { pid: null, country: null, bot: true },
      ],
      practice,
      scores: [0, 0],
      round: 0,
      phase: "vs",
      startAt: Date.now() + VS_MS,
      appearAt: 0,
      target: { x: 0.5, y: 0.5 },
      pending: null,
      done: [false, false],
      seqs: [0, 0],
      lastTap: [0, 0],
      timers: new Set(),
    };
    this.matches.set(m.id, m);
    ([a, b] as (Player | null)[]).forEach((p, i) => {
      if (!p) return;
      p.status = "match";
      p.matchId = m.id;
      p.slot = i as Slot;
      const opp = (i === 0 ? b : a) as Player | null;
      if (opp) p.faced.add(opp.pid);
      if (p.faced.size > 200) p.faced.delete(p.faced.values().next().value as string);
      const oppSide = m.sides[other(i as Slot)];
      const info: MatchInfo = {
        id: m.id,
        oppCountry: oppSide.country,
        oppBot: oppSide.bot,
        practice,
        resume: false,
        vsMs: VS_MS,
      };
      this.sendPlayer(p, "match", info);
      this.sendPing(p);
    });
    this.later(m, VS_MS, () => this.startRound(m));
    this.schedulePulse();
  }

  // ---------------------------------------------------------------- match engine

  private later(m: Match, ms: number, fn: () => void) {
    const t = setTimeout(() => {
      m.timers.delete(t);
      try {
        fn();
      } catch (e) {
        console.error("[hub] timer error", e);
      }
    }, ms);
    m.timers.add(t);
  }

  private clearTimers(m: Match) {
    for (const t of m.timers) clearTimeout(t);
    m.timers.clear();
  }

  private destroy(m: Match) {
    this.clearTimers(m);
    m.phase = "over";
    for (const s of m.sides) {
      const p = s.pid ? this.players.get(s.pid) : undefined;
      if (p && p.matchId === m.id) {
        p.status = "idle";
        p.matchId = null;
      }
    }
    this.matches.delete(m.id);
  }

  private persp(m: Match, slot: Slot): [number, number] {
    return [m.scores[slot], m.scores[other(slot)]];
  }

  private startRound(m: Match) {
    if (m.phase === "over") return;
    m.round++;
    m.phase = "wait";
    m.pending = null;
    m.done = [false, false];
    m.seqs = [0, 0];
    m.lastTap = [0, 0];
    const delay = randomInt(MIN_DELAY_MS, MAX_DELAY_MS + 1);
    m.appearAt = Date.now() + delay;
    const span = 1 - SAFE_MARGIN * 2;
    m.target = { x: SAFE_MARGIN + rnd01() * span, y: SAFE_MARGIN + rnd01() * span };
    const round = m.round;
    for (const slot of [0, 1] as Slot[]) this.emit(m, slot, "round", { round, scores: this.persp(m, slot) });

    this.later(m, delay, () => this.goLive(m, round));

    const botSlot = m.sides[0].bot ? 0 : m.sides[1].bot ? 1 : null;
    if (botSlot !== null && Math.random() < 0.06) {
      // The practice bot occasionally jumps the gun, just like a human.
      this.later(m, Math.floor(delay * (0.35 + Math.random() * 0.5)), () => {
        if (m.round === round && (m.phase === "wait" || m.phase === "live")) this.tooSoon(m, botSlot);
      });
    }
  }

  private goLive(m: Match, round: number) {
    if (m.phase !== "wait" || m.round !== round) return;
    m.phase = "live";
    m.appearAt = Date.now(); // the true moment the target left the server
    for (const slot of [0, 1] as Slot[]) {
      this.emit(m, slot, "target", { round, x: m.target.x, y: m.target.y });
    }
    const botSlot = m.sides[0].bot ? 0 : m.sides[1].bot ? 1 : null;
    if (botSlot !== null) {
      const react = 290 + Math.floor(Math.random() * 280);
      this.later(m, react, () => {
        if (m.round === round && m.phase === "live" && !m.done[botSlot]) this.onHit(m, botSlot, react);
      });
    }
  }

  private handleTap(p: Player, body: Record<string, unknown>) {
    if (p.status !== "match" || !p.matchId) return;
    const m = this.matches.get(p.matchId);
    if (!m) return;
    const slot = p.slot;
    if (m.phase !== "wait" && m.phase !== "live") return;
    const round = Number(body.round);
    const seq = Number(body.seq);
    if (round !== m.round || !Number.isFinite(seq)) return;
    if (m.done[slot]) return; // duplicate submission for this round
    if (seq <= m.seqs[slot]) return; // replayed / duplicate request
    m.seqs[slot] = seq;

    const now = Date.now();
    if (now - m.lastTap[slot] < 30) return; // flood guard
    m.lastTap[slot] = now;

    const x = Number(body.x);
    const y = Number(body.y);
    const aspect = Number(body.aspect);
    const react = now - m.appearAt - this.rttOf(m, slot);

    if (m.phase === "wait" || react < MIN_HUMAN_REACTION_MS) {
      this.tooSoon(m, slot);
      return;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(aspect)) return;
    const tap = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
    if (!isHit(m.target, tap, aspect, 1.06)) {
      this.emit(m, slot, "miss", { round, seq });
      return;
    }
    this.onHit(m, slot, Math.round(react));
  }

  private tooSoon(m: Match, slot: Slot) {
    if (m.phase !== "wait" && m.phase !== "live") return;
    m.done[slot] = true;
    if (m.pending && m.pending.slot !== slot) return; // the opponent already landed a valid hit
    this.endRound(m, other(slot), "too_soon", null);
  }

  private onHit(m: Match, slot: Slot, react: number) {
    if (m.phase !== "live" || m.done[slot]) return;
    m.done[slot] = true;
    if (!m.pending) {
      m.pending = { slot, react };
      // Wait just long enough for a faster-but-laggier opponent tap to arrive, then decide.
      const wait = Math.min(MAX_RTT_COMP_MS, Math.max(0, this.rttOf(m, other(slot)) - this.rttOf(m, slot)));
      const round = m.round;
      this.later(m, wait, () => {
        if (m.round !== round || !m.pending) return;
        this.endRound(m, m.pending.slot, "hit", m.pending.react);
      });
    } else if (m.pending.slot !== slot && react < m.pending.react) {
      m.pending = { slot, react };
    }
  }

  private endRound(m: Match, winner: Slot, reason: "hit" | "too_soon", react: number | null) {
    if (m.phase !== "wait" && m.phase !== "live") return;
    m.phase = "between";
    m.pending = null;
    this.clearTimers(m);
    m.scores[winner]++;
    if (!m.practice) this.award(m.sides[winner].country, { points: 1, roundsWon: 1, fastest: react });

    for (const slot of [0, 1] as Slot[]) {
      const info: RoundEndInfo = {
        round: m.round,
        winner: slot === winner ? "you" : "opp",
        reason,
        reactionMs: react,
        scores: this.persp(m, slot),
        target: m.target,
      };
      this.emit(m, slot, "round_end", info);
    }
    const over = m.scores[winner] >= WIN_ROUNDS;
    this.later(m, ROUND_PAUSE_MS, () => (over ? this.finishMatch(m, winner, "score") : this.startRound(m)));
  }

  private finishMatch(m: Match, winner: Slot, reason: "score" | "opponent_left") {
    if (m.phase === "over") return;
    this.clearTimers(m);
    m.phase = "over";
    if (!m.practice) {
      this.award(m.sides[winner].country, { points: MATCH_BONUS, matchesWon: 1, matchesPlayed: 1 });
      this.award(m.sides[other(winner)].country, { matchesPlayed: 1 });
      this.recordMatch(m, winner, reason);
    }
    for (const slot of [0, 1] as Slot[]) {
      const side = m.sides[slot];
      const p = side.pid ? this.players.get(side.pid) : undefined;
      if (!p) continue;
      const bonus = !m.practice && slot === winner ? MATCH_BONUS : 0;
      const oppSide = m.sides[other(slot)];
      const info: MatchEndInfo = {
        winner: slot === winner ? "you" : "opp",
        reason,
        scores: this.persp(m, slot),
        pointsEarned: m.practice ? 0 : m.scores[slot] + bonus,
        bonus,
        practice: m.practice,
        myCountry: side.country,
        oppCountry: oppSide.country,
        oppBot: oppSide.bot,
        rank: this.rankOf(side.country),
      };
      p.status = "idle";
      p.matchId = null;
      this.sendPlayer(p, "match_end", info);
    }
    this.matches.delete(m.id);
    this.schedulePulse();
  }

  // ---------------------------------------------------------------- housekeeping

  private tick() {
    this.tickN++;
    this.matchmake();
    if (this.tickN % 4 === 0) {
      for (const p of this.players.values()) {
        if (p.conns.size > 0 && p.status !== "idle") this.sendPing(p);
      }
    }
    if (this.tickN % 6 === 0) this.broadcastPulse(); // keeps online counters fresh
    if (this.tickN % 60 === 0) {
      // Converge with the database (helps when several instances share one DB).
      if (hasDatabase && this.pendingWrites === 0) this.loadBoard().catch((e) => console.error("[hub] reload failed", e));
      const cutoff = Date.now() - 30 * 60 * 1000;
      for (const [pid, p] of this.players) {
        if (p.conns.size === 0 && p.status === "idle" && p.lastSeen < cutoff) this.players.delete(pid);
      }
    }
  }
}

const g = globalThis as typeof globalThis & { __countryReflexHub?: Hub };

export function getHub(): Hub {
  g.__countryReflexHub ??= new Hub();
  return g.__countryReflexHub;
}
