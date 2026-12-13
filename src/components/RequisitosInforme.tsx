import Link from "next/link";
import { enlace } from "@/lib/estilos";
import { rutaDe } from "@/lib/navegacion";
import type { RequisitoInforme } from "@/lib/pasos-informe";

/** Lo que el informe necesita, con una marca de cumplido o faltante y el camino para resolver cada faltante. */
export function RequisitosInforme({
  establecimientoId,
  requisitos,
  onReintentar,
}: {
  establecimientoId: string;
  requisitos: RequisitoInforme[];
  /** Vuelve a consultar lo que fallo (el plan). */
  onReintentar: () => void;
}) {
  return (
    <ul className="mt-4 space-y-1.5 text-sm">
      {requisitos.map((r) => (
        <li key={r.clave} className="flex flex-wrap items-baseline gap-x-2">
          <span aria-hidden="true" className={r.ok ? "text-risk-bajo-ink" : "text-clay-600"}>
            {r.ok ? "✔" : "✘"}
          </span>
          <span className={r.ok ? "text-ink-700" : "font-medium text-ink-950"}>{r.ok ? r.textoOk : r.textoFalta}</span>
          {!r.ok && !r.bloquea && <span className="text-xs text-ink-600">(el informe sale igual, con ese dato como &quot;no cargado&quot;)</span>}
          {!r.ok && r.reintentable && r.textoEnlace && (
            <button type="button" onClick={onReintentar} className={enlace}>
              {r.textoEnlace}
            </button>
          )}
          {!r.ok && r.segmento && r.textoEnlace && (
            <Link href={rutaDe(establecimientoId, r.segmento)} className={enlace}>
              {r.textoEnlace}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
