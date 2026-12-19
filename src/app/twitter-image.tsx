import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#123c2b", color: "#fff8e7", fontFamily: "Arial", padding: "64px 72px", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -70, top: -70, width: 300, height: 300, borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 225, height: 225, borderRadius: "50%", background: "#ff4757", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 145, height: 145, borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#ffd23f" }} />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", zIndex: 1 }}>
          <div style={{ fontSize: 118, fontWeight: 900, lineHeight: 0.98, letterSpacing: -4 }}>Which country</div>
          <div style={{ fontSize: 118, fontWeight: 900, lineHeight: 0.98, letterSpacing: -4 }}>is fastest?</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 34, zIndex: 1 }}>
          <div style={{ fontSize: 64, letterSpacing: 10 }}>🇳🇬 🇧🇷 🇮🇳 🇺🇸 🇯🇵 🇩🇪 🇿🇦 🇲🇽 🇮🇩 🇫🇷</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 36, fontWeight: 800 }}>
            <div>Five rounds against a random stranger</div>
            <div style={{ color: "#ffd23f" }}>country-reflex-war.onrender.com</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
