import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#59c7f2", color: "#2a1650", fontFamily: "Arial", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: -100, right: -100, bottom: -170, height: 300, background: "#2fbf71", borderTop: "8px solid #2a1650", borderRadius: "50%" }} />
        {[
          ["🇳🇬", 52, 42, 58], ["🇧🇷", 250, 26, 48], ["🇯🇵", 470, 48, 54], ["🇫🇷", 690, 30, 46],
          ["🇮🇳", 28, 520, 54], ["🇿🇦", 300, 548, 48], ["🇲🇽", 560, 530, 56], ["🇰🇷", 790, 548, 48],
          ["🇬🇭", 1080, 36, 52], ["🇮🇩", 1110, 520, 56], ["🇩🇪", 850, 66, 44], ["🇯🇲", 120, 300, 42],
        ].map(([flag, left, top, fontSize], i) => (
          <div key={i} style={{ position: "absolute", left: left as number, top: top as number, fontSize: fontSize as number }}>{flag}</div>
        ))}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 70, zIndex: 1 }}>
          <div style={{ fontSize: 96, fontWeight: 900, color: "white", textShadow: "6px 6px 0 #2a1650", lineHeight: 1.02 }}>Which country</div>
          <div style={{ fontSize: 96, fontWeight: 900, color: "#ffd23f", textShadow: "6px 6px 0 #2a1650", lineHeight: 1.02 }}>is fastest?</div>
          <div style={{ marginTop: 34, background: "white", border: "6px solid #2a1650", borderRadius: 28, padding: "14px 28px", fontSize: 38, fontWeight: 900 }}>Five rounds against a random stranger</div>
        </div>
        <div style={{ position: "absolute", right: 64, top: 140, width: 350, height: 350, borderRadius: "50%", background: "white", border: "10px solid #2a1650", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 268, height: 268, borderRadius: "50%", background: "#ff4757", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 176, height: 176, borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 88, height: 88, borderRadius: "50%", background: "#ffd23f", border: "8px solid #2a1650" }} />
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
