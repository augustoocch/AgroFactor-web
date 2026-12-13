"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use } from "react";
import { AvisoAntecedentes } from "@/components/AvisoAntecedentes";
import { EncabezadoPantalla, TituloSeccion } from "@/components/EncabezadoPantalla";
import { Icono } from "@/components/Icono";
import { InfoAside } from "@/components/InfoAside";
import { EstadoRiesgoLote } from "@/components/EstadoRiesgoLote";
import { TarjetasPanorama } from "@/components/TarjetasPanorama";
import { api } from "@/lib/api";
import { boton, enlace, tarjeta } from "@/lib/estilos";
import {
  opcionesPronosticoCampo,
  useEvaluarPendientes,
  useLotesCalculandose,
  useScoresRiesgoConEstado,
} from "@/lib/hooks";
import { revealVariants } from "@/lib/motion";
import { rutaDe } from "@/lib/navegacion";
import { accionPrincipal, lotesContradichos, resumenSemana, TITULO_REVISANDO } from "@/lib/panorama";
import type {
  Activo,
  Alerta,
  CultivoImplantado,
  DuracionAnegamiento,
  Establecimiento,
  Lote,
  PlanAccion,
  Reproduccion2025,
} from "@/lib/types";

const MapaEstablecimiento = dynamic(
  () => import("@/components/MapaEstablecimiento").then((m) => m.MapaEstablecimiento),
  { ssr: false, loading: () => <div className="h-[44vh] w-full animate-pulse rounded-xl bg-paper-200" /> },
);

/**
 * Panorama: la primera pantalla de un establecimiento responde, en este orden, las tres preguntas
 * del productor durante un evento (Persona 1 del research): ¿viene agua?, ¿dónde?, ¿qué hago
 * primero? Cada bloque resume y enlaza a la pantalla que tiene el detalle; ninguno repite la
 * pantalla completa.
 *
 * Antes esta ruta se llamaba "Resumen" y era un mapa para dibujar lotes con un boton de borrar el
 * establecimiento abajo: no resumia nada, y dibujar lotes era la unica forma de llegar a esa
 * funcion. Dibujar vive ahora en Lotes; borrar, en Datos y acceso.
 */
export default function PanoramaPage({ params }: PageProps<"/establecimientos/[id]">) {
  const { id } = use(params);

  const { data: establecimiento } = useQuery({
    queryKey: ["establecimiento", id],
    queryFn: () => api.get<Establecimiento>(`/establecimientos/${id}`),
  });
  const { data: lotes = [], isPending: cargandoLotes } = useQuery({
    queryKey: ["lotes", id],
    queryFn: () => api.get<Lote[]>(`/establecimientos/${id}/lotes`),
  });
  const { data: activos = [] } = useQuery({
    queryKey: ["activos", id],
    queryFn: () => api.get<Activo[]>(`/establecimientos/${id}/activos`),
  });
  const { data: cultivos = [] } = useQuery({
    queryKey: ["cultivos", id],
    queryFn: () => api.get<CultivoImplantado[]>(`/establecimientos/${id}/cultivos`),
  });
  const { data: alertas = [] } = useQuery({
    queryKey: ["alertas", id],
    queryFn: () => api.get<Alerta[]>(`/establecimientos/${id}/alertas`),
  });
  const { data: plan } = useQuery({
    queryKey: ["plan-accion", id],
    queryFn: () => api.get<PlanAccion>(`/establecimientos/${id}/planes-accion/ultimo`),
    retry: false,
  });
  const { data: duracion } = useQuery({
    queryKey: ["duracion-anegamiento", id],
    // Sin anegamiento estimable la API responde 204 (cuerpo vacio): react-query no acepta undefined.
    queryFn: async () =>
      (await api.get<DuracionAnegamiento | undefined>(`/establecimientos/${id}/anegamiento/duracion`)) ?? null,
    retry: false,
  });

  // Mismo pedido y misma clave que el Pronostico: comparten cache y no se vuelve a calcular.
  const {
    data: pronostico,
    isPending: cargandoPronostico,
    isError: falloPronostico,
    dataUpdatedAt: pronosticoConsultadoEn,
  } = useQuery(opcionesPronosticoCampo(id, 7));
  // Solo lee lo que la Historia del campo ya trajo en esta sesion: calcularla tarda ~30 s y no se dispara desde aca.
  const { data: reproduccion } = useQuery<Reproduccion2025>({
    queryKey: ["reproduccion-2025", id],
    enabled: false,
  });

  const { scorePorLote, cargando: cargandoScores } = useScoresRiesgoConEstado(lotes);
  const sinEvaluar = lotes.filter((l) => scorePorLote[l.id] === undefined);
  // Un lote que ya esta calculandose (recien dibujado) no se vuelve a pedir: seria un segundo calculo.
  const calculandose = useLotesCalculandose();
  const evaluarPendientes = useEvaluarPendientes(sinEvaluar.filter((l) => !calculandose.includes(l.id)));
  const hayCalculo = calculandose.length > 0;

  if (!establecimiento || cargandoLotes) return <PanoramaCargando />;

  const hayEvento = !!duracion?.hayAnegamiento;
  const configurado = lotes.length > 0 && activos.length > 0;
  const revisando = lotes.length > 0 && (cargandoPronostico || cargandoScores);

  const resumen = resumenSemana({
    dias: pronostico?.dias ?? [],
    pronosticoOk: !falloPronostico && !!pronostico?.disponible,
    alertas,
    lotes: lotes.length,
    sinEvaluar: sinEvaluar.length,
    activos: activos.length,
  });
  const titular = revisando ? TITULO_REVISANDO : resumen.titulo;
  const bajada = revisando ? "Estamos mirando el pronóstico y el riesgo de cada lote." : resumen.bajada;

  // Un solo boton principal por pantalla: si falta cargar algo, es el paso siguiente de PrimerosPasos.
  const accion = configurado && !revisando ? accionPrincipal(resumen.estado) : null;
  const botonPrincipal = accion ? (
    accion.segmento !== null ? (
      <Link href={rutaDe(id, accion.segmento)} className={boton.primario}>
        {accion.texto}
      </Link>
    ) : (
      <button
        onClick={() => evaluarPendientes.mutate()}
        disabled={evaluarPendientes.isPending || hayCalculo}
        className={boton.primario}
      >
        {evaluarPendientes.isPending || hayCalculo ? "Calculándolo…" : accion.texto}
      </button>
    )
  ) : undefined;

  const contradichos = lotesContradichos(lotes, reproduccion?.disponible ? reproduccion : null);
  const hayDespues = !!plan && plan.items.length > 1;

  return (
    <div>
      <EncabezadoPantalla
        antetitulo={`Panorama · ${new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })}`}
        titulo={titular}
        descripcion={bajada}
        acciones={botonPrincipal}
      />

      {!configurado && (
        <PrimerosPasos
          establecimientoId={id}
          hayLotes={lotes.length > 0}
          hayActivos={activos.length > 0}
          hayCultivos={cultivos.length > 0}
          hayFiscales={!!establecimiento.cuit && !!establecimiento.renspa}
        />
      )}

      {lotes.length > 0 &&
        (revisando ? (
          <div className="mb-10 grid gap-4 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl bg-paper-200" />
            ))}
          </div>
        ) : (
          <TarjetasPanorama
            establecimientoId={id}
            resumen={resumen}
            alertas={alertas}
            plan={plan}
            hayActivos={activos.length > 0}
            pronosticoConsultadoEn={pronostico?.disponible && pronosticoConsultadoEn > 0 ? pronosticoConsultadoEn : null}
          />
        ))}

      <AvisoAntecedentes establecimientoId={id} lotes={contradichos} />

      {hayEvento && duracion && (
        <motion.section initial="hidden" animate="visible" variants={revealVariants} className="mb-10">
          <DuracionResumida duracion={duracion} ancho="" />
        </motion.section>
      )}

      {lotes.length > 0 && (
        <div className="grid gap-x-10 gap-y-12 lg:grid-cols-12">
          <motion.section
            initial="hidden"
            animate="visible"
            custom={1}
            variants={revealVariants}
            className={hayDespues ? "lg:col-span-7" : "lg:col-span-12"}
          >
            <TituloSeccion
              titulo="Riesgo de cada lote"
              descripcion="Qué tan propenso es cada lote a juntar agua, comparado con el resto del campo."
            />
            <MapaEstablecimiento
              establecimientoId={id}
              lotes={lotes}
              activos={activos}
              scorePorLote={scorePorLote}
              onLoteDibujado={() => {}}
              soloLectura
              alto="h-[44vh]"
            />
            <LotesPorRiesgo
              establecimientoId={id}
              lotes={lotes}
              scorePorLote={scorePorLote}
              evaluarPendientes={evaluarPendientes}
              hayCalculo={hayCalculo}
            />
          </motion.section>

          {hayDespues && plan && (
            <motion.section initial="hidden" animate="visible" custom={2} variants={revealVariants} className="lg:col-span-5">
              <Despues establecimientoId={id} plan={plan} />
            </motion.section>
          )}
        </div>
      )}

      <Link
        href={rutaDe(id, "evento-2025")}
        className={`${tarjeta} group mt-10 flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:border-brand-500`}
      >
        <div>
          <p className="font-medium text-ink-950">Historia del campo</p>
          <p className="text-sm text-ink-600">Cuándo tuvo agua tu campo, con fotos del satélite.</p>
        </div>
        <Icono nombre="derecha" className="h-5 w-5 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
      </Link>
    </div>
  );
}

function PanoramaCargando() {
  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b border-paper-300 pb-6">
        <div className="h-3 w-48 animate-pulse rounded bg-paper-200" />
        <div className="h-7 w-2/3 animate-pulse rounded bg-paper-200" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-paper-200" />
      </div>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="h-[44vh] animate-pulse rounded-xl bg-paper-200 lg:col-span-7" />
        <div className="h-64 animate-pulse rounded-xl bg-paper-200 lg:col-span-5" />
      </div>
    </div>
  );
}

/**
 * Lo que falta cargar para que el sistema pueda estimar, en el orden del user flow 1. Aparece
 * mientras falten lotes o activos, que son lo minimo para tener riesgo y plan; desaparece solo.
 */
function PrimerosPasos({
  establecimientoId,
  hayLotes,
  hayActivos,
  hayCultivos,
  hayFiscales,
}: {
  establecimientoId: string;
  hayLotes: boolean;
  hayActivos: boolean;
  hayCultivos: boolean;
  hayFiscales: boolean;
}) {
  const pasos = [
    {
      hecho: hayLotes,
      titulo: "Dibujar los lotes",
      detalle: "Sobre el mapa, con el contorno de cada lote. Es lo que permite estimar lote por lote y no por partido.",
      href: rutaDe(establecimientoId, "lotes"),
      accion: "Ir a lotes",
    },
    {
      hecho: hayActivos,
      titulo: "Ubicar los activos",
      detalle: "Hacienda, maquinaria, instalaciones y reservas, cada uno en su lugar dentro del lote.",
      href: rutaDe(establecimientoId, "lotes"),
      accion: "Elegir un lote",
    },
    {
      hecho: hayCultivos,
      titulo: "Cargar lo sembrado",
      detalle: "Cultivo y estado de cada zona sembrada. Sin esto, la pérdida de producción no se puede estimar.",
      href: rutaDe(establecimientoId, "lotes"),
      accion: "Elegir un lote",
    },
    {
      hecho: hayFiscales,
      titulo: "Completar CUIT y RENSPA",
      detalle: "Solo hacen falta para emitir el informe de emergencia agropecuaria. Se puede dejar para después.",
      href: rutaDe(establecimientoId, "ajustes"),
      accion: "Completar",
    },
  ];
  const siguiente = pasos.findIndex((p) => !p.hecho);

  return (
    <section className="mb-10">
      <TituloSeccion titulo="Para que el sistema pueda estimar" />
      <ol className={`${tarjeta} divide-y divide-paper-200`}>
        {pasos.map((paso, i) => {
          const esSiguiente = i === siguiente;
          return (
            <li key={paso.titulo} className={`flex items-start gap-4 px-5 py-4 ${esSiguiente ? "bg-clay-100/50" : ""}`}>
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                  paso.hecho
                    ? "bg-risk-bajo-bg text-risk-bajo-ink"
                    : esSiguiente
                      ? "bg-clay-500 text-paper-50"
                      : "border border-paper-300 text-ink-600"
                }`}
              >
                {paso.hecho ? <Icono nombre="check" className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${paso.hecho ? "text-ink-600" : "text-ink-950"}`}>{paso.titulo}</p>
                {!paso.hecho && <p className="mt-0.5 text-sm text-ink-600">{paso.detalle}</p>}
              </div>
              {!paso.hecho && (
                <Link href={paso.href} className={esSiguiente ? boton.primario : boton.sutil}>
                  {paso.accion}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const ETIQUETA_REGIMEN: Record<string, string> = {
  LOCAL: "Evento de este campo",
  TRANSICION: "La región ya está cargada",
  FREATICO_REGIONAL: "Anegamiento regional",
  SIN_DRENAJE: "El campo no está drenando",
  SIN_ANEGAMIENTO: "Sin anegamiento",
};

/**
 * Cuanto va a durar el agua. Vivia al pie de "Reportes", entre la declaracion de daños y el
 * informe economico, aunque es una informacion de DURANTE el evento: decide si la hacienda se
 * mueve de potrero o se saca del campo. Aca se ve la franja; las señales, en el panel lateral.
 */
function DuracionResumida({ duracion, ancho }: { duracion: DuracionAnegamiento; ancho: string }) {
  const [titular, ...resto] = duracion.resumen.split(".");
  return (
    <div className={`${tarjeta} flex flex-col p-5 ${ancho}`}>
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-600">Cuánto va a durar el agua</p>
      <p className="mt-2 font-display text-2xl font-medium leading-tight text-ink-950">{titular}</p>
      <p className="mt-1 text-sm text-ink-600">{ETIQUETA_REGIMEN[duracion.regimen]}</p>
      {resto.join(".").trim() && <p className="mt-3 text-sm leading-relaxed text-ink-700">{resto.join(".").trim()}</p>}
      <div className="mt-auto pt-4">
        <InfoAside titulo="Cómo se estima la duración" etiqueta="Cómo se estimó">
          <p>
            Se combinan dos señales. La primera es cuánto tarda en bajar el agua del lote: lo que infiltra y lo que se
            evapora, menos lo que sigue lloviendo. La segunda es el estado de la Cuenca del Salado: con mucha lluvia
            acumulada en la región, la napa está alta y el agua del campo no tiene a dónde ir.
          </p>
          <p>
            La señal regional actúa como piso, no como promedio: un lote que drena bien no compensa que la cuenca entera
            esté bajo agua. Por eso la respuesta es una franja y no un número único.
          </p>
          <ul className="space-y-3 border-t border-paper-200 pt-3">
            {duracion.senales.map((s) => (
              <li key={s.nombre}>
                <p className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-ink-950">{s.nombre}</span>
                  <span className="font-mono text-xs text-ink-600">
                    {s.aporteDias != null ? `${Math.round(s.aporteDias)} días` : "no concluyente"}
                  </span>
                </p>
                <p className="text-ink-700">{s.detalle}</p>
                <p className="mt-0.5 text-xs text-ink-500">{s.fuente}</p>
              </li>
            ))}
          </ul>
        </InfoAside>
      </div>
    </div>
  );
}

function LotesPorRiesgo({
  establecimientoId,
  lotes,
  scorePorLote,
  evaluarPendientes,
  hayCalculo,
}: {
  establecimientoId: string;
  lotes: Lote[];
  scorePorLote: Record<string, number>;
  evaluarPendientes: { mutate: () => void; isPending: boolean };
  hayCalculo: boolean;
}) {
  const sinEvaluar = lotes.filter((l) => scorePorLote[l.id] === undefined);
  const ordenados = [...lotes].sort((a, b) => (scorePorLote[b.id] ?? -1) - (scorePorLote[a.id] ?? -1));

  return (
    <div className="mt-4">
      <ul className="divide-y divide-paper-200 border-y border-paper-200">
        {ordenados.map((lote) => (
          <li key={lote.id} className="flex items-center justify-between gap-3 py-2.5">
            <Link
              href={`${rutaDe(establecimientoId, "lotes")}/${lote.id}`}
              className="group min-w-0 flex-1 transition-colors hover:text-brand-700"
            >
              <span className="block truncate text-sm font-medium text-ink-900 group-hover:text-brand-700">{lote.nombre}</span>
            </Link>
            <EstadoRiesgoLote loteId={lote.id} score={scorePorLote[lote.id]} />
          </li>
        ))}
      </ul>
      {sinEvaluar.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-600">
          <span>
            {sinEvaluar.length === 1 ? "Un lote todavía no tiene" : `${sinEvaluar.length} lotes todavía no tienen`} su riesgo
            calculado.
          </span>
          <button
            onClick={() => evaluarPendientes.mutate()}
            disabled={evaluarPendientes.isPending || hayCalculo}
            className={boton.sutil}
          >
            {evaluarPendientes.isPending || hayCalculo ? "Calculando..." : "Calcular ahora"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Lo que sigue en el plan despues de la primera accion (que va en la tarjeta de arriba). */
function Despues({ establecimientoId, plan }: { establecimientoId: string; plan: PlanAccion }) {
  const siguientes = plan.items.slice(1, 3);

  return (
    <>
      <TituloSeccion titulo="Después" descripcion="Lo que sigue en el plan de acción." />
      <ol className="space-y-2">
        {siguientes.map((item) => (
          <li key={item.activoId} className={`${tarjeta} flex gap-3.5 p-4`}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper-200 font-mono text-xs text-ink-700">
              {item.orden}
            </span>
            <div className="min-w-0">
              <p className="font-medium text-ink-950">{item.activoNombre}</p>
              <p className="mt-0.5 text-sm leading-snug text-ink-700">{item.recomendacion}</p>
            </div>
          </li>
        ))}
      </ol>
      <Link href={rutaDe(establecimientoId, "plan-accion")} className={`${enlace} mt-4 inline-block text-sm`}>
        {plan.items.length > 3 ? `Ver el plan completo (${plan.items.length} activos)` : "Ver por qué este orden"}
      </Link>
    </>
  );
}
