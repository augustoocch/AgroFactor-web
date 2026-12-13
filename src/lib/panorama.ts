import type { DiaAnalizado, Lote, LoteReproduccion } from "@/lib/types";

/**
 * Reglas del Panorama: que dice el titular de la semana y que boton principal le toca.
 * Son funciones puras para que el titular y las tarjetas salgan de una sola cuenta y no se contradigan.
 */

export type EstadoPanorama = "sinCampo" | "agua" | "falta" | "calmo" | "sinPronostico";

export const TITULO_REVISANDO = "Revisando los próximos 7 días…";

const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Parseo manual: `new Date("2026-12-09")` es UTC y en Argentina cae un dia antes. */
function fechaLocal(iso: string): Date {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d);
}

function aIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** "2026-12-09" -> "miércoles 9". */
export function diaLargo(iso: string): string {
  const fecha = fechaLocal(iso);
  return `${DIAS_SEMANA[fecha.getDay()]} ${fecha.getDate()}`;
}

function hora(fecha: Date): string {
  return `${String(fecha.getHours()).padStart(2, "0")}:${String(fecha.getMinutes()).padStart(2, "0")}`;
}

/** Momento de un dato en palabras: "hoy 08:10", "ayer 08:10" o "5 dic 08:10". */
export function cuandoFue(momento: string | number, ahora: Date = new Date()): string {
  const fecha = new Date(momento);
  const iso = aIso(fecha);
  if (iso === aIso(ahora)) return `hoy ${hora(fecha)}`;
  const ayer = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 1);
  if (iso === aIso(ayer)) return `ayer ${hora(fecha)}`;
  return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]} ${hora(fecha)}`;
}

function cuandoEs(iso: string, hoy: string): string {
  if (iso === hoy) return "hoy";
  const h = fechaLocal(hoy);
  if (iso === aIso(new Date(h.getFullYear(), h.getMonth(), h.getDate() + 1))) return "mañana";
  return `el ${diaLargo(iso)}`;
}

type DiaPronostico = Pick<DiaAnalizado, "fecha" | "laminaMaximaMm" | "horaPico">;

export interface AlertaResumen {
  loteId: string;
  fecha: string;
  /** Cuando la emitio la vigilancia (ISO, UTC): `horasHastaPico` se mide desde ese momento. */
  generadaEn: string;
  horasHastaPico: number;
}

/**
 * Horas que faltan para el pico mas cercano que todavia no paso, contadas desde `ahora` y no desde
 * que se emitio la alerta. Si el pico ya pasó (o no hay alertas) devuelve null y no se promete tiempo.
 */
export function horasHastaElPico(alertas: AlertaResumen[], ahora: Date = new Date()): number | null {
  const restantes = alertas
    .map((a) => a.horasHastaPico - (ahora.getTime() - new Date(a.generadaEn).getTime()) / 3_600_000)
    .filter((h) => h > 0);
  return restantes.length > 0 ? Math.max(1, Math.round(Math.min(...restantes))) : null;
}

export interface EntradaResumen {
  dias: DiaPronostico[];
  pronosticoOk: boolean;
  alertas: AlertaResumen[];
  lotes: number;
  sinEvaluar: number;
  activos: number;
  /** Fecha de hoy (AAAA-MM-DD); se inyecta para poder probarlo. */
  hoy?: string;
  /** Momento actual; se inyecta para poder probarlo. */
  ahora?: Date;
}

export interface ResumenSemana {
  titulo: string;
  bajada: string;
  estado: EstadoPanorama;
  /** Primer dia (AAAA-MM-DD) con agua prevista, por pronostico o por alerta. */
  primerDia: string | null;
  loteAlertados: number;
}

/**
 * "Hay agua" = lamina mayor a cero en algun dia del pronostico: el mismo criterio con que el
 * pronostico dia a dia dice "no queda". Un lote sin evaluar impide afirmar que no hay agua.
 */
export function resumenSemana(entrada: EntradaResumen): ResumenSemana {
  const { dias, alertas, lotes, sinEvaluar, activos } = entrada;
  const pronosticoOk = entrada.pronosticoOk && dias.length > 0;
  const hoy = entrada.hoy ?? aIso(new Date());
  const loteAlertados = new Set(alertas.map((a) => a.loteId)).size;

  if (lotes === 0) {
    return {
      titulo: "Empecemos por dibujar el campo",
      bajada:
        "Con los lotes dibujados y lo que hay en cada uno, el sistema puede estimar qué se anega, cuánta plata hay en riesgo y qué conviene proteger primero.",
      estado: "sinCampo",
      primerDia: null,
      loteAlertados: 0,
    };
  }

  const diasConAgua = pronosticoOk ? dias.filter((d) => d.laminaMaximaMm > 0).map((d) => d.fecha.slice(0, 10)) : [];
  const fechas = [...diasConAgua, ...alertas.map((a) => a.fecha.slice(0, 10))].sort();
  const primerDia = fechas[0] ?? null;

  if (primerDia) {
    const donde = loteAlertados === 0 ? "tu campo" : loteAlertados === 1 ? "un lote" : `${loteAlertados} lotes`;
    const horas = horasHastaElPico(alertas, entrada.ahora);
    const partes = [
      horas !== null ? `El agua llegaría al punto más alto en unas ${horas} horas.` : "Mirá el pronóstico día a día para ver cuánta agua queda.",
      activos === 0 ? "Cargá lo que hay en cada lote para estimar la plata en riesgo." : "Abajo, qué conviene atender primero.",
    ];
    return {
      titulo: `Agua prevista ${cuandoEs(primerDia, hoy)} en ${donde}`,
      bajada: partes.join(" "),
      estado: "agua",
      primerDia,
      loteAlertados,
    };
  }

  if (!pronosticoOk) {
    return {
      titulo: "No pudimos revisar el pronóstico de los próximos días",
      bajada: "Mientras tanto, así está el riesgo de cada lote.",
      estado: "sinPronostico",
      primerDia: null,
      loteAlertados: 0,
    };
  }

  if (sinEvaluar > 0) {
    const cuales = sinEvaluar === 1 ? "Un lote todavía no tiene" : `${sinEvaluar} lotes todavía no tienen`;
    return {
      titulo: "Falta calcular el riesgo para confirmar que no hay agua",
      bajada: `${cuales} su riesgo calculado, así que todavía no podemos decir que tu campo está tranquilo. Tocá Calcular ahora.`,
      estado: "falta",
      primerDia: null,
      loteAlertados: 0,
    };
  }

  return {
    titulo: `Sin agua prevista en los próximos ${dias.length} días`,
    bajada: "La revisión corre todas las madrugadas sobre el pronóstico real. Mientras tanto, así está el riesgo de cada lote.",
    estado: "calmo",
    primerDia: null,
    loteAlertados: 0,
  };
}

/** Dias que faltan desde `hoy` hasta `iso` (ambos AAAA-MM-DD); 0 si es hoy, nunca negativo. */
export function diasHasta(iso: string, hoy: string = aIso(new Date())): number {
  const ms = fechaLocal(iso).getTime() - fechaLocal(hoy).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

/** Boton principal de la pantalla segun el estado. `segmento: null` = lo resuelve la propia pantalla. */
export function accionPrincipal(estado: EstadoPanorama): { texto: string; segmento: string | null } | null {
  switch (estado) {
    case "sinCampo":
      return null;
    case "agua":
      return { texto: "Ver el plan de acción", segmento: "plan-accion" };
    case "falta":
      return { texto: "Calcular ahora", segmento: null };
    case "calmo":
    case "sinPronostico":
      return { texto: "Ver el pronóstico", segmento: "pronostico" };
  }
}

/** Misma regla en Panorama e Historia: el satelite vio agua en el lote y los antecedentes dicen 0 anios. */
export function contradiceAntecedentes(huboAnegamiento: boolean, antecedentes: number | null | undefined): boolean {
  return huboAnegamiento && (antecedentes ?? 0) === 0;
}

export function lotesContradichos<L extends Pick<Lote, "id" | "antecedentesAnegamientoUltimos10Anios">>(
  lotes: L[],
  satelite: { lotes: Pick<LoteReproduccion, "loteId" | "huboAnegamiento">[] } | null | undefined,
): L[] {
  if (!satelite) return [];
  const conAgua = new Set(satelite.lotes.filter((l) => l.huboAnegamiento).map((l) => l.loteId));
  return lotes.filter((l) => conAgua.has(l.id) && contradiceAntecedentes(true, l.antecedentesAnegamientoUltimos10Anios));
}
