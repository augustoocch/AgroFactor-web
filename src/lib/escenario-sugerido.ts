import type { DiaAnalizado } from "./types";

/** Limites de cada control del simulador: tambien acotan los valores sugeridos que vienen de la API. */
export const LIMITES_SIMULACION = {
  lluviaMm: { min: 0, max: 300, paso: 5 },
  horas: { min: 6, max: 72, paso: 6 },
  lluvia5DiasMm: { min: 0, max: 150, paso: 5 },
} as const;

interface Limites {
  min: number;
  max: number;
  paso: number;
}

/** Redondea al paso del control y lo deja dentro de sus limites. */
export function ajustarAlControl(valor: number, { min, max, paso }: Limites): number {
  return Math.min(max, Math.max(min, Math.round(valor / paso) * paso));
}

interface EscenarioBasico {
  escenarioLluviaMm: number;
  horas: number;
  lluvia5DiasMm: number;
}

/**
 * Escenario sugerido a partir del proximo dia con lluvia: la lluvia de ese dia (al menos un paso
 * del control, para no sugerir 0 mm) en la ventana de `base`, y la lluvia previa de ese dia.
 */
export function escenarioSugerido<P extends EscenarioBasico>(
  base: P,
  evento: Pick<DiaAnalizado, "precipitacionMm" | "lluviaPrevia5DiasMm">,
): P {
  return {
    ...base,
    escenarioLluviaMm: ajustarAlControl(evento.precipitacionMm, {
      ...LIMITES_SIMULACION.lluviaMm,
      min: LIMITES_SIMULACION.lluviaMm.paso,
    }),
    lluvia5DiasMm: ajustarAlControl(evento.lluviaPrevia5DiasMm, LIMITES_SIMULACION.lluvia5DiasMm),
  };
}

/** Si lo que esta elegido ya es lo sugerido (en lo que el sugerido decide). */
export function coincideConSugerido(a: EscenarioBasico, sugerido: EscenarioBasico): boolean {
  return (
    a.escenarioLluviaMm === sugerido.escenarioLluviaMm &&
    a.horas === sugerido.horas &&
    a.lluvia5DiasMm === sugerido.lluvia5DiasMm
  );
}
