"use client";

import { useState } from "react";

/** Cartoon bullseye. Size is controlled by the parent. */
export function BullseyeSvg() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="#2a1650" strokeWidth="5" />
      <circle cx="50" cy="50" r="47" fill="#ff4f6d" stroke="#2a1650" strokeWidth="5" />
      <circle cx="50" cy="50" r="35" fill="#fff" stroke="#2a1650" strokeWidth="4" />
      <circle cx="50" cy="50" r="24" fill="#ff4f6d" stroke="#2a1650" strokeWidth="4" />
      <circle cx="50" cy="50" r="12" fill="#ffd23f" stroke="#2a1650" strokeWidth="4" />
      <ellipse cx="30" cy="26" rx="9" ry="5" fill="#fff" opacity="0.7" transform="rotate(-35 30 26)" />
    </svg>
  );
}

const COLORS = ["#ff4f6d", "#ffd23f", "#19c3a6", "#8b5cf6", "#ff9f1c", "#3fb8ff", "#ff8fb8"];

/** Pure-CSS confetti. Particles are generated once on mount. */
export function Confetti({ count = 36 }: { count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      i,
      left: Math.random() * 100,
      delay: Math.random() * 0.4,
      dur: 1.6 + Math.random() * 1.4,
      sx: (Math.random() - 0.5) * 220,
      rot: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 720),
      c: COLORS[i % COLORS.length],
      round: Math.random() > 0.6,
    })),
  );
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p) => (
        <i
          key={p.i}
          style={
            {
              left: `${p.left}%`,
              background: p.c,
              borderRadius: p.round ? "50%" : 3,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              "--sx": `${p.sx}px`,
              "--rot": `${p.rot}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Starburst shown where the target was hit. */
export function Burst({ x, y, size }: { x: number; y: number; size: number }) {
  const rays = Array.from({ length: 10 }, (_, i) => i);
  return (
    <svg
      className="burst"
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: size * 2.2, height: size * 2.2 }}
      viewBox="-50 -50 100 100"
      aria-hidden
    >
      <circle className="ray" r="30" fill="none" stroke="#ffd23f" strokeWidth="6" />
      {rays.map((i) => (
        <g key={i} transform={`rotate(${i * 36})`}>
          <polygon
            className="ray"
            points="0,-20 5,-44 -5,-44"
            fill={i % 2 ? "#ff4f6d" : "#ffd23f"}
            stroke="#2a1650"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </g>
      ))}
    </svg>
  );
}

/** Funny paint splat for a missed tap. */
export function Splat({ x, y, hue, size }: { x: number; y: number; hue: number; size: number }) {
  return (
    <svg
      className="splat"
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: size, height: size }}
      viewBox="0 0 60 60"
      aria-hidden
    >
      <path
        d="M30 4c4 0 5 7 9 8s9-3 11 2-4 8-3 12 8 6 5 11-9 1-11 5 0 10-6 10-6-7-10-9-10 2-12-3 5-8 4-12-9-6-6-11 9-1 11-5 3-8 8-8z"
        fill={`hsl(${hue} 90% 60%)`}
        stroke="#2a1650"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="27" r="3.2" fill="#2a1650" />
      <circle cx="37" cy="27" r="3.2" fill="#2a1650" />
      <path d="M23 38q7-5 14 0" fill="none" stroke="#2a1650" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
