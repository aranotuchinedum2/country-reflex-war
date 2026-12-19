"use client";

import { countryName, flagEmoji } from "@/lib/countries";
import type { Pulse, RankedRow } from "@/lib/protocol";
import { Flag } from "./Flag";

const MEDALS = ["🥇", "🥈", "🥉"];

function Row({ row, mine }: { row: RankedRow; mine: boolean }) {
  return (
    <li
      className={`flex items-center gap-2 rounded-2xl px-2 py-2 sm:gap-3 sm:px-3 ${mine ? "row-me" : "bg-white/10"}`}
      aria-current={mine ? "true" : undefined}
    >
      <span className="w-9 text-center text-xl font-black sm:w-11 sm:text-2xl" aria-label={`Rank ${row.rank}`}>
        {row.rank <= 3 ? MEDALS[row.rank - 1] : `#${row.rank}`}
      </span>
      <Flag code={row.code} size={40} className="!border-[3px] !shadow-none" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-extrabold sm:text-lg">
          {countryName(row.code)}
          {mine && (
            <span className="ml-2 inline-block -translate-y-0.5 rounded-full border-2 border-[var(--ink)] bg-white px-2 text-xs font-black uppercase text-[var(--ink)]">
              You
            </span>
          )}
        </span>
        <span className={`block text-xs font-bold ${mine ? "text-[var(--ink)]/80" : "text-white/75"}`}>
          🏆 {row.matchesWon}W matches · {row.roundsWon} rounds
        </span>
      </span>
      <span className="text-right">
        <span className="block text-xl font-black tabular-nums sm:text-2xl">{row.points.toLocaleString("en-US")}</span>
        <span className={`block text-[10px] font-black uppercase tracking-wider ${mine ? "" : "text-white/75"}`}>pts</span>
      </span>
    </li>
  );
}

export function Leaderboard({
  pulse,
  myCountry,
  maxHeight = 440,
}: {
  pulse: Pulse | null;
  myCountry: string | null;
  maxHeight?: number;
}) {
  const rows = pulse?.rows ?? [];
  const meInRows = rows.some((r) => r.code === myCountry);
  const me = pulse?.me && !meInRows ? pulse.me : null;
  const myRow = rows.find((r) => r.code === myCountry) ?? pulse?.me ?? null;
  const leader = rows[0] ?? null;
  const chaser = rows[1] ?? null;
  const myIndex = rows.findIndex((r) => r.code === myCountry);
  const ahead = myIndex > 0 ? rows[myIndex - 1] : null;
  const gapToAhead = ahead && myRow ? ahead.points - myRow.points + 1 : null;

  return (
    <section className="board p-5 pb-6" aria-label="Live global country leaderboard">
      <div className="bulbs" aria-hidden />
      <div className="relative">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xl font-black uppercase tracking-wide text-white sm:text-2xl">🏟️ Live Country Scoreboard</h2>
          <span className="sticker !bg-emerald-400 !text-sm" aria-live="polite">
            <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--ink)]" aria-hidden />
            {pulse ? `${pulse.online} online` : "Live"}
          </span>
        </div>

        {leader && (
          <p className="mb-3 rounded-2xl border-4 border-[var(--ink)] bg-[var(--sun)] px-3 py-2 text-center text-base font-black text-[var(--ink)]">
            {flagEmoji(leader.code)} {countryName(leader.code)} leads
            {chaser ? ` by ${(leader.points - chaser.points).toLocaleString("en-US")} pts over ${flagEmoji(chaser.code)} ${countryName(chaser.code)}` : " the world"}
            {ahead && gapToAhead ? ` · ${flagEmoji(myCountry!)} needs ${gapToAhead.toLocaleString("en-US")} pts to pass ${countryName(ahead.code)}` : myIndex === 0 ? " · that is you. Defend it!" : ""}
          </p>
        )}

        {rows.length === 0 ? (
          <div className="rounded-2xl bg-white/10 px-4 py-8 text-center">
            <div className="bob text-6xl" aria-hidden>
              🦗
            </div>
            <p className="mt-3 text-2xl font-black text-[var(--sun)]">Crickets…</p>
            <p className="mx-auto mt-1 max-w-xs text-base font-semibold text-white/90">
              Nobody has scored yet! Win a round and plant your country&apos;s flag at the very top of the board. 🚩
            </p>
          </div>
        ) : (
          <ol className="scroll-thin space-y-2 overflow-y-auto pr-1" style={{ maxHeight }}>
            {rows.map((r) => (
              <Row key={r.code} row={r} mine={r.code === myCountry} />
            ))}
            {me && (
              <>
                <li className="text-center text-xl font-black text-white/60" aria-hidden>
                  ⋯
                </li>
                <Row row={me} mine />
              </>
            )}
          </ol>
        )}

        {myCountry && !myRow && (
          <p className="mt-3 rounded-2xl bg-white/10 px-3 py-2 text-center text-sm font-bold text-white/90">
            Your country isn&apos;t on the board yet. Win a round to join! 🚀
          </p>
        )}

        <p className="mt-3 text-center text-xs font-black uppercase tracking-wider text-white/70">
          Ranked by total points from real players only — bots don&apos;t count 🤖🚫
        </p>
        {pulse && !pulse.persistent && (
          <p className="mt-2 rounded-2xl bg-white/10 px-3 py-2 text-center text-xs font-bold text-white/85">
            Dev board: in-memory only (no DATABASE_URL), scores reset when the server restarts.
          </p>
        )}
        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-extrabold text-white/90">
          <span>👥 {pulse ? pulse.online : "–"} online</span>
          <span>🔎 {pulse ? pulse.searching : "–"} searching</span>
          <span>🌍 {pulse ? pulse.total : "–"} on the board</span>
        </p>
        <p className="mt-2 text-center text-xs font-bold text-white/70">
          Built by <a className="underline decoration-2 underline-offset-2" href="https://chinedumaranotu.com" target="_blank" rel="noreferrer">Creative Jockey</a>
        </p>
      </div>
    </section>
  );
}
