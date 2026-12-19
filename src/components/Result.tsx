"use client";

import { useState } from "react";
import { countryName, flagEmoji } from "@/lib/countries";
import { MATCH_BONUS } from "@/lib/protocol";
import type { GameState } from "@/hooks/useGame";
import { Confetti } from "./Bits";
import { Flag } from "./Flag";
import { Leaderboard } from "./Leaderboard";

export function Result({ state, onPlayAgain, onHome }: { state: GameState; onPlayAgain: () => void; onHome: () => void }) {
  const { end, pulse, country } = state;
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  if (!end) return null;

  const won = end.winner === "you";
  const winnerCode = won ? end.myCountry : end.oppCountry;
  const winnerName = won ? countryName(end.myCountry) : end.oppBot ? "Practice Bot" : countryName(end.oppCountry);
  const liveRank = pulse?.rows.find((r) => r.code === country)?.rank ?? pulse?.me?.rank ?? end.rank;
  const myRow = pulse?.rows.find((r) => r.code === country) ?? pulse?.me ?? null;
  const roundsPts = end.scores[0];

  const shareText = end.practice
    ? `I just warmed up in Country Reflex War 🎯 Which country is fastest?`
    : `I fought for ${flagEmoji(end.myCountry)} ${countryName(end.myCountry)} in Country Reflex War and ${
        won ? "won" : "lost"
      } ${end.scores[0]}-${end.scores[1]}.${liveRank && myRow && myRow.points > 0 ? ` We are #${liveRank} in the world.` : ""} Which country is fastest?`;
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/?v=6` : "";

  function postOnX() {
    const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setShareMsg("Copied! Paste it anywhere 📋");
    } catch {
      setShareMsg(`${shareText} ${shareUrl}`);
    }
    setTimeout(() => setShareMsg(null), 5000);
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 px-4 pb-16 pt-4 lg:grid-cols-[1fr_1fr] lg:items-start">
      {won && <Confetti count={80} />}
      <div className="flex flex-col items-center gap-5 text-center">
        <h1 className="title-arcade text-[clamp(2.6rem,10vw,4.5rem)]" style={{ WebkitTextStrokeWidth: 9 }}>
          {won ? "You win!" : "So close!"}
        </h1>
        {end.reason === "opponent_left" && (
          <p className="sticker !bg-[var(--pink)]">🚪 Your opponent left, you win by walkover!</p>
        )}

        <div className="card card-white w-full px-5 py-5">
          <p className="text-sm font-black uppercase tracking-widest text-[var(--ink-soft)]">Winner</p>
          <div className="mt-2 flex items-center justify-center gap-4">
            <Flag code={winnerCode} bot={!won && end.oppBot} size={92} className="bob" />
            <div className="text-left">
              <p className="text-2xl font-black leading-tight sm:text-3xl">{winnerName}</p>
              <p className="text-lg font-extrabold text-[var(--ink-soft)]">{won ? "That's you! 🎉" : "Better luck next time"}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            <Flag code={end.myCountry} size={56} />
            <span className="text-5xl font-black tabular-nums" aria-label={`Final score ${end.scores[0]} to ${end.scores[1]}`}>
              {end.scores[0]} – {end.scores[1]}
            </span>
            <Flag code={end.oppCountry} bot={end.oppBot} size={56} />
          </div>
          <div className="mt-2 flex items-center justify-center gap-1.5" aria-hidden>
            {Array.from({ length: 3 }, (_, i) => (
              <span key={`me-${i}`} className="h-6 w-6 rounded-full border-[3px] border-[var(--ink)]" style={{ background: i < end.scores[0] ? "var(--sun)" : "#fff" }} />
            ))}
            <span className="px-1 font-black">:</span>
            {Array.from({ length: 3 }, (_, i) => (
              <span key={`opp-${i}`} className="h-6 w-6 rounded-full border-[3px] border-[var(--ink)]" style={{ background: i < end.scores[1] ? "var(--pink)" : "#fff" }} />
            ))}
          </div>
          <p className="mt-1 text-sm font-bold text-[var(--ink-soft)]">
            {countryName(end.myCountry)} vs {end.oppBot ? "Practice Bot 🤖" : countryName(end.oppCountry)}
          </p>
        </div>

        {end.practice ? (
          <div className="card w-full px-5 py-4">
            <p className="text-xl font-black">🤖 Practice match</p>
            <p className="font-semibold text-[var(--ink-soft)]">Practice match — 0 leaderboard points (bots don&apos;t count!)</p>
          </div>
        ) : (
          <div className="card w-full px-5 py-4" style={{ background: "var(--sun)" }}>
            <p className="text-sm font-black uppercase tracking-widest">Points earned for {countryName(end.myCountry)}</p>
            <p className="text-5xl font-black tabular-nums">+{end.pointsEarned}</p>
            <p className="text-base font-extrabold">
              {roundsPts} round{roundsPts === 1 ? "" : "s"} won
              {end.bonus > 0 ? ` + ${MATCH_BONUS} match bonus 🎁` : ""}
            </p>
            <p className="mt-2 rounded-full border-4 border-[var(--ink)] bg-white px-3 py-1 text-lg font-black">
              {liveRank && myRow && myRow.points > 0 ? `${flagEmoji(end.myCountry)} Now ranked #${liveRank}` : "Not on the board yet"}
              {myRow ? ` · ${myRow.points.toLocaleString("en-US")} pts` : ""}
            </p>
          </div>
        )}

        <div className="flex w-full flex-col items-center gap-3">
          <button type="button" className="btn btn-sm w-full max-w-sm whitespace-nowrap" onClick={onPlayAgain}>
            🔁 Play another stranger
          </button>
          <div className="grid w-full max-w-sm grid-cols-2 gap-3">
            <button type="button" className="btn btn-sm btn-white" onClick={postOnX}>
              Post result on X
            </button>
            <button type="button" className="btn btn-sm btn-white" onClick={copyResult}>
              Copy result
            </button>
          </div>
          <button type="button" className="text-sm font-black underline underline-offset-4" onClick={onHome}>
            🏠 Home
          </button>
          <p className="min-h-6 max-w-sm text-sm font-bold" role="status">
            {shareMsg}
          </p>
          <p className="text-sm font-bold text-[var(--ink)]/80">Every match is a brand-new stranger.</p>
        </div>
      </div>

      <Leaderboard pulse={pulse} myCountry={country} maxHeight={520} />
    </div>
  );
}
