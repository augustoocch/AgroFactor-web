import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícono para la pantalla de inicio del celular: la marca sobre el fondo papel. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f4f1ec",
        }}
      >
        <svg width="132" height="132" viewBox="0 0 32 32" fill="none">
          <path d="M2 22c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#0a5f75" strokeWidth="2" strokeLinecap="round" />
          <path d="M2 16c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#0a5f75" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <path d="M2 10c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#d26c28" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
        </svg>
      </div>
    ),
    size,
  );
}
