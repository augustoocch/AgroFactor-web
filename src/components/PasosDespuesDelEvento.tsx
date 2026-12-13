"use client";

import Link from "next/link";
import { rutaDe } from "@/lib/navegacion";
import { usePasosInforme, type EstadoPaso, type PasoInforme } from "@/lib/pasos-informe";

const MARCA: Record<EstadoPaso, { simbolo: string; texto: string; clase: string }> = {
  hecho: { simbolo: "✔", texto: "Hecho", clase: "bg-risk-bajo-bg text-risk-bajo-ink" },
  pendiente: { simbolo: "○", texto: "Pendiente", clase: "bg-paper-200 text-ink-700" },
  bloqueado: { simbolo: "○", texto: "Todavía no se puede", clase: "bg-paper-100 text-ink-600" },
};

/**
 * Los cinco pasos desde el evento hasta el informe, con cuáles ya están hechos. Cada paso lleva a
 * su pantalla; el actual queda marcado. El estado va en texto además del símbolo, no solo en color.
 */
export function PasosDespuesDelEvento({
  establecimientoId,
  actual,
}: {
  establecimientoId: string;
  /** La pantalla donde se está: "impacto" marca el borrador o la confirmación, el que siga sin hacerse. */
  actual: "danos" | "impacto" | "informes";
}) {
  const datos = usePasosInforme(establecimientoId);
  if (!datos) return null;

  return (
    <nav aria-label="Pasos después del evento" className="mb-8 rounded-xl border border-paper-300 bg-paper-50 px-5 py-4">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-600">Del evento al informe</p>
      <ol className="mt-3 grid gap-2 md:grid-cols-5">
        {datos.pasos.map((paso, i) => {
          const marca = MARCA[paso.estado];
          const esActual = paso.segmento === actual && (actual !== "impacto" || esPrimeroDeImpacto(datos.pasos, paso));
          return (
            <li key={paso.clave}>
              <Link
                href={rutaDe(establecimientoId, paso.segmento)}
                aria-current={esActual ? "step" : undefined}
                className={`flex h-full flex-col gap-1 rounded-lg border px-3 py-2 text-sm transition-colors hover:border-brand-500 ${
                  esActual ? "border-brand-500 bg-brand-100/60" : "border-paper-300"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${marca.clase}`}>
                    {marca.simbolo}
                  </span>
                  <span className="font-medium text-ink-950">
                    {i + 1}. {paso.etiqueta}
                  </span>
                </span>
                <span className="text-xs text-ink-600">
                  <span className="sr-only">{marca.texto}. </span>
                  {paso.detalle}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** En la pantalla de impacto se marca el primer paso de los dos que se hacen ahí que siga sin hacerse. */
function esPrimeroDeImpacto(pasos: PasoInforme[], paso: PasoInforme): boolean {
  const deImpacto = pasos.filter((p) => p.segmento === "impacto");
  const primeroSinHacer = deImpacto.find((p) => p.estado !== "hecho") ?? deImpacto[deImpacto.length - 1];
  return primeroSinHacer?.clave === paso.clave;
}
