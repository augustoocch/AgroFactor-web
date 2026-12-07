"use client";

/** El texto es fijo a propósito: el mensaje del error puede traer detalles internos del servidor. */
export default function ErrorEstablecimiento({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="rounded-2xl border border-risk-alto bg-risk-alto-bg p-6 text-center">
      <p className="font-display text-lg font-medium text-risk-alto">No se pudo cargar esta sección</p>
      <p className="mt-1 text-sm text-ink-700">Ocurrió un error inesperado. Probá de nuevo en un momento.</p>
      <button
        onClick={() => retry()}
        className="mt-4 rounded-full bg-risk-alto px-4 py-2 text-sm font-medium text-paper-50"
      >
        Reintentar
      </button>
    </div>
  );
}
