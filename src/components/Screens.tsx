"use client";

import { useEffect, useState } from "react";
import { countryName } from "@/lib/countries";
import { BOT_OFFER_MS } from "@/lib/protocol";
import { sfx } from "@/lib/sound";
import type { GameState } from "@/hooks/useGame";
import { BullseyeSvg } from "./Bits";
import { CountryPicker } from "./CountryPicker";
import { Flag } from "./Flag";
import { Leaderboard } from "./Leaderboard";

/* ------------------------------------------------------------------ HOME */

const STEPS = [
  { icon: "👀", title: "Wait for it…", text: "The bullseye pops after a surprise delay. Tap too soon and you LOSE the round!" },
  { icon: "🎯", title: "Tap the bullseye", text: "Same random spot on both screens. First exact tap wins. Miss? Tap again, fast!" },
  { icon: "🏆", title: "Carry your country", text: "First to 3 rounds wins. +1 per round, +3 match bonus on the live scoreboard." },
];

export function Home({
  state,
  onPlay,
  onPick,
}: {
  state: GameState;
  onPlay: () => void;
  onPick: (code: string) => void;
}) {
  const { country, geo, connected, pulse } = state;
  const canPlay = !!country && connected;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-16 pt-4 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:pt-8">
      <div className="flex flex-col items-center gap-7 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="bob h-16 w-16 sm:h-20 sm:w-20" aria-hidden>
            <BullseyeSvg />
          </div>
          <h1 className="title-arcade text-[clamp(2.7rem,11vw,5.4rem)]">
            Country
            <br />
            <span className="text-[var(--red)]">Reflex</span> War
          </h1>
        </div>
        <div className="max-w-md">
          <p className="text-2xl font-black leading-tight">Which country has the fastest fingers?</p>
          <p className="mt-2 text-xl font-extrabold leading-snug">
            You get a random stranger somewhere in the world and five reflex rounds. Every tap counts for your country. 🎯
          </p>
        </div>

        {geo === "loading" && (
          <div className="card card-white w-full max-w-md px-6 py-6" role="status">
            <div className="bob text-5xl" aria-hidden>
              🛰️
            </div>
            <p className="mt-2 text-xl font-black">Finding your flag…</p>
          </div>
        )}

        {geo === "failed" && (
          <div className="w-full max-w-md">
            <CountryPicker onPick={onPick} />
          </div>
        )}

        {country && (
          <div className="card card-white flex w-full max-w-md items-center gap-4 px-5 py-4 text-left">
            <Flag code={country} size={84} />
            <div className="min-w-0">
              <p className="text-sm font-black uppercase tracking-widest text-[var(--ink-soft)]">You are defending</p>
              <p className="truncate text-3xl font-black leading-tight">{countryName(country)}</p>
              <p className="text-sm font-bold text-[var(--ink-soft)]">Detected from your connection</p>
            </div>
          </div>
        )}

        {state.notice && (
          <p role="status" className="toast max-w-md rounded-2xl border-4 border-[var(--ink)] bg-[var(--pink)] px-4 py-3 text-base font-extrabold shadow-[0_4px_0_var(--ink)]">
            {state.notice}
          </p>
        )}

        {geo !== "failed" && (
          <button type="button" className="btn btn-big w-full max-w-md" disabled={!canPlay} onClick={onPlay}>
            {geo === "loading" ? "Loading…" : connected ? "▶ Play Now" : "Connecting…"}
          </button>
        )}
        {geo === "failed" && country === null && (
          <p className="text-base font-extrabold text-[var(--ink)]">☝️ Pick your country to unlock the Play button.</p>
        )}
        <p className="flex items-center gap-2 text-lg font-black" role="status">
          <span className="inline-block h-3 w-3 rounded-full bg-green-500 shadow-[0_0_0_3px_rgba(34,197,94,0.25)]" aria-hidden />
          {pulse ? `${pulse.online} online now · ${pulse.searching} searching` : "Connecting to the arena…"}
        </p>
        {country && geo === "ok" && !connected && (
          <p className="text-sm font-extrabold" role="status">
            Warming up the arena…
          </p>
        )}
        <p className="max-w-md text-sm font-extrabold text-[var(--ink)]/80">No signup · No name · Every round = +1 for your country, match win = +3 bonus</p>

        <section aria-labelledby="how" className="w-full max-w-xl text-left">
          <h2 id="how" className="mb-3 text-center text-2xl font-black uppercase tracking-wide">
            How to play
          </h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card card-white relative p-4 pt-6" style={{ transform: `rotate(${i === 1 ? 1 : -1}deg)` }}>
                <span className="sticker absolute -top-4 left-3 !bg-[var(--teal)]">Step {i + 1}</span>
                <div className="text-4xl" aria-hidden>
                  {s.icon}
                </div>
                <h3 className="mt-1 text-xl font-black leading-tight">{s.title}</h3>
                <p className="mt-1 text-[0.95rem] font-semibold leading-snug text-[var(--ink-soft)]">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="lg:sticky lg:top-4">
        <Leaderboard pulse={pulse} myCountry={country} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ SEARCHING */

export function Searching({
  state,
  onCancel,
  onBot,
}: {
  state: GameState;
  onCancel: () => void;
  onBot: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const waited = Math.max(0, now - state.searchSince);
  const secs = Math.floor(waited / 1000);
  const offerBot = waited >= BOT_OFFER_MS;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-xl flex-col items-center justify-center gap-6 px-4 pb-10 pt-4 text-center">
      <div className="card w-full px-5 py-8">
        <h1 className="mb-2 text-3xl font-black uppercase tracking-wide sm:text-4xl">Finding your rival…</h1>
        <p className="mb-5 font-bold text-[var(--ink-soft)]">Matching you against a different stranger</p>
        <div className="flex items-center justify-center gap-3 sm:gap-6">
          <div className="flex flex-col items-center gap-2">
            <Flag code={state.country} size={104} />
            <span className="font-black leading-tight">{countryName(state.country)}</span>
            <span className="sticker !bg-[var(--teal)] !text-xs">You</span>
          </div>
          <span className="title-arcade text-5xl !text-[var(--red)]" style={{ WebkitTextStrokeWidth: 7 }}>
            VS
          </span>
          <div className="flex flex-col items-center gap-2">
            <div className="relative grid place-items-center">
              <span className="radar" aria-hidden />
              <span className="radar" style={{ animationDelay: "1s" }} aria-hidden />
              <Flag mystery size={104} />
            </div>
            <span className="font-black leading-tight">???</span>
            <span className="sticker !bg-[var(--purple)] !text-xs !text-white">Mystery rival</span>
          </div>
        </div>
        <p className="mt-6 text-2xl font-black">
          Finding someone to fight
          <span className="dots" aria-hidden>
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>
        <p className="mt-1 text-lg font-bold text-[var(--ink-soft)]" role="status">
          ⏱️ {secs}s · 👥 {state.pulse?.online ?? "–"} online · 🔎 {state.pulse?.searching ?? "–"} searching
        </p>
        <p className="mt-1 text-sm font-bold text-[var(--ink-soft)]">We try to pair you with another country first.</p>
      </div>

      {offerBot && (
        <div className="card card-white toast w-full px-5 py-5" role="region" aria-label="Practice bot offer">
          <p className="text-xl font-black">😴 Quiet in the arena…</p>
          <p className="mb-4 mt-1 text-base font-semibold text-[var(--ink-soft)]">
            No human found yet. Warm up against a <b>practice bot</b>. It&apos;s just for fun: <b>no points</b> go to the leaderboard.
          </p>
          <button type="button" className="btn btn-teal btn-sm" onClick={onBot}>
            🤖 Practice with a bot
          </button>
          <p className="mt-3 text-sm font-bold text-[var(--ink-soft)]">Or keep waiting, we&apos;re still searching for a real player.</p>
        </div>
      )}

      <button type="button" className="btn btn-white btn-sm" onClick={onCancel}>
        ✖ Cancel
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ VS */

export function VsScreen({ state }: { state: GameState }) {
  const match = state.match;
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const total = match?.vsMs ?? 3500;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  const left = Math.max(0, total - (now - start));
  const n = Math.min(3, Math.ceil(left / 1000 - 0.15));
  const label = n <= 0 ? "GO!" : String(n);

  useEffect(() => {
    if (label === "GO!") sfx.go();
    else sfx.tick();
  }, [label]);

  if (!match) return null;
  const oppName = match.oppBot ? "Practice Bot" : countryName(match.oppCountry);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-3xl flex-col items-center justify-center gap-6 px-4 pb-10 pt-4 text-center">
      <p className="sticker !bg-[var(--red)] !text-white">
        {match.practice ? "🤖 Practice match · no points" : "⚔️ Match found!"}
      </p>
      <div className="flex w-full items-center justify-center gap-2 sm:gap-8">
        <div className="vs-in-left flex w-[36%] flex-col items-center gap-3">
          <Flag code={state.country} size={120} className="!max-w-full" />
          <span className="text-lg font-black leading-tight sm:text-2xl">{countryName(state.country)}</span>
          <span className="sticker !bg-[var(--teal)] !text-sm">You</span>
        </div>
        <div className="title-arcade text-6xl !text-[var(--red)] sm:text-8xl" style={{ WebkitTextStrokeWidth: 9 }}>
          VS
        </div>
        <div className="vs-in-right flex w-[36%] flex-col items-center gap-3">
          <Flag code={match.oppCountry} bot={match.oppBot} size={120} />
          <span className="text-lg font-black leading-tight sm:text-2xl">{oppName}</span>
          <span className="sticker !bg-[var(--purple)] !text-sm !text-white">{match.oppBot ? "Bot" : "Stranger"}</span>
        </div>
      </div>
      <div className="card w-full max-w-md px-4 py-3">
        <p className="text-sm font-black uppercase tracking-widest text-[var(--ink-soft)]">Best of five · First to 3</p>
        <div className="mt-2 flex justify-center gap-2" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className="h-6 w-6 rounded-full border-[3px] border-[var(--ink)] bg-white" />
          ))}
        </div>
        <p className="mt-2 text-base font-bold text-[var(--ink-soft)]">
          {match.practice
            ? "Practice mode — no leaderboard points, just glory 😤"
            : "Tap only when the bullseye pops. Early tap loses the round!"}
        </p>
      </div>
      <div key={label} className="count-pop title-arcade text-8xl" style={{ WebkitTextStrokeWidth: 12 }} aria-live="assertive">
        {label}
      </div>
    </div>
  );
}
