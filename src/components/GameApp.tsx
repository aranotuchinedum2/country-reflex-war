"use client";

import { useEffect, useState } from "react";
import { polyfillCountryFlagEmojis } from "country-flag-emoji-polyfill";
import { useGame } from "@/hooks/useGame";
import { isMuted, loadMuted, setMuted, unlockAudio } from "@/lib/sound";
import { Background } from "./Background";
import { Game } from "./Game";
import { Result } from "./Result";
import { Home, Searching, VsScreen } from "./Screens";

export function GameApp() {
  const { state, play, cancel, startBot, tap, pickCountry, goHome } = useGame();
  const [muted, setMutedState] = useState(false);

  useEffect(() => {
    // Windows doesn't ship flag emoji glyphs, so this loads a tiny flag font only when needed.
    polyfillCountryFlagEmojis();
    const id = requestAnimationFrame(() => setMutedState(loadMuted()));
    return () => cancelAnimationFrame(id);
  }, []);

  function toggleMute() {
    unlockAudio();
    const next = !isMuted();
    setMuted(next);
    setMutedState(next);
  }

  return (
    <>
      <Background />
      {/* Static header: badges sit in normal flow and scroll away, so they can never cover game/result content. */}
      <header className="relative z-40 flex items-center justify-between gap-3 px-3 pt-3">
        <span className="sticker !bg-white" aria-hidden>
          🎯 CRW
        </span>
        <span className="sticker !bg-white" aria-live="polite">
          <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" aria-hidden />
          {state.pulse ? `${state.pulse.online} online` : "connecting…"}
        </span>
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
          className="btn btn-white !min-h-12 !px-4 !text-2xl"
          style={{ boxShadow: "0 4px 0 var(--ink)" }}
        >
          <span aria-hidden>{muted ? "🔇" : "🔊"}</span>
        </button>
      </header>

      <main className="relative z-10">
        {state.phase === "home" && <Home state={state} onPlay={play} onPick={pickCountry} />}
        {state.phase === "searching" && <Searching state={state} onCancel={cancel} onBot={startBot} />}
        {state.phase === "vs" && <VsScreen state={state} />}
        {state.phase === "game" && <Game state={state} onTap={tap} />}
        {state.phase === "result" && <Result state={state} onPlayAgain={play} onHome={goHome} />}
      </main>
    </>
  );
}
