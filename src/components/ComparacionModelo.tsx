"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useState } from "react";
import { COLOR_AGUA, COLOR_AGUA_SIMULADA, colorBandaSimulada } from "@/components/MapaReproduccion";
import { fechaCorta } from "@/components/SerieAnegamiento2025";
import { api, clasificarError } from "@/lib/api";
import { boton, tarjeta } from "@/lib/estilos";
import type { EscenaReproduccion, LimitesGeograficos, Lote, SimulacionReproduccion } from "@/lib/types";

const MapaReproduccion = dynamic(() => import("@/components/MapaReproduccion").then((m) => m.MapaReproduccion), {
  ssr: false,
  loading: () => <div className="h-[46vh] min-h-[300px] animate-pulse rounded-2xl bg-paper-200" />,
});

const ha = (v: number) => `${Math.round(v).toLocaleString("es-AR")} ha`;

interface Props {
  establecimientoId: string;
  fecha: string;
  escena: EscenaReproduccion;
  superficieHa: number;
  nombres: Record<string, string>;
  lotes: Lote[];
  bounds: LimitesGeograficos;
}

/**
 * Backtest del modelo sobre un campo real: la simulacion del sistema para la semana de una foto,
 * contra el agua que vio el satelite. Es una herramienta del equipo (calibracion), no una pantalla
 * del productor. La primera corrida de un campo baja el relieve y tarda; despues cada semana sale
 * en segundos.
 */
export function ComparacionModelo({ establecimientoId, fecha, escena, superficieHa, nombres, lotes, bounds }: Props) {
  // Escenario de lluvia: atado a la fecha, asi cambiar de semana vuelve a la lluvia registrada.
  const [escenario, setEscenario] = useState<{ fecha: string; mm: number } | null>(null);
  const lluviaEscenario = escenario && escenario.fecha === fecha ? escenario.mm : null;

  const {
    data: simulacion,
    isFetching: simulando,
    error: errorSimulacion,
    refetch: reintentarSimulacion,
  } = useQuery({
    queryKey: ["reproduccion-2025-simulacion", establecimientoId, fecha, lluviaEscenario],
    queryFn: () =>
      api.get<SimulacionReproduccion>(
        `/establecimientos/${encodeURIComponent(establecimientoId)}/reproduccion-2025/simulacion?fecha=${encodeURIComponent(fecha)}` +
          (lluviaEscenario != null ? `&lluviaTotalMm=${lluviaEscenario}` : ""),
      ),
    // Mientras corre un escenario nuevo se sigue viendo el anterior en vez de un mapa vacio.
    placeholderData: (previo) => previo,
    staleTime: Infinity,
    retry: false,
  });

  return (
    <div>
      <figure className="space-y-2">
        <figcaption className="flex items-center gap-2 text-sm font-medium text-ink-950">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ background: COLOR_AGUA_SIMULADA }} />
          Lo que simula el sistema
          {simulacion?.disponible && simulacion.inicio === "IMAGEN_ANTERIOR" && simulacion.fechaAnterior
            ? ` · desde el ${fechaCorta(simulacion.fechaAnterior)} (${pct(simulacion.inicialPct)} con agua)`
            : ""}
          {simulacion?.disponible && simulacion.escenario ? ` · ${simulacion.lluviaSemanaMm.toLocaleString("es-AR")} mm` : ""}
        </figcaption>
        <div className="relative">
          <MapaReproduccion
            lotes={lotes}
            bounds={bounds}
            escena={escena}
            aguaPrevia={null}
            imagen={null}
            mostrarImagen={false}
            mostrarAgua
            bandasSimuladas={simulacion?.disponible ? simulacion.bandasSimuladas : null}
            claveSimulacion={
              simulacion?.disponible ? `${simulacion.fecha}-${simulacion.escenario ? simulacion.lluviaSemanaMm : "real"}` : "vacia"
            }
            alto="h-[46vh] min-h-[300px]"
          />
          {simulando && (
            <div className="absolute inset-0 z-[500] flex items-center justify-center rounded-2xl bg-paper-50/70 backdrop-blur-[1px]">
              <p className="flex items-center gap-2 rounded-full border border-paper-300 bg-paper-50 px-3 py-1.5 text-xs text-ink-700 shadow-sm">
                <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-paper-300 border-t-clay-500" />
                Corriendo la simulación con el clima de esa semana…
              </p>
            </div>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-700">
          Simulada (mm):
          {simulacion?.disponible && simulacion.bandasSimuladas.length > 0 ? (
            simulacion.bandasSimuladas.map((b, i, todas) => (
              <span key={b.desde} className="inline-flex items-center gap-1 font-mono text-[11px]">
                <span className="inline-block h-3 w-4 rounded-sm" style={{ background: colorBandaSimulada(i, todas.length) }} />
                {i === todas.length - 1 ? `≥${b.desde}` : `${b.desde}–${b.hasta}`}
              </span>
            ))
          ) : (
            <span className="text-ink-500">sin agua</span>
          )}
        </p>
      </figure>

      <Comparacion
        lluviaEscenario={lluviaEscenario}
        onReintentar={() => reintentarSimulacion()}
        onEscenario={(mm) => setEscenario(mm == null ? null : { fecha, mm })}
        escena={escena}
        superficieHa={superficieHa}
        simulacion={simulacion ?? null}
        simulando={simulando}
        error={errorSimulacion ? clasificarError(errorSimulacion).mensaje : null}
        nombres={nombres}
      />
    </div>
  );
}

/**
 * Recalcular la simulacion con otra lluvia total para la semana. La lluvia se reparte sobre los
 * MISMOS dias en que llovio en 2025 y en la misma proporcion (si fueron 3 dias, 3 dias); lo demas
 * -temperatura, viento, radiacion, lluvia previa, suelo, relieve- sigue siendo el real. Sirve para
 * ver cuanto depende el modelo de la cantidad de agua y refinarlo, no para "hacer que coincida".
 */
function ControlLluvia({
  real,
  dias,
  actual,
  simulando,
  onAplicar,
}: {
  real: number;
  dias: string[];
  actual: number | null;
  simulando: boolean;
  onAplicar: (mm: number | null) => void;
}) {
  const [borrador, setBorrador] = useState<number>(actual ?? real);
  // La lluvia real casi nunca es entera (64,5 mm): con paso de 1 mm el control no podia volver a
  // ella y "volver a 64" corria en realidad un escenario de 64 o 65 mm. Paso de 0,1 mm, y lo que
  // cae a menos de medio decimo de la real se trata como la real.
  const esLaReal = (mm: number) => Math.abs(mm - real) < 0.05;
  const tope = Math.max(300, Math.ceil((real * 4) / 50) * 50);
  const sinLluvia = dias.length === 0;

  return (
    <div className={`${tarjeta} p-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-ink-950">Probar con otra lluvia total</p>
        <p className="text-xs text-ink-600">
          Real: {real.toLocaleString("es-AR")} mm
          {sinLluvia ? " (no llovió ningún día)" : ` en ${dias.length} ${dias.length === 1 ? "día" : "días"}: ${dias.map(fechaCorta).join(", ")}`}
        </p>
      </div>
      {sinLluvia ? (
        <p className="mt-2 text-xs text-ink-600">
          Esa semana no llovió: no hay días sobre los cuales repartir otra cantidad de lluvia. Elegí otra semana.
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="range"
              min={0}
              max={tope}
              step={0.1}
              value={borrador}
              onChange={(e) => setBorrador(Number(e.target.value))}
              className="w-full max-w-md accent-clay-500"
              aria-label="Lluvia total de la semana en milímetros"
            />
            <label className="inline-flex items-center gap-1.5 text-sm text-ink-800">
              <input
                type="number"
                min={0}
                max={1000}
                step={0.1}
                value={borrador}
                onChange={(e) => setBorrador(Math.max(0, Math.min(1000, Number(e.target.value) || 0)))}
                className="w-20 rounded-lg border border-paper-300 bg-paper-50 px-2 py-1 text-right font-tabular"
              />
              mm
            </label>
            <button
              className={boton.secundario}
              disabled={simulando || (actual == null ? esLaReal(borrador) : Math.abs(borrador - actual) < 0.05)}
              onClick={() => onAplicar(esLaReal(borrador) ? null : Math.round(borrador * 10) / 10)}
            >
              {simulando ? "Simulando…" : "Recalcular simulación"}
            </button>
            {actual != null && (
              <button
                className={boton.sutil}
                disabled={simulando}
                onClick={() => {
                  setBorrador(real);
                  onAplicar(null);
                }}
              >
                Volver a la lluvia real
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-ink-600">
            Se reparte en los mismos días y proporción que en 2025. El resto de los datos sigue siendo real.
          </p>
        </>
      )}
    </div>
  );
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString("es-AR")} %`);

/**
 * El backtest: la simulacion del sistema -el mismo modelo diario del Pronostico, con el suelo de
 * cada lote- corrida con el clima REAL de los 7 dias previos a la foto, contra el agua de la foto.
 *
 * Se compara agua con agua, en el mismo lugar y el mismo dia. Antes aca se ponia al lado el score
 * de riesgo del lote, que es otra cosa (un indice calculado con el clima de hoy) y exigia haber
 * evaluado el riesgo. Los porcentajes de la comparacion se miden en la grilla del modelo (celdas
 * de ~500 m), por eso el observado puede diferir un poco del que da la foto a 30 m.
 */
function Comparacion({
  lluviaEscenario,
  onReintentar,
  onEscenario,
  escena,
  superficieHa,
  simulacion,
  simulando,
  error,
  nombres,
}: {
  lluviaEscenario: number | null;
  onReintentar: () => void;
  onEscenario: (mm: number | null) => void;
  escena: { fecha: string; anegadoPct: number; anegadoHa: number };
  superficieHa: number;
  simulacion: SimulacionReproduccion | null;
  simulando: boolean;
  error: string | null;
  nombres: Record<string, string>;
}) {
  // Los servicios de relieve y suelo son gratuitos y a veces no contestan a tiempo: el "no
  // disponible" queda en cache como cualquier respuesta, asi que tiene que poder reintentarse.
  if (error) {
    return (
      <div className={`${tarjeta} mt-4 flex flex-wrap items-center justify-between gap-3 p-4`}>
        <p className="text-sm text-ink-800">No se pudo correr la simulación: {error}</p>
        <button className={boton.sutil} onClick={onReintentar} disabled={simulando}>Reintentar</button>
      </div>
    );
  }
  const sim = simulacion?.disponible ? simulacion : null;
  if (simulacion && !simulacion.disponible) {
    return (
      <div className="mt-4 space-y-3">
        <div className={`${tarjeta} flex flex-wrap items-center justify-between gap-3 p-4`}>
          <p className="text-sm text-ink-800">{simulacion.motivoNoDisponible}</p>
          <button className={boton.sutil} onClick={onReintentar} disabled={simulando}>
            {simulando ? "Reintentando…" : "Reintentar"}
          </button>
        </div>
        {lluviaEscenario != null && (
          <button className={boton.sutil} onClick={() => onEscenario(null)}>
            Volver a la lluvia real
          </button>
        )}
      </div>
    );
  }
  const maxLluvia = Math.max(1, ...(sim?.dias.map((d) => d.lluviaMm) ?? [1]));

  return (
    <div className="mt-6 space-y-4">
      {sim && (
        <ControlLluvia
          key={`${escena.fecha}-${sim.lluviaRealMm}`}
          real={sim.lluviaRealMm}
          dias={sim.diasConLluvia}
          actual={lluviaEscenario}
          simulando={simulando}
          onAplicar={onEscenario}
        />
      )}

      {sim && (
        <p className="max-w-3xl text-sm leading-relaxed text-ink-800">{sim.diagnostico}</p>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <div className={`${tarjeta} p-4`}>
          <p className="flex items-center gap-2 text-xs text-ink-600">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLOR_AGUA }} /> Satélite, {fechaCorta(escena.fecha)}
          </p>
          <p className="mt-1 text-3xl font-semibold text-ink-950">{pct(escena.anegadoPct)}</p>
          <p className="text-xs text-ink-600">{ha(escena.anegadoHa)} de {ha(superficieHa)} con agua, a 30 m</p>
          {sim?.total.observadoPct != null && (
            <p className="mt-2 border-t border-paper-200 pt-2 text-xs text-ink-700">
              En celdas del modelo: <strong className="font-tabular">{pct(sim.total.observadoPct)}</strong> (la misma escala que la simulación)
            </p>
          )}
        </div>
        <div className={`${tarjeta} p-4`}>
          <p className="flex items-center gap-2 text-xs text-ink-600">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLOR_AGUA_SIMULADA }} /> Simulación del sistema
          </p>
          <p className="mt-1 text-3xl font-semibold text-ink-950">{sim ? pct(sim.total.simuladoPct) : simulando ? "…" : "—"}</p>
          <p className="text-xs text-ink-600">
            {!sim
              ? "Corriendo con el clima real de esos días"
              : sim.inicio === "IMAGEN_ANTERIOR" && sim.fechaAnterior
                ? `Agua que deja el ${fechaCorta(sim.fecha)}, arrancando con la foto del ${fechaCorta(sim.fechaAnterior)}`
                : sim.diaPicoSimulado
                  ? `Máximo de los 7 días previos (sin foto anterior cercana), el ${fechaCorta(sim.diaPicoSimulado)}`
                  : "Ningún día dejó agua en la simulación"}
          </p>
        </div>
        <div className={`${tarjeta} p-4`}>
          <p className="text-xs text-ink-600">Acierto (0 a 1: aciertos sobre aciertos, omisiones y falsas alarmas)</p>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-700">Modelo</dt>
              <dd className="text-lg font-semibold text-ink-950">{sim?.total.csi != null ? sim.total.csi.toLocaleString("es-AR") : sim ? "—" : "…"}</dd>
            </div>
            {sim?.persistencia && (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-700">Si nada cambiaba desde la foto anterior</dt>
                  <dd className="text-lg font-semibold text-ink-950">
                    {sim.persistencia.csi != null ? sim.persistencia.csi.toLocaleString("es-AR") : "—"}
                  </dd>
                </div>
                <p className="text-xs text-ink-600">
                  Es la vara: si el modelo no le gana, simular no agrega nada sobre mirar la última foto.
                </p>
              </>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-paper-200 pt-2">
              <dt className="text-ink-700">Detección</dt>
              <dd className="text-lg font-semibold text-ink-950">{sim ? pct(sim.total.deteccionPct) : "…"}</dd>
            </div>
            <p className="text-xs text-ink-600">De lo que se vio inundado, qué parte marcó el modelo.</p>
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <dt className="text-ink-700">Falsas alarmas</dt>
              <dd className="text-lg font-semibold text-ink-950">{sim ? pct(sim.total.falsaAlarmaPct) : "…"}</dd>
            </div>
            <p className="text-xs text-ink-600">De lo que marcó el modelo, qué parte estaba seca.</p>
          </dl>
        </div>
      </div>

      {sim && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className={`${tarjeta} p-4`}>
            <p className="mb-3 text-xs text-ink-600">
              {sim.inicio === "IMAGEN_ANTERIOR" && sim.fechaAnterior
                ? `Los ${sim.dias.length} días entre las dos fotos (${fechaCorta(sim.fechaAnterior)} → ${fechaCorta(sim.fecha)}): lluvia y humedad del suelo reales, y superficie con agua en la simulación`
                : `Los ${sim.dias.length} días simulados: lluvia y humedad del suelo reales, y superficie con agua en la simulación`}
            </p>
            <table className="w-full text-xs">
              <thead className="text-ink-600">
                <tr>
                  <th className="pb-1.5 text-left font-medium">Día</th>
                  <th className="pb-1.5 text-left font-medium">Lluvia</th>
                  <th className="pb-1.5 text-right font-medium">Suelo saturado</th>
                  <th className="pb-1.5 text-right font-medium">Simulado con agua</th>
                </tr>
              </thead>
              <tbody className="font-tabular">
                {sim.dias.map((d) => (
                  <tr key={d.fecha} className="border-t border-paper-200">
                    <td className="py-1.5 text-ink-800">{fechaCorta(d.fecha)}</td>
                    <td className="py-1.5">
                      <span className="flex items-center gap-2">
                        <span className="h-2 rounded-full bg-ink-400" style={{ width: `${Math.max(2, (d.lluviaMm / maxLluvia) * 80)}px` }} />
                        <span className="text-ink-700">{d.lluviaMm.toLocaleString("es-AR")} mm</span>
                      </span>
                    </td>
                    <td className="py-1.5 text-right text-ink-700">{pct(d.saturacionSueloPct)}</td>
                    <td className="py-1.5 text-right text-ink-950">{pct(d.simuladoPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-ink-600">
              En esa semana llovieron {sim.lluviaSemanaMm.toLocaleString("es-AR")} mm; en los 30 días previos a la foto,{" "}
              {sim.lluvia30DiasMm.toLocaleString("es-AR")} mm.
            </p>
          </div>

          <div className={`${tarjeta} p-4`}>
            <p className="mb-3 text-xs text-ink-600">Por lote, ese día</p>
            <table className="w-full text-sm">
              <thead className="text-xs text-ink-600">
                <tr>
                  <th className="pb-1.5 text-left font-medium">Lote</th>
                  <th className="pb-1.5 text-right font-medium">Satélite</th>
                  <th className="pb-1.5 text-right font-medium">Simulado</th>
                  <th className="pb-1.5 text-right font-medium">Detección</th>
                </tr>
              </thead>
              <tbody className="font-tabular">
                {sim.porLote.map((l) => (
                  <tr key={l.loteId} className="border-t border-paper-200">
                    <td className="py-1.5 text-ink-800">{nombres[l.loteId] ?? l.nombre ?? "Lote"}</td>
                    <td className="py-1.5 text-right text-ink-950">{pct(l.observadoPct)}</td>
                    <td className="py-1.5 text-right text-ink-950">{pct(l.simuladoPct)}</td>
                    <td className="py-1.5 text-right text-ink-700">{pct(l.deteccionPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs leading-relaxed text-ink-600">
              Medido en la escala del modelo: celdas de ~{Math.round(sim.celdaM)} m, con agua si tienen al menos{" "}
              {sim.umbralLaminaMm} mm de lámina media. La foto pasa por la misma conversión, así que el satélite acá no es el
              porcentaje a 30 m de arriba.
            </p>
          </div>
        </div>
      )}

      {sim && <p className="text-xs text-ink-500">{sim.fuente}.</p>}
    </div>
  );
}
