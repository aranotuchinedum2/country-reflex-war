const BUNTING = ["#ff4f6d", "#ffd23f", "#19c3a6", "#8b5cf6", "#ff9f1c", "#3fb8ff"];

function Bunting({ y, count, flip = false }: { y: number; count: number; flip?: boolean }) {
  const flags = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const x = t * 1200;
    const sag = 4 * t * (1 - t) * 46; // parabola
    return { x, y: y + sag + (flip ? 0 : 0), c: BUNTING[i % BUNTING.length], key: i };
  });
  return (
    <g className="bunting-sway">
      <path
        d={`M0 ${y} Q600 ${y + 92} 1200 ${y}`}
        fill="none"
        stroke="#2a1650"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {flags.map((f) => (
        <polygon
          key={f.key}
          points={`${f.x - 22},${f.y} ${f.x + 22},${f.y} ${f.x},${f.y + 46}`}
          fill={f.c}
          stroke="#2a1650"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      ))}
    </g>
  );
}

export function Background() {
  return (
    <div className="scene" aria-hidden>
      {/* subtle world map */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1000 500"
        preserveAspectRatio="xMidYMid slice"
        style={{ opacity: 0.2 }}
      >
        <defs>
          <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="4.5" cy="4.5" r="2.6" fill="#fff" />
          </pattern>
        </defs>
        <g fill="url(#dots)" stroke="#fff" strokeWidth="2" strokeLinejoin="round">
          <path d="M120 90 L230 70 L300 100 L290 160 L250 200 L235 250 L190 220 L140 170Z" />
          <path d="M335 50 L400 45 L392 100 L352 105Z" />
          <path d="M250 270 L320 280 L342 340 L300 440 L270 400 L255 330Z" />
          <path d="M460 100 L540 90 L562 140 L500 160 L465 140Z" />
          <path d="M470 175 L560 170 L600 250 L560 360 L520 370 L490 290 L460 220Z" />
          <path d="M565 80 L760 70 L880 120 L860 200 L780 260 L705 235 L640 190 L582 150Z" />
          <path d="M785 330 L880 330 L892 400 L812 412Z" />
        </g>
      </svg>

      {/* clouds */}
      <div className="cloud" style={{ top: "11%", left: 0, width: 150, height: 40, animationDuration: "70s" }} />
      <div className="cloud" style={{ top: "26%", left: 0, width: 110, height: 30, animationDuration: "95s", animationDelay: "-40s" }} />
      <div className="cloud" style={{ top: "6%", left: 0, width: 190, height: 48, animationDuration: "120s", animationDelay: "-80s" }} />
      <div className="cloud" style={{ top: "40%", left: 0, width: 130, height: 34, animationDuration: "85s", animationDelay: "-20s" }} />

      {/* bunting */}
      <svg className="absolute left-0 top-0 h-24 w-full sm:h-32" viewBox="0 0 1200 140" preserveAspectRatio="none">
        <Bunting y={6} count={16} />
      </svg>

      {/* fairground */}
      <svg
        className="absolute bottom-0 left-0 w-full"
        style={{ height: "30%", minHeight: 150 }}
        viewBox="0 0 1200 300"
        preserveAspectRatio="xMidYMax slice"
      >
        <g opacity="0.95">
          {/* ferris wheel */}
          <g transform="translate(930 120)">
            <path d="M0 0 L-60 170 M0 0 L60 170" stroke="#2a1650" strokeWidth="8" strokeLinecap="round" />
            <g className="wheel" style={{ transformBox: "fill-box" }}>
              <circle r="100" fill="none" stroke="#2a1650" strokeWidth="7" />
              <circle r="100" fill="none" stroke="#ffd23f" strokeWidth="3" />
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2;
                const x = Math.cos(a) * 100;
                const y = Math.sin(a) * 100;
                return (
                  <g key={i}>
                    <line x1="0" y1="0" x2={x} y2={y} stroke="#2a1650" strokeWidth="4" />
                    <circle cx={x} cy={y} r="13" fill={BUNTING[i % BUNTING.length]} stroke="#2a1650" strokeWidth="4" />
                  </g>
                );
              })}
            </g>
            <circle r="9" fill="#ffd23f" stroke="#2a1650" strokeWidth="4" />
          </g>
          {/* striped tents */}
          {[
            { x: 90, w: 190, c: "#ff4f6d" },
            { x: 330, w: 150, c: "#19c3a6" },
            { x: 560, w: 210, c: "#8b5cf6" },
          ].map((t) => (
            <g key={t.x} transform={`translate(${t.x} 150)`}>
              <polygon points={`${t.w / 2},-30 0,50 ${t.w},50`} fill={t.c} stroke="#2a1650" strokeWidth="5" strokeLinejoin="round" />
              <polygon points={`${t.w / 2},-30 ${t.w * 0.32},50 ${t.w * 0.5},50`} fill="#fff" opacity="0.85" />
              <polygon points={`${t.w / 2},-30 ${t.w * 0.68},50 ${t.w * 0.86},50`} fill="#fff" opacity="0.85" />
              <rect x="0" y="50" width={t.w} height="90" fill="#fff3c4" stroke="#2a1650" strokeWidth="5" />
              <rect x={t.w * 0.38} y="78" width={t.w * 0.24} height="62" rx="6" fill={t.c} stroke="#2a1650" strokeWidth="4" />
              <circle cx={t.w / 2} cy="-34" r="8" fill="#ffd23f" stroke="#2a1650" strokeWidth="4" />
            </g>
          ))}
        </g>
        <path d="M0 250 Q300 215 600 245 T1200 235 L1200 300 L0 300Z" fill="#7ee08a" stroke="#2a1650" strokeWidth="5" />
        <path d="M0 280 Q400 255 800 280 T1200 270 L1200 300 L0 300Z" fill="#5acb73" />
      </svg>
    </div>
  );
}
