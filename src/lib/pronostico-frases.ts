import { diaLargo } from "./panorama";
import type { DiaAnalizado, ParametrosHidrologicos, PasoSimulacion } from "./types";

/**
 * El pronostico y el simulador en palabras del productor. Son funciones puras para que la tarjeta
 * del dia, el detalle y el resultado del simulador salgan de una sola cuenta: un mismo numero
 * redondeado de dos maneras (1,5 mm aca y 2 mm alla) hace pensar que algo esta roto.
 */

export type NivelDelDia = "alto" | "medio" | "bajo" | "sin";

export const ETIQUETA_NIVEL: Record<NivelDelDia, string> = {
  alto: "Agua alta",
  medio: "Agua media",
  bajo: "Poca agua",
  sin: "Sin agua",
};

/**
 * Estado del suelo en palabras. El metodo del numero de curva lo nombra I, II y III, pero esos
 * numeros romanos no le dicen nada a nadie que no conozca el metodo, y son justo el dato que
 * explica por que la misma lluvia un dia anega y otro no.
 */
export const SUELO_EN_PALABRAS: Record<string, string> = {
  I: "seco",
  II: "con humedad media",
  III: "saturado",
};

/** Milimetros con un solo redondeo (0 decimales). Menos de 1 mm no se muestra como "0 mm". */
export function mmDelDia(mm: number): string {
  if (mm > 0 && mm < 1) return "menos de 1 mm";
  return `${Math.round(mm)} mm`;
}

/**
 * Nivel segun la lamina que el modelo predice, no segun los mm que caen: 40 mm sobre suelo
 * saturado anegan y sobre suelo seco infiltran.
 */
export function nivelDelDia(dia: Pick<DiaAnalizado, "laminaMaximaMm">): NivelDelDia {
  if (dia.laminaMaximaMm >= 100) return "alto";
  if (dia.laminaMaximaMm >= 30) return "medio";
  if (dia.laminaMaximaMm > 0) return "bajo";
  return "sin";
}

/** Cuanta agua quedaria en superficie, en la unidad en que se lee facil. */
export function aguaDelDia(dia: Pick<DiaAnalizado, "laminaMaximaMm">): string {
  if (dia.laminaMaximaMm <= 0) return "no queda";
  if (dia.laminaMaximaMm < 10) return mmDelDia(dia.laminaMaximaMm);
  return `${Math.round(dia.laminaMaximaMm / 10)} cm`;
}

export function probabilidadEnPalabras(pct: number): string {
  if (pct >= 70) return "muy probable";
  if (pct >= 40) return "probable";
  return "poco probable";
}

type DiaParaFrase = Pick<
  DiaAnalizado,
  "fecha" | "precipitacionMm" | "probabilidadLluviaPct" | "condicionHumedadAntecedente" | "laminaMaximaMm"
>;

/** "miércoles 9 · 37 mm (muy probable) · el suelo llega húmedo · puede quedar agua: hasta 8 cm". */
export function fraseDelDia(dia: DiaParaFrase): string {
  const nombre = diaLargo(dia.fecha);
  if (dia.precipitacionMm <= 0) return `${nombre} · sin lluvia`;
  const prob = dia.probabilidadLluviaPct != null ? ` (${probabilidadEnPalabras(dia.probabilidadLluviaPct)})` : "";
  const suelo = SUELO_EN_PALABRAS[dia.condicionHumedadAntecedente];
  const partes = [nombre, `${mmDelDia(dia.precipitacionMm)}${prob}`];
  if (suelo) partes.push(`el suelo llega ${suelo}`);
  partes.push(dia.laminaMaximaMm > 0 ? `puede quedar agua: hasta ${aguaDelDia(dia)}` : "no queda agua");
  return partes.join(" · ");
}

/** Primer dia de la ventana en que se espera lluvia de verdad (1 mm o mas); null si no hay. */
export function proximoEvento<D extends Pick<DiaAnalizado, "precipitacionMm">>(dias: D[]): D | null {
  return dias.find((d) => d.precipitacionMm >= 1) ?? null;
}

type ParametrosParaFrase = Pick<
  ParametrosHidrologicos,
  "lluviaTotalMm" | "laminaMaximaMm" | "superficieAnegadaPct" | "horaPicoAnegamiento"
>;

/**
 * Resultado del simulador en una frase. La API no devuelve cuantos dias queda el agua, asi que
 * se cuenta lo que si sabemos: en cuantas horas de la ventana simulada hay agua en superficie.
 */
export function fraseResultadoSimulacion(
  params: ParametrosParaFrase,
  pasos: Pick<PasoSimulacion, "hora" | "superficieAnegadaPct">[],
): string {
  const lluvia = mmDelDia(params.lluviaTotalMm);
  if (params.laminaMaximaMm <= 0) return `Con ${lluvia}, el suelo absorbe el agua: no queda agua en superficie.`;
  const conAgua = pasos.filter((p) => p.superficieAnegadaPct > 0).length;
  return (
    `Con ${lluvia}, quedaría hasta ${aguaDelDia(params)} de agua sobre el ${params.superficieAnegadaPct.toFixed(0)}% ` +
    `de la superficie. Hay agua durante ${conAgua} de las ${pasos.length} horas simuladas, y lo más alto es a la hora ${params.horaPicoAnegamiento}.`
  );
}

/**
 * Dia del pronostico con una lluvia parecida (+-20%) a la elegida pero otra cantidad de agua en
 * superficie. Ese caso se explica solo: el pronostico parte de la humedad real del suelo de hoy y
 * el simulador de la que elige el usuario. Null si no hay nada que aclarar.
 */
export function avisoDiferenciaPronostico<D extends Pick<DiaAnalizado, "precipitacionMm" | "laminaMaximaMm">>(
  dias: D[],
  lluviaElegidaMm: number,
  laminaSimuladaMm: number,
): D | null {
  const cmSimulados = Math.round(laminaSimuladaMm / 10);
  return (
    dias.find(
      (d) =>
        d.precipitacionMm >= 1 &&
        Math.abs(d.precipitacionMm - lluviaElegidaMm) <= lluviaElegidaMm * 0.2 &&
        Math.round(d.laminaMaximaMm / 10) !== cmSimulados,
    ) ?? null
  );
}
