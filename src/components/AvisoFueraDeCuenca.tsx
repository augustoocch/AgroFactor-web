/**
 * El modelo de riesgo esta validado solo en la Cuenca del Salado. Fuera de ella se puede cargar
 * igual: el aviso informa, no bloquea ni cambia ningun dato.
 */
export function AvisoFueraDeCuenca() {
  return (
    <p role="note" className="rounded-lg border border-risk-medio bg-risk-medio-bg px-3 py-2 text-xs text-ink-900">
      Fuera de la Cuenca del Salado los resultados todavía no están validados. Podés cargar igual.
    </p>
  );
}
