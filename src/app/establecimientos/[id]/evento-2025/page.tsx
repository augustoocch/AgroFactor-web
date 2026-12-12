"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useState } from "react";
import { EncabezadoPantalla, TituloSeccion } from "@/components/EncabezadoPantalla";
import { Icono } from "@/components/Icono";
import { InfoAside } from "@/components/InfoAside";
import { COLOR_AGUA, COLOR_AGUA_PREVIA } from "@/components/MapaReproduccion";
import { PestanasLotes } from "@/components/PestanasLotes";
import { SerieAnegamiento2025, fechaCorta } from "@/components/SerieAnegamiento2025";
import { api, clasificarError } from "@/lib/api";
import { boton, tarjeta } from "@/lib/estilos";
import { revealVariants } from "@/lib/motion";
import { rutaDe } from "@/lib/navegacion";
import { contradiceAntecedentes } from "@/lib/panorama";
import { useToast } from "@/lib/toast-context";
import type { Establecimiento, ImagenReproduccion, Lote, LoteReproduccion, Reproduccion2025 } from "@/lib/types";

const MapaReproduccion = dynamic(() => import("@/components/MapaReproduccion").then((m) => m.MapaReproduccion), {
  ssr: false,
  loading: () => <div className="h-[56vh] min-h-[340px] animate-pulse rounded-2xl bg-paper-200" />,
});

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES_LARGOS[m - 1]} de ${a}`;
}

function rangoSemana(desde: string, hasta: string): string {
  const [, m1, d1] = desde.split("-").map(Number);
  const [a2, m2, d2] = hasta.split("-").map(Number);
  return m1 === m2
    ? `${d1} al ${d2} de ${MESES_LARGOS[m2 - 1]} de ${a2}`
    : `${d1} de ${MESES_LARGOS[m1 - 1]} al ${d2} de ${MESES_LARGOS[m2 - 1]} de ${a2}`;
}

const ha = (v: number) => `${Math.round(v).toLocaleString("es-AR")} ha`;

/**
 * Historia del campo: lo que efectivamente paso sobre este campo en 2025, visto por satelite.
 *
 * Reemplaza al "lote de demo" que tenia un pronostico armado a mano: aquel mostraba datos
 * inventados con la misma cara que los reales, y no habia forma de saber cual era cual. Aca todo
 * es observado -fotos del satelite y lluvia registrada- y la pantalla lo dice antes que nada.
 * La comparacion con el modelo no vive aca: es una herramienta del equipo en Calibracion.
 *
 * Es por establecimiento y no por lote porque es la unidad que se arrienda y se compara, y porque
 * la imagen satelital cubre todos los lotes a la vez; el desglose por lote va al final, que es la
 * parte que le sirve a quien administra campos de terceros para comparar.
 */
export default function Evento2025Page({ params }: PageProps<"/establecimientos/[id]/evento-2025">) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const { notificar } = useToast();

  const { data: establecimiento } = useQuery({
    queryKey: ["establecimiento", id],
    queryFn: () => api.get<Establecimiento>(`/establecimientos/${id}`),
  });
  const { data: lotes = [] } = useQuery({
    queryKey: ["lotes", id],
    queryFn: () => api.get<Lote[]>(`/establecimientos/${id}/lotes`),
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["reproduccion-2025", id],
    queryFn: () => api.get<Reproduccion2025>(`/establecimientos/${id}/reproduccion-2025`),
    // El pasado no cambia: api-core lo persiste y solo lo recalcula si cambian los lotes.
    staleTime: Infinity,
    retry: false,
  });

  const recalcular = useMutation({
    mutationFn: () => api.get<Reproduccion2025>(`/establecimientos/${id}/reproduccion-2025?recalcular=true`),
    onSuccess: (nuevo) => {
      queryClient.setQueryData(["reproduccion-2025", id], nuevo);
      notificar("exito", "Reproducción recalculada con las imágenes de 2025");
    },
    onError: (e) => {
      const { tipo, mensaje } = clasificarError(e);
      notificar(tipo, mensaje);
    },
  });

  const [elegida, setElegida] = useState<string | null>(null);
  const [mostrarImagen, setMostrarImagen] = useState(true);
  const [mostrarAgua, setMostrarAgua] = useState(true);

  const disponible = data?.disponible ? data : null;
  const fecha = elegida ?? disponible?.resumen.fechaMax ?? null;
  const escena = disponible?.serie.find((s) => s.fecha === fecha) ?? null;
  const indice = disponible && escena ? disponible.serie.indexOf(escena) : -1;

  const { data: imagen, isFetching: cargandoImagen } = useQuery({
    queryKey: ["reproduccion-2025-imagen", id, fecha],
    queryFn: () => api.get<ImagenReproduccion>(`/establecimientos/${id}/reproduccion-2025/imagen?fecha=${fecha}`),
    enabled: !!fecha && mostrarImagen,
    staleTime: Infinity,
    retry: false,
  });

  return (
    <div>
      <EncabezadoPantalla
        segmento="evento-2025"
        titulo={establecimiento ? `Historia del campo de ${establecimiento.nombre}` : "Historia del campo"}
        descripcion="Cuándo tuvo agua tu campo, cuánta superficie, qué lotes y cuántos días, con fotos del satélite."
        ayuda={
          <InfoAside titulo="Cómo se reconstruyó 2025" etiqueta="De dónde salen estos datos">
            {(cerrar) => <Metodo datos={disponible} onRecalcular={() => { cerrar(); recalcular.mutate(); }} recalculando={recalcular.isPending} />}
          </InfoAside>
        }
      />
      <PestanasLotes establecimientoId={id} activa="historia" />

      <AvisoDatoReal />

      {isLoading && <Cargando />}

      {error && (
        <div className={`${tarjeta} mt-6 p-5`}>
          <p className="text-sm text-ink-800">{clasificarError(error).mensaje}</p>
          <button className={`${boton.sutil} mt-3`} onClick={() => refetch()}>
            Reintentar
          </button>
        </div>
      )}

      {data && !data.disponible && (
        <div className={`${tarjeta} mt-6 p-5`}>
          <p className="text-sm text-ink-800">{data.motivoNoDisponible}</p>
        </div>
      )}

      {disponible && escena && (
        <>
          <Veredicto datos={disponible} />

          <section className="mt-12">
            <TituloSeccion
              titulo="El año, pasada por pasada"
              descripcion="Cada punto es un día en que el satélite vio el campo sin nubes. Abajo, la lluvia de cada semana."
            />
            <div className={`${tarjeta} p-4`}>
              <SerieAnegamiento2025 datos={disponible} seleccionada={escena.fecha} onSeleccionar={setElegida} />
            </div>
          </section>

          <section className="mt-12">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-600">
                  {escena.fecha === disponible.resumen.fechaMax ? "Semana crítica" : "Semana elegida"}
                </p>
                <h2 className="font-display text-lg font-medium text-ink-950">
                  Semana del {rangoSemana(escena.semanaDesde, escena.semanaHasta)}
                </h2>
                <p className="mt-0.5 text-sm text-ink-600">
                  Imagen del {fechaLarga(escena.fecha)}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  className={boton.sutil}
                  disabled={indice <= 0}
                  onClick={() => setElegida(disponible.serie[indice - 1].fecha)}
                  aria-label="Pasada anterior"
                >
                  <Icono nombre="izquierda" className="h-4 w-4" /> Anterior
                </button>
                {escena.fecha !== disponible.resumen.fechaMax && (
                  <button className={boton.sutil} onClick={() => setElegida(disponible.resumen.fechaMax)}>
                    Ir al pico
                  </button>
                )}
                <button
                  className={boton.sutil}
                  disabled={indice >= disponible.serie.length - 1}
                  onClick={() => setElegida(disponible.serie[indice + 1].fecha)}
                  aria-label="Pasada siguiente"
                >
                  Siguiente <Icono nombre="derecha" className="h-4 w-4" />
                </button>
              </div>
            </div>

            <figure className="space-y-2">
              <figcaption className="flex items-center gap-2 text-sm font-medium text-ink-950">
                <span className="inline-block h-3 w-3 rounded-sm" style={{ background: COLOR_AGUA }} />
                Lo que vio el satélite · {fechaCorta(escena.fecha)}
              </figcaption>
              <MapaReproduccion
                lotes={lotes}
                bounds={disponible.bounds}
                escena={escena}
                aguaPrevia={disponible.aguaPrevia}
                imagen={imagen ?? null}
                mostrarImagen={mostrarImagen}
                mostrarAgua={mostrarAgua}
              />
            </figure>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-paper-300 bg-paper-50 px-3 py-2 text-xs text-ink-700">
              <Interruptor activo={mostrarImagen} onCambio={setMostrarImagen}>
                Foto real del satélite {cargandoImagen && mostrarImagen && <span className="text-ink-500">(bajando…)</span>}
              </Interruptor>
              <Interruptor activo={mostrarAgua} onCambio={setMostrarAgua}>
                Agua
              </Interruptor>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-5 rounded-sm" style={{ background: COLOR_AGUA }} /> Agua que vio el satélite
              </span>
              {disponible.aguaPrevia && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-3 w-5 rounded-sm opacity-60" style={{ background: COLOR_AGUA_PREVIA }} />
                  Lagunas que ya estaban
                </span>
              )}
              {imagen && !imagen.disponible && mostrarImagen && <span className="text-ink-500">{imagen.motivoNoDisponible}</span>}
            </div>
          </section>

          <section className="mt-12">
            <TituloSeccion
              titulo="Lote por lote en 2025"
              descripcion="Para comparar lotes o campos: el peor momento de cada uno y cuánto tiempo tuvo agua."
            />
            <TablaLotes
              lotes={disponible.lotes}
              lotesPlano={lotes}
              establecimientoId={id}
              umbral={disponible.metodo.umbralAnegadoPct}
              onVerFecha={setElegida}
            />
          </section>
        </>
      )}
    </div>
  );
}

/** El primer mensaje de la pantalla: esto paso, no es un pronostico. */
function AvisoDatoReal() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-100/60 px-4 py-3">
      <Icono nombre="historico" className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
      <div className="text-sm leading-relaxed text-ink-800">
        <p className="font-medium text-ink-950">Reproducción de lo que pasó, con datos reales.</p>
        <p>
          El agua en azul es la que fotografió un satélite sobre tus lotes en 2025, y la lluvia es la registrada
          en la zona. Nada de esto es un pronóstico: es lo que ya pasó.
        </p>
      </div>
    </div>
  );
}

function Cargando() {
  return (
    <div className={`${tarjeta} mt-6 p-5`}>
      <div className="flex items-center gap-2">
        <span aria-hidden className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-paper-300 border-t-brand-600" />
        <p className="text-sm text-ink-800">Bajando las imágenes de 2025 sobre tus lotes…</p>
      </div>
      <p className="mt-1 text-xs text-ink-600">
        Se revisa cada pasada del satélite del año (unas cien). La primera vez tarda alrededor de un minuto; después queda
        guardado.
      </p>
      <div className="mt-4 h-40 animate-pulse rounded-lg bg-paper-200" />
    </div>
  );
}

function Veredicto({ datos }: { datos: Reproduccion2025 }) {
  const r = datos.resumen;
  const lluviaSobreNormal =
    datos.lluvia.totalMm != null && datos.lluvia.normalAnualMm
      ? Math.round((100 * (datos.lluvia.totalMm - datos.lluvia.normalAnualMm)) / datos.lluvia.normalAnualMm)
      : null;
  const anegados = datos.lotes.filter((l) => l.huboAnegamiento).length;

  return (
    <motion.section variants={revealVariants} initial="hidden" animate="visible" className="mt-8">
      <h2 className="max-w-3xl font-display text-2xl leading-snug text-ink-950">
        {r.huboAnegamiento ? (
          <>
            Sí: en 2025 el campo tuvo agua en superficie. En el peor momento, el {fechaLarga(r.fechaMax)}, cubría el{" "}
            <span style={{ color: COLOR_AGUA }}>{r.maxPct.toLocaleString("es-AR")} %</span> de los lotes.
          </>
        ) : (
          <>No se vio anegamiento significativo sobre los lotes en ninguna pasada despejada de 2025.</>
        )}
      </h2>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato etiqueta="Superficie bajo agua en el pico" valor={ha(r.maxHa)} detalle={`de ${ha(r.superficieHa)} en total`} />
        <Dato etiqueta="Semana crítica" valor={`${fechaCorta(r.semanaCriticaDesde)} – ${fechaCorta(r.semanaCriticaHasta)}`} detalle="La de más agua observada" />
        <Dato
          etiqueta="Tiempo con agua"
          valor={r.diasConAgua ? `${r.diasConAgua} días` : "—"}
          detalle={
            r.primeraFechaConAgua && r.ultimaFechaConAgua
              ? `Del ${fechaCorta(r.primeraFechaConAgua)} al ${fechaCorta(r.ultimaFechaConAgua)}, sobre ${datos.metodo.umbralAnegadoPct} %`
              : `Nunca pasó el ${datos.metodo.umbralAnegadoPct} % de los lotes`
          }
        />
        <Dato
          etiqueta="Lluvia del año"
          valor={datos.lluvia.totalMm != null ? `${datos.lluvia.totalMm.toLocaleString("es-AR")} mm` : "—"}
          detalle={
            lluviaSobreNormal != null
              ? `${lluviaSobreNormal >= 0 ? "+" : ""}${lluviaSobreNormal} % sobre lo normal (${datos.lluvia.normalAnualMm?.toLocaleString("es-AR")} mm)`
              : undefined
          }
        />
      </div>
      {datos.lotes.length > 1 && (
        <p className="mt-3 text-sm text-ink-600">
          {anegados === 0
            ? "Ningún lote pasó el umbral de anegamiento."
            : `${anegados} de ${datos.lotes.length} lotes pasaron el ${datos.metodo.umbralAnegadoPct} % de su superficie bajo agua en algún momento.`}
        </p>
      )}
    </motion.section>
  );
}

function Dato({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className={`${tarjeta} p-4`}>
      <p className="text-xs text-ink-600">{etiqueta}</p>
      <p className="mt-1 text-xl font-semibold text-ink-950">{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-ink-600">{detalle}</p>}
    </div>
  );
}

function Interruptor({ activo, onCambio, children }: { activo: boolean; onCambio: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={activo} onChange={(e) => onCambio(e.target.checked)} className="h-3.5 w-3.5 accent-brand-700" />
      {children}
    </label>
  );
}

function TablaLotes({
  lotes,
  lotesPlano,
  establecimientoId,
  umbral,
  onVerFecha,
}: {
  lotes: LoteReproduccion[];
  lotesPlano: Lote[];
  establecimientoId: string;
  umbral: number;
  onVerFecha: (fecha: string) => void;
}) {
  const ordenados = [...lotes].sort((a, b) => (b.maxPct ?? -1) - (a.maxPct ?? -1));
  const antecedentesPorLote = new Map(lotesPlano.map((l) => [l.id, l.antecedentesAnegamientoUltimos10Anios]));
  return (
    <div className="overflow-x-auto rounded-xl border border-paper-300 bg-paper-50">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="bg-paper-100 text-xs text-ink-600">
          <tr>
            <th className="px-4 py-2.5 font-medium">Lote</th>
            <th className="px-4 py-2.5 text-right font-medium">Peor momento</th>
            <th className="px-4 py-2.5 font-medium">Tiempo con agua</th>
          </tr>
        </thead>
        <tbody>
          {ordenados.map((l) => {
            return (
              <tr key={l.loteId} className="border-t border-paper-200 align-top">
                <td className="px-4 py-3">
                  <p className="font-medium text-ink-950">{l.nombre ?? "Lote"}</p>
                  <p className="text-xs text-ink-600">{ha(l.superficieHa)}</p>
                  {antecedentesPorLote.has(l.loteId) && contradiceAntecedentes(l.huboAnegamiento, antecedentesPorLote.get(l.loteId)) && (
                    <p className="mt-1 max-w-xs text-xs text-ink-800">
                      El satélite vio agua {l.diasConAgua} {l.diasConAgua === 1 ? "día" : "días"} en 2025, pero los antecedentes
                      dicen 0 de 10 años. Conviene revisar ese dato.{" "}
                      <Link
                        href={rutaDe(establecimientoId, `lotes/${encodeURIComponent(l.loteId)}`)}
                        className="text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600"
                      >
                        Revisar el lote
                      </Link>
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {l.maxPct != null && l.fechaMax ? (
                    <>
                      <p className="font-tabular text-ink-950">
                        {l.maxPct.toLocaleString("es-AR")} % · {ha(l.maxHa ?? 0)}
                      </p>
                      <button onClick={() => onVerFecha(l.fechaMax!)} className="text-xs text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600">
                        {fechaCorta(l.fechaMax)} · ver en el mapa
                      </button>
                    </>
                  ) : (
                    <span className="text-ink-500">sin observaciones</span>
                  )}
                </td>
                <td className="px-4 py-3 text-ink-800">
                  {l.huboAnegamiento && l.primeraFechaConAgua && l.ultimaFechaConAgua ? (
                    <>
                      <p>{l.diasConAgua} días</p>
                      <p className="text-xs text-ink-600">
                        {fechaCorta(l.primeraFechaConAgua)} → {fechaCorta(l.ultimaFechaConAgua)} · {l.escenasConAgua} de {l.escenasObservadas} imágenes
                      </p>
                    </>
                  ) : (
                    <p className="text-ink-600">No pasó el {umbral} % en ninguna imagen</p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Metodo({ datos, onRecalcular, recalculando }: { datos: Reproduccion2025 | null; onRecalcular: () => void; recalculando: boolean }) {
  return (
    <>
      <p>
        <strong>Fotos.</strong> Las saca el satélite Sentinel-2 de la Agencia Espacial Europea, que pasa sobre la zona cada 2 a 5
        días. Se usan todas las pasadas de 2025 en las que al menos el {datos?.metodo.despejadoMinimoPct ?? 75} % de tus lotes se
        vio sin nubes; las nubladas no cuentan como “seco”, se descartan.
      </p>
      <p>
        <strong>Qué se considera agua.</strong> Cada punto de la foto, de {datos?.metodo.resolucionM ?? 30} metros de lado, se
        marca como agua cuando el satélite lo ve con el brillo y el color propios del agua en superficie.
      </p>
      <p>
        <strong>Lagunas que ya estaban.</strong> El agua que ya había antes del evento, como lagunas y bajos permanentes, no se
        cuenta como anegamiento.
      </p>
      <p>
        <strong>Lluvia.</strong> Es la lluvia registrada en el centro del establecimiento. Lo “normal” es el promedio de los años
        2001 a 2024 para cada mes.
      </p>
      <p>
        <strong>Umbral.</strong> Un lote cuenta como anegado si alguna foto lo mostró con al menos el{" "}
        {datos?.metodo.umbralAnegadoPct ?? 5} % de su superficie bajo agua. Por debajo, la diferencia es del orden del error de
        la propia foto.
      </p>
      <p className="rounded-lg bg-paper-100 px-3 py-2 text-xs text-ink-700">
        <strong>Lo que no se ve.</strong> El agua bajo un cultivo o pastizal muy denso, las semanas completamente nubladas y los
        charcos de menos de un tercio de hectárea. Por eso los valores son un piso: el campo pudo tener algo más de agua, no menos.
      </p>
      <p className="text-xs text-ink-600">
        Se calcula una vez y queda guardado. Si redibujás un lote se recalcula solo.
      </p>
      <button className={boton.sutil} onClick={onRecalcular} disabled={recalculando}>
        {recalculando ? "Recalculando…" : "Volver a calcular"}
      </button>
    </>
  );
}
