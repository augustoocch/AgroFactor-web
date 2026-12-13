"use client";

import { RiesgoChip } from "@/components/RiesgoChip";
import { useEstadoEvaluacion, useEvaluarLote } from "@/lib/hooks";

interface Props {
  loteId: string;
  /** Puntaje de la ultima evaluacion; si falta, el lote todavia no tiene. */
  score: number | undefined;
}

/**
 * Lo que se muestra del riesgo de un lote en una lista: el chip si ya hay evaluacion, y si no,
 * en que anda el calculo. "Sin evaluar" queda solo para cuando nadie lo pidio todavia.
 */
export function EstadoRiesgoLote({ loteId, score }: Props) {
  const evaluacion = useEstadoEvaluacion(loteId);
  const evaluar = useEvaluarLote();

  if (score !== undefined) return <RiesgoChip score={score} />;

  return (
    <span aria-live="polite" className="text-xs text-ink-500">
      {evaluacion.estado === "calculando" && "Calculando…"}
      {evaluacion.estado === "ninguno" && "Sin evaluar"}
      {evaluacion.estado === "error" && (
        <>
          <span className="text-risk-alto">{evaluacion.mensaje}</span>{" "}
          <button
            type="button"
            onClick={() => evaluar.mutate(loteId)}
            disabled={evaluar.isPending}
            className="font-medium text-brand-700 underline underline-offset-[3px] hover:text-brand-600 disabled:opacity-50"
          >
            Reintentar
          </button>
        </>
      )}
    </span>
  );
}
