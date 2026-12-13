import { useQuery } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/api";
import { puede } from "@/lib/permisos";
import type {
  Activo,
  CultivoImplantado,
  Establecimiento,
  InformeElegibilidad,
  InformeImpactoEconomico,
  PlanAccion,
  Reporte,
} from "@/lib/types";

export type EstadoPaso = "hecho" | "pendiente" | "bloqueado";

export interface PasoInforme {
  clave: "danos" | "borrador" | "confirmar" | "datos" | "informe";
  etiqueta: string;
  /** Segmento de la ruta del establecimiento donde se hace el paso. */
  segmento: string;
  estado: EstadoPaso;
  detalle: string;
}

export interface RequisitoInforme {
  clave: "agua" | "plan" | "cuit" | "renspa";
  /** Cuando se cumple: "Hubo agua sobre tus lotes". */
  textoOk: string;
  /** Cuando falta: "Falta el CUIT". */
  textoFalta: string;
  /** Lo que se dice junto al boton apagado cuando este requisito lo frena: "Falta: plan de acción". */
  resumenFalta: string;
  ok: boolean;
  /** Si es true, sin esto el informe no se puede generar (lo corta el servidor). */
  bloquea: boolean;
  /** Segmento donde se resuelve; null si no hay nada para hacer ahi o la persona no puede editar. */
  segmento: string | null;
  textoEnlace: string | null;
  /** La consulta fallo (no es que falte el dato): se ofrece reintentar en vez de un enlace. */
  reintentable: boolean;
}

export interface DatosPasos {
  danoDeclarado: boolean;
  hayBorrador: boolean;
  confirmado: boolean;
  tieneCuit: boolean;
  tieneRenspa: boolean;
  hayInformeEmitido: boolean;
  hayAgua: boolean;
  hayPlan: boolean;
  /** No se pudo consultar el plan (error distinto de "no hay plan"): no se sabe si existe. */
  planConsultaFallo: boolean;
  puedeEditar: boolean;
}

/** Los cinco pasos del camino desde el evento hasta el informe. Uno queda bloqueado si el anterior sigue pendiente (salvo los datos del productor, que el servidor no exige). */
export function calcularPasos(d: DatosPasos): PasoInforme[] {
  const definiciones: {
    paso: Omit<PasoInforme, "estado" | "detalle">;
    hecho: boolean;
    textoHecho: string;
    textoPendiente: string;
    /** El servidor no lo exige: no depende de los pasos anteriores ni frena a los siguientes. */
    independiente?: boolean;
  }[] = [
    {
      paso: { clave: "danos", etiqueta: "Declarar los daños", segmento: "danos" },
      hecho: d.danoDeclarado,
      textoHecho: "Ya declaraste el daño",
      textoPendiente: "Falta declarar cuánto se perdió en algún cultivo o activo",
    },
    {
      paso: { clave: "borrador", etiqueta: "Armar el borrador de cuánto se perdió", segmento: "impacto" },
      hecho: d.hayBorrador,
      textoHecho: "El borrador está armado",
      textoPendiente: "Todavía no hay borrador",
    },
    {
      paso: { clave: "confirmar", etiqueta: "Confirmar los montos", segmento: "impacto" },
      hecho: d.confirmado,
      textoHecho: "Los montos están confirmados",
      textoPendiente: "Falta completar y confirmar los montos",
    },
    {
      paso: { clave: "datos", etiqueta: "Cargar el CUIT y el RENSPA", segmento: "ajustes" },
      hecho: d.tieneCuit && d.tieneRenspa,
      textoHecho: "Los datos del productor están cargados",
      textoPendiente: "Faltan datos del productor",
      independiente: true,
    },
    {
      paso: { clave: "informe", etiqueta: "Generar el informe", segmento: "informes" },
      hecho: d.hayInformeEmitido,
      textoHecho: "El informe ya se generó",
      textoPendiente: "Todavía no generaste el informe",
    },
  ];

  let anteriorPendiente = false;
  return definiciones.map(({ paso, hecho, textoHecho, textoPendiente, independiente }) => {
    const estado: EstadoPaso = hecho ? "hecho" : anteriorPendiente && !independiente ? "bloqueado" : "pendiente";
    if (!hecho && !independiente) anteriorPendiente = true;
    return { ...paso, estado, detalle: hecho ? textoHecho : textoPendiente };
  });
}

/** Lo que el informe de emergencia necesita. Solo el agua y el plan los exige el servidor. */
export function calcularRequisitos(d: DatosPasos): RequisitoInforme[] {
  const enlaceFiscal = d.puedeEditar ? { segmento: "ajustes", textoEnlace: "Cargarlo en Datos y acceso" } : { segmento: null, textoEnlace: null };
  const plan: Pick<RequisitoInforme, "textoFalta" | "resumenFalta" | "segmento" | "textoEnlace" | "reintentable"> = d.planConsultaFallo
    ? {
        textoFalta: "No pudimos consultar el plan de acción",
        resumenFalta: "No pudimos consultar el plan de acción",
        segmento: null,
        textoEnlace: "Reintentar",
        reintentable: true,
      }
    : {
        textoFalta: "Falta armar el plan de acción",
        resumenFalta: "Falta: plan de acción",
        segmento: "plan-accion",
        textoEnlace: "Armarlo",
        reintentable: false,
      };
  return [
    {
      clave: "agua",
      textoOk: "El sistema registró agua sobre tus lotes",
      textoFalta: "El sistema no registró agua sobre tus lotes",
      resumenFalta: "Falta: agua registrada",
      ok: d.hayAgua,
      bloquea: true,
      segmento: null,
      textoEnlace: null,
      reintentable: false,
    },
    {
      clave: "plan",
      textoOk: "Hay un plan de acción armado",
      ...plan,
      ok: d.hayPlan,
      bloquea: true,
    },
    {
      clave: "cuit",
      textoOk: "El CUIT está cargado",
      textoFalta: "Falta el CUIT",
      resumenFalta: "Falta: CUIT",
      reintentable: false,
      ok: d.tieneCuit,
      bloquea: false,
      ...enlaceFiscal,
    },
    {
      clave: "renspa",
      textoOk: "El RENSPA está cargado",
      textoFalta: "Falta el RENSPA",
      resumenFalta: "Falta: RENSPA",
      reintentable: false,
      ok: d.tieneRenspa,
      bloquea: false,
      ...enlaceFiscal,
    },
  ];
}

/** El primer requisito que impide generar el informe, o null si se puede. */
export function primerBloqueante(requisitos: RequisitoInforme[]): RequisitoInforme | null {
  return requisitos.find((r) => r.bloquea && !r.ok) ?? null;
}

export interface PasosInforme {
  pasos: PasoInforme[];
  requisitos: RequisitoInforme[];
  /** Por que el sistema no registro agua; solo cuando el servidor dice que no se puede generar. */
  motivoSinAgua: string | null;
  /** Vuelve a consultar el plan despues de un error. */
  reintentarPlan: () => void;
}

/**
 * Pasos y requisitos del informe de un campo. Usa las mismas claves de consulta que las pantallas
 * del camino (daños, impacto, plan, informes), asi que comparte cache y no pide nada de mas.
 * Devuelve null mientras llegan los datos, para no mostrar "pendiente" por un instante.
 */
export function usePasosInforme(establecimientoId: string): PasosInforme | null {
  const establecimiento = useQuery({
    queryKey: ["establecimiento", establecimientoId],
    queryFn: () => api.get<Establecimiento>(`/establecimientos/${establecimientoId}`),
  });
  const activos = useQuery({
    queryKey: ["activos", establecimientoId],
    queryFn: () => api.get<Activo[]>(`/establecimientos/${establecimientoId}/activos`),
  });
  const cultivos = useQuery({
    queryKey: ["cultivos", establecimientoId],
    queryFn: () => api.get<CultivoImplantado[]>(`/establecimientos/${establecimientoId}/cultivos`),
  });
  const impacto = useQuery({
    queryKey: ["impacto-economico", establecimientoId],
    queryFn: () => api.get<InformeImpactoEconomico>(`/establecimientos/${establecimientoId}/impacto-economico/ultimo`),
    retry: false,
  });
  const plan = useQuery({
    queryKey: ["plan-accion", establecimientoId],
    queryFn: () => api.get<PlanAccion>(`/establecimientos/${establecimientoId}/planes-accion/ultimo`),
    retry: false,
  });
  const reportes = useQuery({
    queryKey: ["reportes", establecimientoId],
    queryFn: () => api.get<Reporte[]>(`/establecimientos/${establecimientoId}/reportes`),
  });
  const elegibilidad = useQuery({
    queryKey: ["reportes", establecimientoId, "elegibilidad"],
    queryFn: () =>
      api.get<InformeElegibilidad>(`/establecimientos/${establecimientoId}/reportes/emergencia-agropecuaria/elegibilidad`),
  });

  const cargando = [establecimiento, activos, cultivos, impacto, plan, reportes, elegibilidad].some((q) => q.isPending);
  if (cargando || !establecimiento.data) return null;

  const datos: DatosPasos = {
    danoDeclarado:
      (activos.data ?? []).some((a) => a.porcentajeDanoDeclarado != null) ||
      (cultivos.data ?? []).some((c) => c.porcentajeDanoDeclarado != null),
    hayBorrador: impacto.data != null,
    confirmado: impacto.data?.estado === "CONFIRMADO",
    tieneCuit: Boolean(establecimiento.data.cuit),
    tieneRenspa: Boolean(establecimiento.data.renspa),
    hayInformeEmitido: (reportes.data ?? []).some((r) => r.tipo === "EMERGENCIA_AGROPECUARIA"),
    hayAgua: elegibilidad.data?.puedeGenerar === true,
    hayPlan: plan.data != null,
    planConsultaFallo: plan.isError && !esPlanInexistente(plan.error),
    puedeEditar: puede(establecimiento.data.miAcceso, "operar"),
  };
  return {
    pasos: calcularPasos(datos),
    requisitos: calcularRequisitos(datos),
    motivoSinAgua: elegibilidad.data?.puedeGenerar === false ? elegibilidad.data.motivo : null,
    reintentarPlan: () => void plan.refetch(),
  };
}

/** El servidor contesta 404 cuando todavia no se armo ningun plan: eso no es un error de consulta. */
function esPlanInexistente(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
