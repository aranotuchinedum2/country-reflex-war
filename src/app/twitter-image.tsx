import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#59c7f2", color: "#2a1650", fontFamily: "Arial", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: -100, right: -100, bottom: -170, height: 300, background: "#2fbf71", borderTop: "8px solid #2a1650", borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 70, zIndex: 1 }}>
          <div style={{ fontSize: 92, fontWeight: 900, color: "white", textShadow: "6px 6px 0 #2a1650", lineHeight: 1 }}>COUNTRY</div>
          <div style={{ fontSize: 92, fontWeight: 900, color: "#ffd23f", textShadow: "6px 6px 0 #2a1650", lineHeight: 1 }}>REFLEX</div>
          <div style={{ fontSize: 92, fontWeight: 900, color: "#ff4f6d", textShadow: "6px 6px 0 #2a1650", lineHeight: 1 }}>WAR</div>
          <div style={{ marginTop: 28, background: "white", border: "6px solid #2a1650", borderRadius: 28, padding: "14px 28px", fontSize: 42, fontWeight: 900 }}>Fastest fingers win!</div>
        </div>
        <div style={{ position: "absolute", right: 80, top: 130, width: 380, height: 380, borderRadius: "50%", background: "white", border: "10px solid #2a1650", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 290, height: 290, borderRadius: "50%", background: "#ff4757", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 190, height: 190, borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 96, height: 96, borderRadius: "50%", background: "#ffd23f", border: "8px solid #2a1650" }} />
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
