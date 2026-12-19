"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { sfx, unlockAudio } from "@/lib/sound";
import type { MatchEndInfo, MatchInfo, Point, Pulse, RoundEndInfo } from "@/lib/protocol";

export type Phase = "home" | "searching" | "vs" | "game" | "result";

export interface RoundState {
  n: number;
  stage: "wait" | "live" | "ended";
  target: Point | null;
  end: RoundEndInfo | null;
  missAck: number;
}

export interface GameState {
  phase: Phase;
  connected: boolean;
  geo: "loading" | "ok" | "failed";
  country: string | null;
  pulse: Pulse | null;
  searchSince: number;
  match: MatchInfo | null;
  scores: [number, number];
  round: RoundState | null;
  end: MatchEndInfo | null;
  notice: string | null;
}

const initial: GameState = {
  phase: "home",
  connected: false,
  geo: "loading",
  country: null,
  pulse: null,
  searchSince: 0,
  match: null,
  scores: [0, 0],
  round: null,
  end: null,
  notice: null,
};

type Action =
  | { t: "geo"; country: string | null }
  | { t: "pick"; country: string }
  | { t: "connected"; v: boolean }
  | { t: "pulse"; pulse: Pulse }
  | { t: "searching" }
  | { t: "home"; notice?: string | null }
  | { t: "match"; info: MatchInfo }
  | { t: "round"; round: number; scores: [number, number] }
  | { t: "target"; round: number; x: number; y: number }
  | { t: "miss" }
  | { t: "round_end"; info: RoundEndInfo }
  | { t: "match_end"; info: MatchEndInfo }
  | { t: "notice"; msg: string | null };

function reducer(s: GameState, a: Action): GameState {
  switch (a.t) {
    case "geo":
      return a.country ? { ...s, geo: "ok", country: a.country } : { ...s, geo: "failed" };
    case "pick":
      return { ...s, geo: "ok", country: a.country };
    case "connected":
      return { ...s, connected: a.v };
    case "pulse":
      return { ...s, pulse: a.pulse };
    case "searching":
      return { ...s, phase: "searching", searchSince: Date.now(), end: null, notice: null };
    case "home":
      return { ...s, phase: "home", match: null, round: null, notice: a.notice ?? null };
    case "match":
      return {
        ...s,
        phase: a.info.resume && a.info.vsMs === 0 ? "game" : "vs",
        match: a.info,
        scores: [0, 0],
        round: null,
        end: null,
      };
    case "round":
      return {
        ...s,
        phase: "game",
        scores: a.scores,
        round: { n: a.round, stage: "wait", target: null, end: null, missAck: 0 },
      };
    case "target":
      if (!s.round || s.round.n !== a.round) return s;
      return { ...s, round: { ...s.round, stage: "live", target: { x: a.x, y: a.y } } };
    case "miss":
      return s.round ? { ...s, round: { ...s.round, missAck: s.round.missAck + 1 } } : s;
    case "round_end": {
      const base: RoundState = s.round ?? { n: a.info.round, stage: "wait", target: null, end: null, missAck: 0 };
      return {
        ...s,
        phase: "game",
        scores: a.info.scores,
        round: { ...base, n: a.info.round, stage: "ended", end: a.info, target: base.target ?? a.info.target },
      };
    }
    case "match_end":
      return { ...s, phase: "result", end: a.info, scores: a.info.scores };
    case "notice":
      return { ...s, notice: a.msg };
    default:
      return s;
  }
}

const BASE = (process.env.NEXT_PUBLIC_GAME_SERVER_URL ?? "").replace(/\/$/, "");

function getPid(): string {
  try {
    let pid = sessionStorage.getItem("crw_pid");
    if (!pid || !/^[A-Za-z0-9_-]{16,64}$/.test(pid)) {
      pid = crypto.randomUUID().replace(/-/g, "");
      sessionStorage.setItem("crw_pid", pid);
    }
    return pid;
  } catch {
    return crypto.randomUUID().replace(/-/g, "");
  }
}

export function useGame() {
  const [state, dispatch] = useReducer(reducer, initial);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const pidRef = useRef<string>("");
  const seqRef = useRef(0);
  const esRef = useRef<EventSource | null>(null);

  const post = useCallback(async (body: Record<string, unknown>) => {
    try {
      const res = await fetch(`${BASE}/api/action`, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify({ pid: pidRef.current, ...body }),
        cache: "no-store",
      });
      return (await res.json()) as { ok: boolean; error?: string };
    } catch {
      return { ok: false, error: "network" };
    }
  }, []);

  // 1) Detect the country (hosting headers on the server, IP API fallback). Picker only if that fails.
  useEffect(() => {
    pidRef.current = getPid();
    let cancelled = false;
    (async () => {
      let country: string | null = null;
      try {
        const res = await fetch(`${BASE}/api/geo`, { cache: "no-store" });
        const j = (await res.json()) as { country: string | null };
        country = j.country;
      } catch {
        country = null;
      }
      if (cancelled) return;
      if (!country) {
        try {
          country = localStorage.getItem("crw_country");
        } catch {
          country = null;
        }
      }
      dispatch({ t: "geo", country: country && /^[A-Z]{2}$/.test(country) ? country : null });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) Realtime stream (Server-Sent Events). Reconnects automatically; the server resumes live matches.
  const geoReady = state.geo !== "loading";
  useEffect(() => {
    if (!geoReady) return;
    const c = stateRef.current.country;
    const es = new EventSource(`${BASE}/api/stream?pid=${pidRef.current}${c ? `&c=${c}` : ""}`);
    esRef.current = es;
    const on = <T,>(name: string, fn: (d: T) => void) =>
      es.addEventListener(name, (e) => {
        try {
          fn(JSON.parse((e as MessageEvent).data) as T);
        } catch {
          /* ignore malformed frame */
        }
      });

    es.onopen = () => dispatch({ t: "connected", v: true });
    es.onerror = () => dispatch({ t: "connected", v: false });

    on<{ status: string }>("hello", (d) => {
      dispatch({ t: "connected", v: true });
      const s = stateRef.current;
      if (d.status === "idle" && (s.phase === "searching" || s.phase === "vs" || s.phase === "game")) {
        dispatch({ t: "home", notice: "Connection reset. Jump back in!" });
      } else if (d.status === "queue" && s.phase === "home") {
        void post({ type: "cancel" });
      }
    });
    on<{ id: string }>("ping", (d) => void post({ type: "pong", id: d.id }));
    on<Pulse>("pulse", (pulse) => dispatch({ t: "pulse", pulse }));
    on<MatchInfo>("match", (info) => {
      if (!info.resume) sfx.whoosh();
      dispatch({ t: "match", info });
    });
    on<{ round: number; scores: [number, number] }>("round", (d) => {
      seqRef.current = 0;
      dispatch({ t: "round", round: d.round, scores: d.scores });
    });
    on<{ round: number; x: number; y: number }>("target", (d) => {
      sfx.pop();
      dispatch({ t: "target", round: d.round, x: d.x, y: d.y });
    });
    on<{ round: number }>("miss", () => dispatch({ t: "miss" }));
    on<RoundEndInfo>("round_end", (info) => {
      if (info.winner === "you") sfx.ding();
      else sfx.bonk();
      dispatch({ t: "round_end", info });
    });
    on<MatchEndInfo>("match_end", (info) => {
      if (info.winner === "you") sfx.jingle();
      else sfx.sad();
      dispatch({ t: "match_end", info });
    });
    on("match_void", () =>
      dispatch({ t: "home", notice: "Your opponent wandered off before round one. No points were harmed. Try again!" }),
    );

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [geoReady, post]);

  const play = useCallback(async () => {
    unlockAudio();
    const s = stateRef.current;
    if (!s.country) return;
    dispatch({ t: "searching" });
    const res = await post({ type: "join", country: s.country });
    if (!res.ok) {
      dispatch({
        t: "home",
        notice: res.error === "no_country" ? "We couldn't work out your country. Please pick it below." : "Couldn't reach the arena. Check your connection and try again.",
      });
    }
  }, [post]);

  const cancel = useCallback(async () => {
    dispatch({ t: "home" });
    await post({ type: "cancel" });
  }, [post]);

  const startBot = useCallback(async () => {
    const res = await post({ type: "bot" });
    if (!res.ok) dispatch({ t: "notice", msg: "The practice bot isn't ready yet. Hang on a moment!" });
  }, [post]);

  const tap = useCallback(
    (round: number, x: number, y: number, aspect: number) => {
      void post({ type: "tap", round, seq: ++seqRef.current, x, y, aspect });
    },
    [post],
  );

  const pickCountry = useCallback((code: string) => {
    try {
      localStorage.setItem("crw_country", code);
    } catch {
      /* ignore */
    }
    dispatch({ t: "pick", country: code });
  }, []);

  const dismissNotice = useCallback(() => dispatch({ t: "notice", msg: null }), []);
  const goHome = useCallback(() => dispatch({ t: "home" }), []);

  return { state, play, cancel, startBot, tap, pickCountry, dismissNotice, goHome };
}
