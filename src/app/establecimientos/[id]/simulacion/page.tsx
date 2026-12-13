"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { ControlesSimples, type ParametrosSimulacion } from "@/components/ControlesSimulacion";
import { EncabezadoPantalla } from "@/components/EncabezadoPantalla";
import { InfoAside } from "@/components/InfoAside";
import { api } from "@/lib/api";
import { coincideConSugerido, escenarioSugerido } from "@/lib/escenario-sugerido";
import { boton, tarjeta } from "@/lib/estilos";
import { opcionesPronosticoCampo, opcionesPronosticoLote } from "@/lib/hooks";
import { revealVariants } from "@/lib/motion";
import { diaLargo } from "@/lib/panorama";
import {
  avisoDiferenciaPronostico,
  fraseResultadoSimulacion,
  mmDelDia,
  proximoEvento,
} from "@/lib/pronostico-frases";
import type { Activo, Lote, SimulacionInundacion as Simulacion, ZonaSimulada } from "@/lib/types";

const SimulacionInundacion = dynamic(
  () => import("@/components/SimulacionInundacion").then((m) => m.SimulacionInundacion),
  { ssr: false },
);

const PARAMETROS_INICIALES: ParametrosSimulacion = {
  escenarioLluviaMm: 60,
  horas: 24,
  vientoKmh: 12,
  direccionVientoDeg: 180,
  lluvia5DiasMm: 20,
  humedadSueloM3m3: 0.3,
};

const TODO_EL_PREDIO = "__predio__";
/** Hasta aca no se muestra ningun mensaje de espera: una respuesta rapida no necesita explicacion. */
const MS_ANTES_DE_AVISAR_ESPERA = 3000;

/** Verdadero solo si `esperando` lleva mas de `ms` seguido. */
function useTrasDemora(esperando: boolean, ms: number): boolean {
  const [paso, setPaso] = useState(false);
  useEffect(() => {
    if (!esperando) return;
    const temporizador = setTimeout(() => setPaso(true), ms);
    return () => {
      clearTimeout(temporizador);
      setPaso(false);
    };
  }, [esperando, ms]);
  return esperando && paso;
}

/**
 * Simulador: "que pasaria si". Separado del pronostico porque es otra cosa: el pronostico es un
 * dato que el usuario no controla, esto es un escenario que arma el. Mezclados en una pantalla,
 * el resultado de una simulacion se leia como si fuera lo que va a pasar.
 *
 * `?lote=<id>` llega desde la pantalla de un lote y abre el simulador enfocado en ese lote.
 */
export default function SimulacionPage({ params }: PageProps<"/establecimientos/[id]/simulacion">) {
  const { id } = use(params);
  const { data: lotes = [], isPending: cargandoLotes } = useQuery({
    queryKey: ["lotes", id],
    queryFn: () => api.get<Lote[]>(`/establecimientos/${id}/lotes`),
  });

  return (
    <div>
      <EncabezadoPantalla
        segmento="simulacion"
        titulo="Probar una lluvia"
        descripcion="Elegí cuánta lluvia y en cuántas horas, y mirá hora a hora dónde se juntaría el agua. Es un escenario que armás vos, no un pronóstico."
        ayuda={
          <InfoAside titulo="Qué calcula el simulador" etiqueta="Qué tiene en cuenta">
            <p>
              Un balance de agua hora a hora sobre la elevación real del terreno: cuánto llueve, cuánto infiltra según el
              suelo y su humedad previa, y hacia dónde escurre lo que sobra.
            </p>
            <p>
              Incluye el terreno de alrededor, porque el agua que anega un campo muchas veces no cayó sobre él: bajó de
              una loma vecina. El contorno punteado marca dónde termina tu campo.
            </p>
          </InfoAside>
        }
      />
      <SeccionSimulacion establecimientoId={id} lotes={lotes} cargandoLotes={cargandoLotes} />
    </div>
  );
}

function SeccionSimulacion({
  establecimientoId,
  lotes,
  cargandoLotes,
}: {
  establecimientoId: string;
  lotes: Lote[];
  cargandoLotes: boolean;
}) {
  const loteInicial = useSearchParams().get("lote");
  const router = useRouter();
  const [activa, setActiva] = useState(false);
  const [alcanceElegido, setAlcanceLocal] = useState<string>(loteInicial ?? TODO_EL_PREDIO);
  // Un ?lote= no se acepta hasta confirmar que es de este campo: mientras cargan los lotes (o si no
  // esta entre ellos) el alcance es "Todo el predio" y no se pide nada sobre un id ajeno.
  const alcance =
    alcanceElegido !== TODO_EL_PREDIO && (cargandoLotes || !lotes.some((l) => l.id === alcanceElegido))
      ? TODO_EL_PREDIO
      : alcanceElegido;
  // El alcance queda en la URL: se puede volver atras, recargar o compartir el mismo escenario.
  const setAlcance = (nuevo: string) => {
    setAlcanceLocal(nuevo);
    router.replace(nuevo === TODO_EL_PREDIO ? "?" : `?lote=${encodeURIComponent(nuevo)}`, { scroll: false });
  };

  // Mismas opciones que Panorama y Pronostico: comparten cache y no se vuelve a pedir.
  const { data: pronostico } = useQuery(
    alcance === TODO_EL_PREDIO
      ? opcionesPronosticoCampo(establecimientoId, 7)
      : opcionesPronosticoLote(alcance, 7),
  );
  const diasPronostico = pronostico?.disponible ? pronostico.dias : null;
  const evento = diasPronostico ? proximoEvento(diasPronostico) : null;
  const sugerido = useMemo(() => (evento ? escenarioSugerido(PARAMETROS_INICIALES, evento) : null), [evento]);

  // `null` = todavia no toco nada ni pidio el calculo: rige lo sugerido por el pronostico (o los
  // valores iniciales). Al pedir el calculo los valores se congelan: un pronostico que llega tarde
  // o un cambio de lote no puede disparar otra corrida sin que el usuario haga nada.
  const [manual, setManual] = useState<ParametrosSimulacion | null>(null);
  const parametros = manual ?? sugerido ?? PARAMETROS_INICIALES;
  const [parametrosAplicados, setParametrosAplicados] = useState(parametros);
  const iniciarCalculo = () => {
    setManual(parametros);
    setParametrosAplicados(parametros);
    setActiva(true);
  };

  const { data: activos = [] } = useQuery({
    queryKey: ["activos", establecimientoId],
    queryFn: () => api.get<Activo[]>(`/establecimientos/${establecimientoId}/activos`),
    enabled: activa,
  });
  const activosDelAlcance =
    alcance === TODO_EL_PREDIO ? activos : activos.filter((a) => a.loteAsociadoId === alcance);

  useEffect(() => {
    const t = setTimeout(() => setParametrosAplicados(parametros), 350);
    return () => clearTimeout(t);
  }, [parametros]);

  const {
    data: simulacion,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["simulacion-predio", establecimientoId, alcance, parametrosAplicados],
    queryFn: () => {
      const q = new URLSearchParams({
        modo: "real",
        horas: String(parametrosAplicados.horas),
        escenarioLluviaMm: String(parametrosAplicados.escenarioLluviaMm),
        vientoKmh: String(parametrosAplicados.vientoKmh),
        direccionVientoDeg: String(parametrosAplicados.direccionVientoDeg),
        lluvia5DiasMm: String(parametrosAplicados.lluvia5DiasMm),
        humedadSueloM3m3: String(parametrosAplicados.humedadSueloM3m3),
      });
      if (alcance !== TODO_EL_PREDIO) q.set("loteId", alcance);
      return api.get<Simulacion>(`/establecimientos/${establecimientoId}/simulacion?${q}`);
    },
    // Explicita, no automatica: la primera corrida puede tardar bastante.
    enabled: activa,
    placeholderData: keepPreviousData,
    staleTime: 30 * 60 * 1000,
  });

  const esperaLarga = useTrasDemora(activa && !simulacion && isFetching, MS_ANTES_DE_AVISAR_ESPERA);
  const resultado = simulacion?.disponible && simulacion.parametros && simulacion.pasos.length > 0 ? simulacion : null;
  const diaParecido =
    resultado?.parametros && diasPronostico
      ? avisoDiferenciaPronostico(diasPronostico, resultado.parametros.lluviaTotalMm, resultado.parametros.laminaMaximaMm)
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-sm text-ink-600">Simular sobre</span>
        {[{ id: TODO_EL_PREDIO, nombre: "Todo el predio" }, ...lotes].map((opcion) => (
          <button
            key={opcion.id}
            onClick={() => setAlcance(opcion.id)}
            aria-pressed={alcance === opcion.id}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              alcance === opcion.id
                ? "border-clay-500 bg-clay-100 text-clay-600"
                : "border-paper-300 text-ink-600 hover:border-clay-500 hover:text-clay-600"
            }`}
          >
            {opcion.nombre}
          </button>
        ))}
      </div>

      <div className={`${tarjeta} space-y-3 p-4`}>
        <ControlesSimples parametros={parametros} onCambiar={setManual} />
        <p className="text-xs text-ink-600">
          {evento && sugerido ? (
            coincideConSugerido(parametros, sugerido) ? (
              <>
                Sugerido por el pronóstico: {diaLargo(evento.fecha)}, {mmDelDia(sugerido.escenarioLluviaMm)}.{" "}
                {manual === null && (
                  <button onClick={() => setManual(PARAMETROS_INICIALES)} className="font-medium text-brand-700 underline">
                    Usar mis valores
                  </button>
                )}
              </>
            ) : (
              <button onClick={() => setManual(sugerido)} className="font-medium text-brand-700 underline">
                Usar lo sugerido por el pronóstico: {diaLargo(evento.fecha)}, {mmDelDia(sugerido.escenarioLluviaMm)}
              </button>
            )
          ) : diasPronostico ? (
            "No se espera lluvia en los próximos 7 días: elegí vos cuánta lluvia probar."
          ) : (
            "Es un escenario que armás vos, no un pronóstico."
          )}
        </p>
        {!activa && (
          <button onClick={iniciarCalculo} className={boton.primario}>
            Ver qué pasaría
          </button>
        )}
      </div>

      {activa && !simulacion && isFetching && (
        <div className={`${tarjeta} p-6 text-center`} role="status">
          <span className="mx-auto block h-5 w-5 animate-spin rounded-full border-2 border-paper-300 border-t-clay-500" />
          {esperaLarga && (
            <>
              <p className="mt-2 text-sm text-ink-700">Calculando dónde se juntaría el agua…</p>
              <p className="text-xs text-ink-600">Podés seguir usando la app: el resultado queda guardado.</p>
            </>
          )}
        </div>
      )}

      {activa && !simulacion && isError && (
        <div className={`${tarjeta} p-6 text-center`} role="alert">
          <p className="text-sm text-ink-700">No pudimos calcular dónde se juntaría el agua. Probá de nuevo.</p>
          <button onClick={() => refetch()} className={`${boton.secundario} mt-3`}>
            Reintentar
          </button>
        </div>
      )}

      {activa && simulacion && (
        <>
          {resultado?.parametros && (
            <div className={`${tarjeta} p-4`}>
              <p className="max-w-3xl text-[0.95rem] leading-relaxed text-ink-900">
                {fraseResultadoSimulacion(resultado.parametros, resultado.pasos)}
              </p>
              {diaParecido && (
                <p className="mt-2 max-w-3xl text-xs text-ink-600">
                  El pronóstico del {diaLargo(diaParecido.fecha)} ({mmDelDia(diaParecido.precipitacionMm)}) da otra
                  cantidad de agua: el pronóstico usa la humedad real del suelo de hoy; acá usás la que elegiste.
                </p>
              )}
            </div>
          )}
          <SimulacionInundacion
            simulacion={simulacion}
            // "Todo el predio": todos los lotes, clickeables para enfocar uno. Enfocado en uno: solo ese.
            lotes={alcance === TODO_EL_PREDIO ? lotes : lotes.filter((l) => l.id === alcance)}
            loteSeleccionadoId={alcance === TODO_EL_PREDIO ? null : alcance}
            onSeleccionarLote={(id) => setAlcance(id ?? TODO_EL_PREDIO)}
            activos={activosDelAlcance}
            parametros={parametros}
            recalculando={isFetching}
            onCambiar={setManual}
            onRestablecer={() => setManual(sugerido ?? PARAMETROS_INICIALES)}
            textoRestablecer={sugerido ? "Volver a lo sugerido por el pronóstico" : "Volver a los valores iniciales"}
          />
          {alcance === TODO_EL_PREDIO && simulacion.ranking.length > 0 && (
            <RankingZonas
              ranking={simulacion.ranking}
              lotes={lotes}
              lluviaMm={parametrosAplicados.escenarioLluviaMm}
            />
          )}
        </>
      )}
    </div>
  );
}

function RankingZonas({
  ranking,
  lotes,
  lluviaMm,
}: {
  ranking: ZonaSimulada[];
  lotes: Lote[];
  lluviaMm: number;
}) {
  return (
    <div className="space-y-2">
      <h2 className="font-display text-lg font-medium text-ink-950">Lotes más expuestos</h2>
      <p className="text-xs text-ink-600">
        Con los {lluviaMm} mm simulados: cuánta agua se acumula, sobre cuánta superficie, y en qué momento.
      </p>
      <ul className="space-y-2">
        {ranking.map((zona, i) => (
          <motion.li
            key={zona.indice}
            initial="hidden"
            animate="visible"
            custom={i}
            variants={revealVariants}
            className={`${tarjeta} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}
          >
            <div>
              <p className="text-sm font-medium text-ink-900">{lotes[zona.indice]?.nombre ?? "Lote"}</p>
              <p className="text-xs text-ink-600">
                {zona.superficieAnegadaPct}% de la superficie con agua · pico a las {zona.horaPico} h
              </p>
            </div>
            <span className="font-mono text-sm text-ink-800">{zona.laminaMaximaMm} mm</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
