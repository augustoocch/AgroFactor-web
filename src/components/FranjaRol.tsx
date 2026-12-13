import { ItemPermiso } from "@/components/ListasPuedeNoPuede";
import { filasParaMostrar, FRASE_ESTAS_COMO, puede } from "@/lib/permisos";
import type { MiAcceso } from "@/lib/types";

/** Lo que el rol actual puede y no puede hacer, con texto (✔/✘) además del color. */
export function ListaPermisos({ miAcceso }: { miAcceso: MiAcceso | undefined }) {
  return (
    <ul className="space-y-1 text-sm text-ink-800">
      {filasParaMostrar(miAcceso).map(({ texto, accion }) => {
        const permitido = puede(miAcceso, accion);
        return <ItemPermiso key={texto} texto={texto} permitido={permitido} leyenda={permitido ? "podés" : "no podés"} />;
      })}
    </ul>
  );
}

/**
 * Franja fija para quien no es el titular del campo: asesor o administrador (arriendo) tienen que
 * saber dónde están y qué pueden hacer. El propietario no la ve. El control real es del backend.
 */
export function FranjaRol({ miAcceso }: { miAcceso: MiAcceso | undefined }) {
  const frase = miAcceso === "ASESOR" || miAcceso === "ADMINISTRADOR" ? FRASE_ESTAS_COMO[miAcceso] : undefined;
  if (!frase) return null;

  return (
    <div className="sticky top-14 z-20 border-b border-brand-200 bg-brand-100 px-4 py-2 text-sm text-ink-900 sm:px-6 lg:top-0 lg:px-10">
      <details className="mx-auto max-w-[76rem]">
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
          <span className="font-medium">{frase}</span>
          <span className="text-xs text-brand-700 underline underline-offset-2">Qué podés hacer</span>
        </summary>
        <div className="pb-2 pt-3">
          <ListaPermisos miAcceso={miAcceso} />
        </div>
      </details>
    </div>
  );
}
