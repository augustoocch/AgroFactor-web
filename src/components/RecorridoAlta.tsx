"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { boton } from "@/lib/estilos";
import { useHayRiesgoCalculandose } from "@/lib/hooks";
import { rutaDe } from "@/lib/navegacion";

const PASOS = [
  { numero: 2, etiqueta: "Lote" },
  { numero: 3, etiqueta: "Activos" },
  { numero: 4, etiqueta: "Listo" },
] as const;

interface Props {
  establecimientoId: string;
  /** 2 = dibujar el lote, 3 = ubicar activos. */
  paso: 2 | 3;
  /** Ya hay algo cargado en este paso (un lote o un activo): se ofrece seguir en vez de saltar. */
  puedeAvanzar: boolean;
}

/**
 * Cinta de las primeras pantallas despues de crear el establecimiento. Solo aparece con `?alta=1`
 * (el alta la agrega al redirigir): quien vuelve a Lotes o Activos mas adelante no la ve.
 * El destino de cada boton sale del id del establecimiento, nunca de la URL.
 */
export function RecorridoAlta({ establecimientoId, paso, puedeAvanzar }: Props) {
  const enAlta = useSearchParams().get("alta") === "1";
  const calculando = useHayRiesgoCalculandose();
  if (!enAlta) return null;

  const panorama = rutaDe(encodeURIComponent(establecimientoId), "");
  const activos = `${rutaDe(encodeURIComponent(establecimientoId), "activos")}?alta=1`;

  return (
    <nav aria-label="Primeros pasos" className="mb-6 rounded-xl border border-brand-200 bg-brand-100/40 px-4 py-3">
      <p className="text-sm font-medium text-ink-950">Paso {paso} de 4</p>
      <ol className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {PASOS.map((p) => (
          <li
            key={p.numero}
            aria-current={p.numero === paso ? "step" : undefined}
            className={p.numero === paso ? "font-medium text-brand-700" : "text-ink-600"}
          >
            {p.numero}: {p.etiqueta}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {paso === 2 && (
          <>
            {puedeAvanzar ? (
              <Link href={activos} className={boton.primario}>
                Seguir con los activos
              </Link>
            ) : (
              <p className="text-sm text-ink-700">Dibujá tu primer lote en el mapa para seguir.</p>
            )}
            <Link href={panorama} className={boton.sutil}>
              Saltar por ahora
            </Link>
          </>
        )}
        {paso === 3 && (
          <Link href={panorama} className={puedeAvanzar ? boton.primario : boton.sutil}>
            {puedeAvanzar ? "Ver mi campo" : "Saltar por ahora"}
          </Link>
        )}
        <span aria-live="polite" className="text-sm text-ink-600">
          {calculando && "Calculando el riesgo de tu lote…"}
        </span>
      </div>
    </nav>
  );
}
