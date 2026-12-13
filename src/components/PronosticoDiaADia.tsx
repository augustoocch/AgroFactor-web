"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useState } from "react";
import { InfoModal } from "@/components/InfoModal";
import { opcionesPronosticoCampo, opcionesPronosticoLote } from "@/lib/hooks";
import { diaLargo } from "@/lib/panorama";
import {
  aguaDelDia,
  ETIQUETA_NIVEL,
  fraseDelDia,
  mmDelDia,
  nivelDelDia,
  probabilidadEnPalabras,
  SUELO_EN_PALABRAS,
  type NivelDelDia,
} from "@/lib/pronostico-frases";
import type { DiaAnalizado, Lote } from "@/lib/types";

const MapaIsobandas = dynamic(() => import("@/components/MapaIsobandas").then((m) => m.MapaIsobandas), {
  ssr: false,
});

const COLOR_NIVEL: Record<NivelDelDia, string> = {
  alto: "var(--color-risk-alto)",
  medio: "var(--color-risk-medio)",
  bajo: "var(--color-clay-500)",
  sin: "var(--color-ink-400)",
};

const SIMBOLO_NIVEL: Record<NivelDelDia, string> = {
  alto: "▲",
  medio: "◆",
  bajo: "●",
  sin: "○",
};

/**
 * Por que ese dia no tiene manchas en el mapa. Son dos causas distintas y confundirlas hace
 * pensar que la pantalla esta rota: o no llueve, o llueve pero el suelo se lo absorbe.
 */
function motivoSinBandas(dia: DiaAnalizado): string {
  if (dia.precipitacionMm <= 0) {
    return "No se espera lluvia este día, así que no hay agua que se acumule.";
  }
  return (
    `Se esperan ${mmDelDia(dia.precipitacionMm)}, pero el suelo llega ` +
    `${SUELO_EN_PALABRAS[dia.condicionHumedadAntecedente] ?? "sin saturar"} y los absorbe: no queda agua en superficie.`
  );
}

/**
 * El dia en una oracion, en el orden en que se encadena: cuanto llueve, como llega el suelo, que
 * queda arriba. Es lo que antes habia que reconstruir leyendo diecisiete casilleros.
 */
function resumenDelDia(dia: DiaAnalizado): string {
  if (dia.precipitacionMm <= 0) return "No se espera lluvia, así que no hay agua que se acumule.";
  const prob = dia.probabilidadLluviaPct != null ? ` (${probabilidadEnPalabras(dia.probabilidadLluviaPct)})` : "";
  const suelo = SUELO_EN_PALABRAS[dia.condicionHumedadAntecedente] ?? "sin dato de humedad";
  const lluvia = `Se esperan ${mmDelDia(dia.precipitacionMm)}${prob} y el suelo llega ${suelo}.`;
  if (dia.laminaMaximaMm <= 0) return `${lluvia} El suelo los absorbe: no queda agua en superficie.`;
  return (
    `${lluvia} Quedaría hasta ${aguaDelDia(dia)} de agua sobre el ${dia.superficieAnegadaPct.toFixed(0)}% ` +
    `de la superficie, con el momento más alto a las ${dia.horaPico} horas.`
  );
}

function Celda({
  etiqueta,
  valor,
  unidad,
  ayuda,
}: {
  etiqueta: string;
  valor: string | number | null;
  unidad?: string;
  /** Explicacion opcional detras de un boton "i", para los valores que no se explican solos. */
  ayuda?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-paper-300 bg-paper-50 px-2.5 py-1.5">
      <div className="flex items-center gap-1">
        <span className="text-[10px] uppercase tracking-wide text-ink-600">{etiqueta}</span>
        {ayuda}
      </div>
      <p className="font-mono text-sm text-ink-950">
        {valor ?? "—"}
        {valor !== null && unidad ? <span className="text-[11px] text-ink-600">{unidad}</span> : null}
      </p>
    </div>
  );
}

interface Props {
  /** Uno u otro: define si el pronostico es de un lote o del predio entero. */
  loteId?: string;
  establecimientoId?: string;
  /** Poligonos a dibujar como referencia debajo de las isobandas. */
  lotes: Lote[];
  dias?: number;
}

export function PronosticoDiaADia({ loteId, establecimientoId, lotes, dias = 7 }: Props) {
  const [indice, setIndice] = useState(0);

  const { data, isPending, isError } = useQuery(
    loteId ? opcionesPronosticoLote(loteId, dias) : opcionesPronosticoCampo(establecimientoId ?? "", dias),
  );

  if (isPending) {
    return (
      <div className="space-y-3">
        <div className="flex gap-1.5">
          {Array.from({ length: dias }).map((_, i) => (
            <div key={i} className="h-[4.5rem] flex-1 animate-pulse rounded-xl bg-paper-200" />
          ))}
        </div>
        <div className="h-[46vh] w-full animate-pulse rounded-2xl bg-paper-200" />
      </div>
    );
  }

  if (isError || !data?.disponible) {
    return (
      <p className="rounded-2xl border border-dashed border-paper-300 p-6 text-center text-sm text-ink-600">
        {data?.motivoNoDisponible ?? "No se pudo calcular el pronóstico día a día."}
      </p>
    );
  }

  const dia = data.dias[Math.min(indice, data.dias.length - 1)];

  return (
    <div className="space-y-3">
      {/* Una fila por dia, en una frase: antes eran cuatro filas de letra chica por tarjeta. El nivel
          va con texto y simbolo, no solo con color. */}
      <ul className="space-y-1.5">
        {data.dias.map((d, i) => {
          const nivel = nivelDelDia(d);
          const activo = i === indice;
          return (
            <li key={d.fecha}>
              <button
                onClick={() => setIndice(i)}
                aria-pressed={activo}
                className={`flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-left text-sm text-ink-900 transition-colors ${
                  activo ? "border-brand-500 bg-brand-100" : "border-paper-300 bg-paper-50 hover:border-brand-500"
                }`}
              >
                <span
                  className="inline-flex w-28 shrink-0 items-center gap-1.5 text-xs font-medium"
                  style={{ color: COLOR_NIVEL[nivel] }}
                >
                  <span aria-hidden="true">{SIMBOLO_NIVEL[nivel]}</span>
                  {ETIQUETA_NIVEL[nivel]}
                </span>
                <span className="min-w-0 flex-1">{fraseDelDia(d)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <MapaIsobandas lotes={lotes} bandas={dia.bandas} unidad="mm" motivoSinBandas={motivoSinBandas(dia)} />

      {/* El dia elegido, primero en una oracion: es lo que cualquiera necesita saber. La cadena
          tecnica completa (meteorologia → suelo → balance de agua) queda plegada para el asesor
          que quiere auditarla; antes eran diecisiete casilleros abiertos para todo el mundo. */}
      <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-600">
          {diaLargo(dia.fecha)}
        </p>
        <p className="mt-1 max-w-3xl text-[0.95rem] leading-relaxed text-ink-900">{resumenDelDia(dia)}</p>

        <details className="group mt-4 border-t border-paper-200 pt-3">
          <summary className="cursor-pointer list-none text-sm font-medium text-brand-700 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Ver el detalle técnico del día</span>
            <span className="hidden group-open:inline">Ocultar el detalle técnico</span>
          </summary>
          <div className="mt-3 space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-600">Tiempo</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
              <Celda etiqueta="Lluvia" valor={mmDelDia(dia.precipitacionMm)} />
              <Celda
                etiqueta="Probabilidad"
                valor={dia.probabilidadLluviaPct?.toFixed(0) ?? null}
                unidad="%"
                ayuda={
                  <InfoModal titulo="Qué significa esta probabilidad">
                    <p>
                      Es el pico de <strong>una hora</strong>, no la chance del día entero.
                    </p>
                    <p>
                      Por eso un día puede tener más probabilidad y menos lluvia: tiene una hora con algo de chance,
                      pero el modelo no llega a producir agua en ninguna.
                    </p>
                    <p className="text-ink-600">Para decidir, mirá los milímetros. Esto dice cuánta confianza tenerles.</p>
                  </InfoModal>
                }
              />
              <Celda etiqueta="Temp máx / mín" valor={`${dia.tempMaxC?.toFixed(0) ?? "—"}/${dia.tempMinC?.toFixed(0) ?? "—"}`} unidad="°C" />
              <Celda etiqueta="Humedad" valor={dia.humedadMediaPct?.toFixed(0) ?? null} unidad="%" />
              <Celda etiqueta="Viento / ráfaga" valor={`${dia.vientoMaxKmh?.toFixed(0) ?? "—"}/${dia.vientoRafagaKmh?.toFixed(0) ?? "—"}`} unidad=" km/h" />
              <Celda etiqueta="Radiación" valor={dia.radiacionSolarMj?.toFixed(1) ?? null} unidad=" MJ" />
            </div>

            <p className="pt-1 text-[11px] font-medium uppercase tracking-wide text-ink-600">Suelo y agua</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
              <Celda etiqueta="Lluvia de los 5 días anteriores" valor={mmDelDia(dia.lluviaPrevia5DiasMm)} />
              <Celda
                etiqueta="Suelo al llegar"
                valor={SUELO_EN_PALABRAS[dia.condicionHumedadAntecedente] ?? dia.condicionHumedadAntecedente}
              />
              <Celda etiqueta="Agua máxima" valor={aguaDelDia(dia)} />
              <Celda etiqueta="Superficie anegada" valor={dia.superficieAnegadaPct.toFixed(0)} unidad="%" />
              <Celda etiqueta="Pico" valor={dia.laminaMaximaMm > 0 ? `${dia.horaPico}` : null} unidad=" h" />
              <Celda etiqueta="Agua que absorbe el suelo" valor={mmDelDia(dia.infiltracionMediaMm)} />
              <Celda etiqueta="Entra desde afuera" valor={mmDelDia(dia.aporteExternoMm)} />
              <Celda etiqueta="Escurre fuera" valor={mmDelDia(dia.escurrimientoFueraDelLoteMm)} />
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
