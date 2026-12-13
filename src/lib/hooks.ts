import { queryOptions, useMutation, useMutationState, useQueries, useQueryClient } from "@tanstack/react-query";
import { api, clasificarError } from "@/lib/api";
import { useToast } from "@/lib/toast-context";
import type { Activo, Coordenada, EvaluacionRiesgo, Lote, PronosticoDiaADia } from "@/lib/types";

/**
 * Pronostico dia a dia. Panorama y Pronostico lo piden con las mismas opciones (clave, pedido y
 * vigencia) para compartir cache: el pronostico se actualiza cada pocas horas y detras hay una
 * corrida hidrologica por dia, asi que no tiene sentido recalcularlo al volver a la pantalla.
 */
function opcionesPronostico(clave: string, ruta: string, dias: number) {
  return queryOptions({
    queryKey: ["pronostico-dia-a-dia", clave, dias],
    queryFn: () => api.get<PronosticoDiaADia>(ruta),
    staleTime: 30 * 60 * 1000,
  });
}

export function opcionesPronosticoCampo(establecimientoId: string, dias: number) {
  return opcionesPronostico(
    establecimientoId,
    `/establecimientos/${establecimientoId}/meteorologia/dia-a-dia?dias=${dias}`,
    dias,
  );
}

export function opcionesPronosticoLote(loteId: string, dias: number) {
  return opcionesPronostico(loteId, `/lotes/${loteId}/pronostico/dia-a-dia?dias=${dias}`, dias);
}

/** Consulta de la ultima evaluacion de un lote. Un lote sin evaluacion todavia no rompe la vista. */
function opcionesUltimaEvaluacion(lote: Lote) {
  return queryOptions({
    queryKey: ["evaluacion-riesgo", lote.id, "ultima"],
    queryFn: () => api.get<EvaluacionRiesgo>(`/lotes/${lote.id}/evaluaciones-riesgo/ultima`),
    retry: false,
    throwOnError: false,
  });
}

/**
 * Ultima evaluacion de riesgo por lote, para pintar el mapa. Un lote sin evaluacion todavia no
 * rompe la vista. `cargando` distingue "todavia no llego" de "no tiene evaluacion".
 */
export function useScoresRiesgoConEstado(lotes: Lote[]) {
  const resultados = useQueries({ queries: lotes.map(opcionesUltimaEvaluacion) });

  const scorePorLote: Record<string, number> = {};
  lotes.forEach((lote, i) => {
    const data = resultados[i]?.data;
    if (data) scorePorLote[lote.id] = data.scoreSusceptibilidad;
  });
  return { scorePorLote, cargando: resultados.some((r) => r.isPending) };
}

/**
 * Fecha de la evaluacion de riesgo mas reciente entre los lotes (ISO), o null si ninguno tiene.
 * Comparte cache con `useScoresRiesgoConEstado`: no pide nada de mas.
 */
export function useFechaUltimaEvaluacion(lotes: Lote[]): string | null {
  const resultados = useQueries({ queries: lotes.map(opcionesUltimaEvaluacion) });
  return resultados.reduce<string | null>((masNueva, r) => {
    const fecha = r.data?.fecha;
    if (!fecha) return masNueva;
    return masNueva === null || Date.parse(fecha) > Date.parse(masNueva) ? fecha : masNueva;
  }, null);
}

/** El plan se armo con evaluaciones de riesgo anteriores a la ultima: conviene recalcularlo. */
export function planDesactualizado(fechaPlan: string, fechaUltimaEvaluacion: string | null): boolean {
  return fechaUltimaEvaluacion !== null && Date.parse(fechaUltimaEvaluacion) > Date.parse(fechaPlan);
}

export function useScoresRiesgo(lotes: Lote[]) {
  return useScoresRiesgoConEstado(lotes).scorePorLote;
}

/** Calcula el riesgo de los lotes que todavia no tienen evaluacion y deja el resultado en cache. */
export function useEvaluarPendientes(sinEvaluar: Lote[]) {
  const queryClient = useQueryClient();
  const { notificar } = useToast();
  return useMutation({
    mutationFn: () =>
      Promise.all(sinEvaluar.map((l) => api.post<EvaluacionRiesgo>(`/lotes/${l.id}/evaluaciones-riesgo`))),
    onSuccess: (evaluaciones) => {
      evaluaciones.forEach((e) => queryClient.setQueryData(["evaluacion-riesgo", e.loteId, "ultima"], e));
    },
    onError: (e) => {
      const { tipo, mensaje } = clasificarError(e);
      notificar(tipo, mensaje);
    },
  });
}

/**
 * Calcula el riesgo de un lote y deja el resultado en cache.
 *
 * El resultado se guarda dentro del `mutationFn` y no en `onSuccess` del llamador: el calculo
 * tarda, y el usuario puede cerrar el formulario o cambiar de pantalla antes de que termine. La
 * mutacion sigue viva en el cache y el chip de riesgo aparece solo cuando llega.
 */
export function useEvaluarLote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["evaluar-lote"],
    mutationFn: async (loteId: string) => {
      const evaluacion = await api.post<EvaluacionRiesgo>(`/lotes/${encodeURIComponent(loteId)}/evaluaciones-riesgo`);
      queryClient.setQueryData(["evaluacion-riesgo", loteId, "ultima"], evaluacion);
      return evaluacion;
    },
  });
}

export type EstadoEvaluacion =
  | { estado: "ninguno" }
  | { estado: "calculando" }
  | { estado: "error"; mensaje: string };

/**
 * En que anda el calculo de riesgo de un lote: "ninguno" es que nadie lo pidio (o ya termino bien),
 * y recien ahi corresponde decir "Sin evaluar".
 */
export function useEstadoEvaluacion(loteId: string): EstadoEvaluacion {
  const intentos = useMutationState({
    filters: { mutationKey: ["evaluar-lote"] },
    select: (m) => ({
      loteId: m.state.variables as string | undefined,
      estado: m.state.status,
      error: m.state.error,
    }),
  });
  const ultimo = intentos.filter((i) => i.loteId === loteId).at(-1);
  if (!ultimo) return { estado: "ninguno" };
  if (ultimo.estado === "pending") return { estado: "calculando" };
  if (ultimo.estado === "error") return { estado: "error", mensaje: clasificarError(ultimo.error).mensaje };
  return { estado: "ninguno" };
}

/** Ids de los lotes que estan calculando su riesgo en este momento. */
export function useLotesCalculandose(): string[] {
  return useMutationState({
    filters: { mutationKey: ["evaluar-lote"], status: "pending" },
    select: (m) => m.state.variables as string,
  });
}

/** true mientras algun lote del usuario esta calculando su riesgo. */
export function useHayRiesgoCalculandose(): boolean {
  return useLotesCalculandose().length > 0;
}

/**
 * Reubicar un activo arrastrando su pin en el mapa.
 *
 * El `loteId` que se manda es el que el activo YA tiene: arrastrar ajusta la posicion, nunca
 * reasigna el lote. La FK sale de la pantalla desde la que se cargo el activo, no de donde
 * cayo el marcador -por eso el backend, al no ver cambio de lote, respeta la coordenada tal
 * cual (ver ActivoService.actualizar).
 *
 * Es la primera mutacion optimista del proyecto, y aca hace falta: Leaflet deja el marcador
 * donde el usuario lo solto, asi que sin pisar la cache el pin volveria de un salto a la
 * posicion vieja en cuanto llegue la respuesta. Si el PUT falla, el rollback lo devuelve solo.
 */
export function useReubicarActivo(establecimientoId: string) {
  const queryClient = useQueryClient();
  const { notificar } = useToast();

  return useMutation({
    mutationFn: ({ activo, coordenada }: { activo: Activo; coordenada: Coordenada }) =>
      api.put<Activo>(`/activos/${activo.id}`, {
        loteId: activo.loteAsociadoId,
        nombre: activo.nombre,
        tipo: activo.tipo,
        movilidad: activo.movilidad,
        valorEstimado: activo.valorEstimado,
        ubicacion: coordenada,
      }),

    onMutate: async ({ activo, coordenada }) => {
      await queryClient.cancelQueries({ queryKey: ["activos"] });
      // Una refetch en vuelo que responda despues del optimista lo pisaria con la posicion vieja.
      const previos = queryClient.getQueriesData<Activo[]>({ queryKey: ["activos"] });
      previos.forEach(([clave, lista]) => {
        if (!lista) return;
        queryClient.setQueryData<Activo[]>(
          clave,
          lista.map((a) => (a.id === activo.id ? { ...a, ubicacion: coordenada } : a)),
        );
      });
      return { previos };
    },

    onError: (e, _variables, context) => {
      context?.previos.forEach(([clave, lista]) => queryClient.setQueryData(clave, lista));
      const { tipo, mensaje } = clasificarError(e);
      notificar(tipo, mensaje);
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["activos"] });
      // El activo movido cambia la exposicion del lote, y con ella su priorizacion.
      queryClient.invalidateQueries({ queryKey: ["plan-accion", establecimientoId] });
    },
  });
}
