import { queryOptions, useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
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

/**
 * Ultima evaluacion de riesgo por lote, para pintar el mapa. Un lote sin evaluacion todavia no
 * rompe la vista. `cargando` distingue "todavia no llego" de "no tiene evaluacion".
 */
export function useScoresRiesgoConEstado(lotes: Lote[]) {
  const resultados = useQueries({
    queries: lotes.map((lote) => ({
      queryKey: ["evaluacion-riesgo", lote.id, "ultima"],
      queryFn: () => api.get<EvaluacionRiesgo>(`/lotes/${lote.id}/evaluaciones-riesgo/ultima`),
      retry: false,
      throwOnError: false,
    })),
  });

  const scorePorLote: Record<string, number> = {};
  lotes.forEach((lote, i) => {
    const data = resultados[i]?.data;
    if (data) scorePorLote[lote.id] = data.scoreSusceptibilidad;
  });
  return { scorePorLote, cargando: resultados.some((r) => r.isPending) };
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
