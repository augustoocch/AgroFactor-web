"use client";

import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

/** El texto es fijo a propósito: el mensaje del error puede traer detalles internos del servidor. */
export default function ErrorDePantalla({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-risk-alto bg-risk-alto-bg p-8 text-center">
        <BrandMark className="mx-auto h-9 w-9" />
        <h1 className="mt-4 font-display text-lg font-medium text-risk-alto">Algo salió mal</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-700">
          No pudimos mostrar esta pantalla. Puede ser una interrupción momentánea de la conexión: probá de nuevo en un
          momento.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link
            href="/establecimientos"
            className="rounded-full border border-paper-300 bg-paper-50 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-brand-500 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            Volver a mis campos
          </Link>
          <button
            onClick={() => retry()}
            className="rounded-full bg-risk-alto px-4 py-2 text-sm font-medium text-paper-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-risk-alto"
          >
            Reintentar
          </button>
        </div>
      </div>
    </main>
  );
}
