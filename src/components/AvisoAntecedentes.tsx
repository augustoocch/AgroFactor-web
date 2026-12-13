import Link from "next/link";
import { enlace } from "@/lib/estilos";
import { rutaDe } from "@/lib/navegacion";
import type { Lote } from "@/lib/types";

/**
 * El satelite vio agua en lotes que figuran sin antecedentes de anegamiento. No cambia ningun dato:
 * solo pide al productor que revise el antecedente antes de confiar en el riesgo que se muestra.
 */
export function AvisoAntecedentes({ establecimientoId, lotes }: { establecimientoId: string; lotes: Pick<Lote, "id" | "nombre">[] }) {
  if (lotes.length === 0) return null;

  return (
    <div role="note" className="mb-6 rounded-xl border border-risk-medio bg-risk-medio-bg px-5 py-3 text-sm text-ink-900">
      <p>
        {lotes.length === 1
          ? "El satélite vio agua en este lote en 2025. ¿Revisás sus antecedentes?"
          : "El satélite vio agua en estos lotes en 2025. ¿Revisás sus antecedentes?"}
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {lotes.map((l) => (
          <li key={l.id}>
            <Link href={rutaDe(establecimientoId, `lotes/${encodeURIComponent(l.id)}`)} className={enlace}>
              {l.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
