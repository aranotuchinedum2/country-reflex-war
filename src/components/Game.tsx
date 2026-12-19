"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { countryName } from "@/lib/countries";
import { TARGET_R, WIN_ROUNDS, isHit } from "@/lib/protocol";
import { sfx } from "@/lib/sound";
import type { GameState, RoundState } from "@/hooks/useGame";
import { Burst, BullseyeSvg, Confetti, Splat } from "./Bits";
import { Flag } from "./Flag";

function Pips({ n, tone }: { n: number; tone: "you" | "opp" }) {
  return (
    <div className="flex gap-1.5" aria-label={`${n} of ${WIN_ROUNDS} rounds won`}>
      {Array.from({ length: WIN_ROUNDS }, (_, i) => (
        <span
          key={i}
          className={`grid h-7 w-7 place-items-center rounded-full border-[3px] border-[var(--ink)] text-sm ${
            i < n ? "pip-pop" : ""
          }`}
          style={{ background: i < n ? (tone === "you" ? "var(--sun)" : "var(--pink)") : "rgba(255,255,255,0.6)" }}
        >
          {i < n ? "★" : ""}
        </span>
      ))}
    </div>
  );
}

interface Marker {
  id: number;
  x: number;
  y: number;
  hue: number;
}

/** "+1" that flies from the play area into the player's score badge. */
function FlyPoint() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const dest = document.getElementById("my-score")?.getBoundingClientRect();
    if (!el || !dest) return;
    const me = el.getBoundingClientRect();
    el.style.setProperty("--dx", `${dest.left + 40 - me.left}px`);
    el.style.setProperty("--dy", `${dest.top + dest.height / 2 - me.top}px`);
  }, []);
  return (
    <span ref={ref} className="fly-point" style={{ left: "50%", top: "45%" }} aria-hidden>
      +1
    </span>
  );
}

function Arena({
  round,
  onTap,
}: {
  round: RoundState;
  onTap: (round: number, x: number, y: number, aspect: number) => void;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 0, h: 0 });
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [wobbleKey, setWobbleKey] = useState(0);
  const [tooSoon, setTooSoon] = useState(false);
  const [hitSentAt, setHitSentAt] = useState<number | null>(null); // missAck value when the hit was sent
  const lockRef = useRef(false);
  const idRef = useRef(0);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setDim({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const end = round.end;
  const ended = round.stage === "ended";
  const hitPending = hitSentAt !== null && hitSentAt === round.missAck;
  const locked = ended || tooSoon || hitPending;
  useEffect(() => {
    lockRef.current = locked;
  }, [locked]);
  const diameter = Math.min(dim.w, dim.h) * TARGET_R * 2;
  const iWon = end?.winner === "you";
  const stageClass = ended ? "arena-ended" : round.stage === "live" ? "arena-live" : "arena-wait";

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (lockRef.current) return;
    const el = areaRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    const aspect = r.width / r.height;

    if (round.stage === "wait" || !round.target) {
      // Tapped before the bullseye popped: the server confirms, we react instantly.
      setTooSoon(true);
      lockRef.current = true;
      onTap(round.n, x, y, aspect);
      return;
    }
    if (isHit(round.target, { x, y }, aspect)) {
      lockRef.current = true;
      setHitSentAt(round.missAck);
      onTap(round.n, x, y, aspect);
    } else {
      sfx.splat();
      setMarkers((m) => [...m.slice(-7), { id: ++idRef.current, x, y, hue: Math.floor(Math.random() * 360) }]);
      setWobbleKey((k) => k + 1);
    }
  }

  // Banner text
  let banner: { text: string; sub?: string; tone: string } | null = null;
  if (ended && end) {
    if (end.winner === "you") {
      banner =
        end.reason === "hit"
          ? { text: "You win the round!", sub: `⚡ ${end.reactionMs} ms`, tone: "var(--teal)" }
          : { text: "Opponent jumped the gun!", sub: "Round is yours, +1 point", tone: "var(--teal)" };
    } else {
      banner =
        end.reason === "hit"
          ? { text: "So close! They were faster", sub: `⚡ ${end.reactionMs} ms`, tone: "var(--pink)" }
          : { text: "Too soon!", sub: "You tapped before the bullseye", tone: "var(--pink)" };
    }
  } else if (tooSoon) {
    banner = { text: "Too soon!", sub: "Waiting for the verdict…", tone: "var(--pink)" };
  }

  const hammerShow = ended && end?.winner === "opp";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex min-h-[76px] items-center justify-center" aria-live="assertive" role="status">
        {banner ? (
          <div
            key={`${banner.text}-${round.n}`}
            className={`banner-pop rounded-3xl border-4 border-[var(--ink)] px-5 py-2 text-center shadow-[0_5px_0_var(--ink)] ${
              banner.text === "Too soon!" ? "shake" : ""
            }`}
            style={{ background: banner.tone }}
          >
            <p className="text-2xl font-black uppercase leading-tight sm:text-3xl">{banner.text}</p>
            {banner.sub && <p className="text-lg font-extrabold leading-tight sm:text-xl">{banner.sub}</p>}
          </div>
        ) : round.stage === "live" ? (
          <p className="bob title-arcade !text-[var(--red)] text-4xl sm:text-5xl" style={{ WebkitTextStrokeWidth: 8 }}>
            TAP IT!
          </p>
        ) : (
          <p className="text-2xl font-black uppercase sm:text-3xl">
            Wait for it
            <span className="dots" aria-hidden>
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        )}
      </div>

      <div
        ref={areaRef}
        className={`arena min-h-[280px] flex-1 ${stageClass} ${wobbleKey > 0 && !ended ? (wobbleKey % 2 ? "wobble-a" : "wobble-b") : ""} ${
          tooSoon && !ended ? "shake" : ""
        } ${hammerShow ? "bonk" : ""}`}
        onPointerDown={handlePointerDown}
        role="application"
        aria-label="Play area. Tap the bullseye as soon as it appears."
      >
        {round.stage === "wait" && !ended && !tooSoon && (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <div>
              <div className="bob text-7xl" aria-hidden>
                👀
              </div>
              <p className="mt-2 text-3xl font-black">Wait for it…</p>
              <p className="mt-1 text-lg font-extrabold text-[var(--ink)]">
                Target pops any second. Tap too soon = you LOSE the round!
              </p>
            </div>
          </div>
        )}

        {round.target && diameter > 0 && (!ended || (ended && end?.reason === "hit")) && (
          <div
            className={`target ${hitPending || (ended && iWon) ? "target-hit" : ended ? "target-away" : ""}`}
            style={{ left: `${round.target.x * 100}%`, top: `${round.target.y * 100}%`, width: diameter, height: diameter }}
            data-testid="target"
          >
            <BullseyeSvg />
          </div>
        )}

        {markers.map((m) => (
          <Splat key={m.id} x={m.x} y={m.y} hue={m.hue} size={Math.max(44, diameter * 0.55)} />
        ))}

        {ended && iWon && end?.reason === "hit" && round.target && <Burst x={round.target.x} y={round.target.y} size={diameter} />}

        {hammerShow && (
          <div className="hammer" aria-hidden>
            🔨
          </div>
        )}
        {hammerShow && (
          <div className="pointer-events-none absolute inset-x-0 top-[18%] text-center text-4xl font-black text-[var(--ink)] banner-pop" aria-hidden>
            ⭐ BONK! ⭐
          </div>
        )}
      </div>

      {ended && iWon && <Confetti count={end?.scores[0] === WIN_ROUNDS ? 70 : 28} />}
      {ended && iWon && <FlyPoint />}
      <p className="sr-only" aria-live="polite">
        {ended && end ? `${end.winner === "you" ? "You" : "Opponent"} won round ${end.round}` : ""}
      </p>
    </div>
  );
}

export function Game({
  state,
  onTap,
}: {
  state: GameState;
  onTap: (round: number, x: number, y: number, aspect: number) => void;
}) {
  const { round, match, scores, country } = state;
  if (!match) return null;
  const oppName = match.oppBot ? "Practice Bot" : countryName(match.oppCountry);

  return (
    <div className="mx-auto flex h-[calc(100dvh-76px)] w-full max-w-3xl flex-col gap-3 px-3 pb-5 pt-2">
      <header className="card card-white grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 px-2 py-2">
        <div id="my-score" className="flex min-w-0 items-center gap-1.5">
          <Flag code={country} size={44} />
          <div className="min-w-0">
            <p className="truncate text-xs font-black uppercase leading-tight">You · {countryName(country)}</p>
            <Pips n={scores[0]} tone="you" />
          </div>
        </div>
        <div className="text-center">
          <p className="text-xs font-black uppercase tracking-widest text-[var(--ink-soft)]">Best of 5</p>
          <p className="text-xl font-black leading-none whitespace-nowrap">Round {round?.n ?? 1}</p>
          {match.practice && <p className="text-[10px] font-black uppercase text-[var(--purple)]">Practice · no points</p>}
        </div>
        <div className="flex min-w-0 flex-row-reverse items-center gap-1.5 text-right">
          <Flag code={match.oppCountry} bot={match.oppBot} size={44} />
          <div className="flex min-w-0 flex-col items-end">
            <p className="max-w-full truncate text-xs font-black uppercase leading-tight">{oppName}</p>
            <Pips n={scores[1]} tone="opp" />
          </div>
        </div>
      </header>

      {round ? (
        <Arena key={round.n} round={round} onTap={onTap} />
      ) : (
        <div className="flex flex-1 items-center justify-center text-2xl font-black" role="status">
          Getting the round ready…
        </div>
      )}
    </div>
  );
}
