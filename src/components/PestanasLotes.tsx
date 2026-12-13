import Link from "next/link";
import { rutaDe } from "@/lib/navegacion";

const PESTANAS = [
  { clave: "lotes", etiqueta: "Lotes", segmento: "lotes" },
  { clave: "historia", etiqueta: "Historia", segmento: "evento-2025" },
] as const;

/** Pestañas de "Mi campo > Lotes": los lotes y la historia de agua del campo. */
export function PestanasLotes({
  establecimientoId,
  activa,
}: {
  establecimientoId: string;
  activa: (typeof PESTANAS)[number]["clave"];
}) {
  return (
    <nav aria-label="Lotes e historia" className="-mt-2 mb-6 flex gap-6 border-b border-paper-300">
      {PESTANAS.map((p) => {
        const esActiva = p.clave === activa;
        return (
          <Link
            key={p.clave}
            href={rutaDe(establecimientoId, p.segmento)}
            aria-current={esActiva ? "page" : undefined}
            className={`-mb-px border-b-2 pb-3 text-sm font-medium transition-colors ${
              esActiva ? "border-brand-700 text-brand-700" : "border-transparent text-ink-600 hover:text-ink-950"
            }`}
          >
            {p.etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}
