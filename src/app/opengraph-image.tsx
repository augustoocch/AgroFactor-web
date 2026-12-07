import { ImageResponse } from "next/og";

export const alt = "AgroFactor: riesgo de anegamiento por lote";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Vista previa al compartir el link (WhatsApp, redes): solo marca y propuesta, sin datos de nadie. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: "0 96px",
          background: "#f4f1ec",
          color: "#11171d",
        }}
      >
        <svg width="160" height="160" viewBox="0 0 32 32" fill="none">
          <path d="M2 22c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#0a5f75" strokeWidth="2" strokeLinecap="round" />
          <path d="M2 16c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#0a5f75" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <path d="M2 10c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#d26c28" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
        </svg>
        <div style={{ marginTop: 40, fontSize: 96, fontWeight: 600, letterSpacing: -2 }}>AgroFactor</div>
        <div style={{ marginTop: 16, fontSize: 44, color: "#3b4650" }}>Riesgo de anegamiento por lote</div>
      </div>
    ),
    size,
  );
}
