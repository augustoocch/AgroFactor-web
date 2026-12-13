/** Una línea de permiso: la marca ✔/✘ no depende solo del color, y el estado también va en texto para lectores de pantalla. */
export function ItemPermiso({ texto, permitido, leyenda }: { texto: string; permitido: boolean; leyenda: string }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden="true" className={permitido ? "text-brand-700" : "text-ink-600"}>
        {permitido ? "✔" : "✘"}
      </span>
      <span>
        {texto}
        <span className="sr-only">: {leyenda}</span>
      </span>
    </li>
  );
}

/** Dos listas cortas, "lo que va a poder" y "lo que no". */
export function ListasPuedeNoPuede({
  puede,
  noPuede,
  encabezadoPuede,
  encabezadoNoPuede,
}: {
  puede: string[];
  noPuede: string[];
  encabezadoPuede: string;
  encabezadoNoPuede: string;
}) {
  return (
    <div className="mt-2 grid gap-x-6 gap-y-2 text-xs text-ink-800 sm:grid-cols-2">
      <div>
        <p className="font-medium text-ink-950">{encabezadoPuede}</p>
        <ul className="mt-1 space-y-0.5">
          {puede.map((texto) => (
            <ItemPermiso key={texto} texto={texto} permitido leyenda={encabezadoPuede.toLowerCase()} />
          ))}
        </ul>
      </div>
      {noPuede.length > 0 && (
        <div>
          <p className="font-medium text-ink-950">{encabezadoNoPuede}</p>
          <ul className="mt-1 space-y-0.5 text-ink-600">
            {noPuede.map((texto) => (
              <ItemPermiso key={texto} texto={texto} permitido={false} leyenda={encabezadoNoPuede.toLowerCase()} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
