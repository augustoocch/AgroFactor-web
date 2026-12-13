"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Una linea de aclaracion que aparece al pasar el mouse, al tabular o al tocar un dato.
 *
 * Existe en vez de `title=""` porque el tooltip nativo tarda cerca de un segundo en aparecer, no
 * se puede leer con el teclado y no existe en el celular: para un dato que sin la aclaracion no
 * se entiende, eso equivale a no tenerla. Es para UNA linea, dos como maximo; si hace falta mas,
 * el dato necesita otra cosa que un tooltip.
 *
 * El grupo va nombrado (`group/tip`): con `group` a secas, cualquier tarjeta ancestro que ya use
 * `group` -hay varias- abriria el globo al pasar el mouse por cualquier parte de esa tarjeta.
 *
 * Un boton deshabilitado no recibe foco ni toque: por eso el disparador es siempre un `span`
 * propio que envuelve al hijo, y el boton deshabilitado deja pasar el toque hacia el `span`.
 */
export function Tooltip({
  texto,
  posicion = "abajo",
  subrayado = true,
  alineacion = "izquierda",
  enfocable = true,
  children,
}: {
  /** Sin texto no hay nada que aclarar y se muestra el hijo tal cual. */
  texto?: string;
  /** Por defecto abajo: la mayoria de estos datos viven en paneles con scroll, donde un globo
      que sale para arriba en la primera fila queda cortado. */
  posicion?: "arriba" | "abajo";
  /** El punteado marca que hay algo que leer. Sobra cuando el disparador ya es un chip o un
      icono con forma propia. */
  subrayado?: boolean;
  /** Hacia donde se extiende el globo: a la derecha cuando el disparador esta pegado al borde derecho. */
  alineacion?: "izquierda" | "derecha";
  /** Falso cuando el hijo ya es un control que recibe foco (un boton habilitado): evita un doble
      paso de tabulador y que el toque de la accion abra tambien el globo. */
  enfocable?: boolean;
  children: React.ReactNode;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrarConEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    const cerrarAlTocarAfuera = (e: PointerEvent) => {
      if (e.target instanceof Node && !contenedor.current?.contains(e.target)) setAbierto(false);
    };
    document.addEventListener("keydown", cerrarConEscape);
    document.addEventListener("pointerdown", cerrarAlTocarAfuera);
    return () => {
      document.removeEventListener("keydown", cerrarConEscape);
      document.removeEventListener("pointerdown", cerrarAlTocarAfuera);
    };
  }, [abierto]);

  if (!texto) return <>{children}</>;

  return (
    <span ref={contenedor} className="group/tip relative inline-flex items-center">
      <span
        tabIndex={enfocable ? 0 : undefined}
        aria-describedby={id}
        onClick={enfocable ? () => setAbierto((v) => !v) : undefined}
        className={`cursor-help rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-500 [&>button:disabled]:pointer-events-none ${
          subrayado ? "border-b border-dotted border-ink-400" : ""
        }`}
      >
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none absolute z-30 w-60 rounded-lg bg-ink-950 px-2.5 py-1.5 text-[11px] leading-snug text-paper-50 shadow-lg transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 ${
          abierto ? "opacity-100" : "opacity-0"
        } ${alineacion === "derecha" ? "right-0" : "left-0"} ${
          posicion === "arriba" ? "bottom-full mb-1.5" : "top-full mt-1.5"
        }`}
      >
        {texto}
      </span>
    </span>
  );
}
