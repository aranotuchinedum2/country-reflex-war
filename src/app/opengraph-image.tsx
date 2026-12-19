import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", background: "#59c7f2", color: "#2a1650", fontFamily: "Arial", position: "relative", overflow: "hidden", paddingTop: 42 }}>
        <div style={{ position: "absolute", left: -100, right: -100, bottom: -190, height: 300, background: "#2fbf71", borderTop: "8px solid #2a1650", borderRadius: "50%" }} />
        {[
          ["🇳🇬", 70, 190], ["🇺🇸", 150, 300], ["🇬🇧", 70, 420],
          ["🇨🇦", 1050, 190], ["🇧🇷", 970, 300], ["🇯🇵", 1050, 420],
          ["🇮🇳", 180, 500], ["🇲🇽", 940, 500],
        ].map(([flag, left, top], i) => (
          <div key={i} style={{ position: "absolute", left: left as number, top: top as number, fontSize: 56 }}>{flag}</div>
        ))}
        <div style={{ display: "flex", fontSize: 88, fontWeight: 900, color: "white", textShadow: "5px 5px 0 #2a1650", zIndex: 1 }}>
          Which country&nbsp;<span style={{ color: "#ffd23f" }}>is fastest?</span>
        </div>
        <div style={{ marginTop: 26, width: 300, height: 300, borderRadius: "50%", background: "white", border: "10px solid #2a1650", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1 }}>
          <div style={{ width: 228, height: 228, borderRadius: "50%", background: "#ff4757", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 148, height: 148, borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 74, height: 74, borderRadius: "50%", background: "#ffd23f", border: "8px solid #2a1650" }} />
            </div>
          </div>
        </div>
        <div style={{ position: "absolute", left: 250, top: 330, fontSize: 84, zIndex: 2 }}>👉</div>
        <div style={{ position: "absolute", right: 250, top: 330, fontSize: 84, zIndex: 2 }}>👈</div>
        <div style={{ marginTop: 28, background: "white", border: "6px solid #2a1650", borderRadius: 28, padding: "12px 30px", fontSize: 38, fontWeight: 900, zIndex: 1 }}>
          Five duels against a random stranger
        </div>
      </div>
    ),
    size,
  );
}
