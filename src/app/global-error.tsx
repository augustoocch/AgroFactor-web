"use client";

import Link from "next/link";

/**
 * Reemplaza al layout raíz cuando este falla: no hay estilos globales ni Providers, así que
 * lleva sus propios estilos en línea y no usa hooks de datos. El texto es fijo (el error puede
 * traer detalles internos).
 */
export default function ErrorGlobal({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#f4f1ec",
          color: "#11171d",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <main style={{ maxWidth: 420, textAlign: "center" }}>
          <svg width="40" height="40" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M2 22c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#0a5f75" strokeWidth="2" strokeLinecap="round" />
            <path d="M2 16c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#0a5f75" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <path d="M2 10c4-3 7-3 10 0s6 3 10 0 6-3 8-1" stroke="#d26c28" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          </svg>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: "16px 0 4px" }}>Algo salió mal</h1>
          <p style={{ fontSize: 14, lineHeight: 1.5, margin: 0, color: "#3b4650" }}>
            No pudimos mostrar la pantalla. Probá de nuevo en un momento.
          </p>
          <div style={{ marginTop: 16, display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
            <Link
              href="/establecimientos"
              style={{
                padding: "8px 16px",
                borderRadius: 999,
                border: "1px solid #d9d3c8",
                background: "#faf8f4",
                color: "#3b4650",
                fontSize: 14,
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              Volver a mis campos
            </Link>
            <button
              onClick={() => retry()}
              style={{
                padding: "8px 16px",
                borderRadius: 999,
                border: "none",
                background: "#a8321f",
                color: "#faf8f4",
                fontSize: 14,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Reintentar
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
