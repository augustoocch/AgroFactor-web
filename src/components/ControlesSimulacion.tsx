"use client";

import { useId } from "react";
import { LIMITES_SIMULACION } from "@/lib/escenario-sugerido";

export interface ParametrosSimulacion {
  escenarioLluviaMm: number;
  horas: number;
  vientoKmh: number;
  direccionVientoDeg: number;
  lluvia5DiasMm: number;
  humedadSueloM3m3: number;
}

// Humedad a la que el perfil ya no admite mas agua. Es el mismo tope que usa el calculo, y sirve
// para mostrar la humedad como "que tan lleno esta el suelo" en vez de en m3/m3.
const HUMEDAD_SATURACION_M3M3 = 0.45;

const PUNTOS_CARDINALES = [
  { deg: 0, etiqueta: "N" },
  { deg: 45, etiqueta: "NE" },
  { deg: 90, etiqueta: "E" },
  { deg: 135, etiqueta: "SE" },
  { deg: 180, etiqueta: "S" },
  { deg: 225, etiqueta: "SO" },
  { deg: 270, etiqueta: "O" },
  { deg: 315, etiqueta: "NO" },
];

export function rosaDeLosVientos(deg: number): string {
  const indice = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return PUNTOS_CARDINALES[indice].etiqueta;
}

export function Deslizador({
  etiqueta,
  valor,
  min,
  max,
  paso,
  unidad,
  ayuda,
  formatearValor,
  onChange,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  paso: number;
  unidad: string;
  ayuda?: string;
  /** Para los controles cuyo valor interno no se puede mostrar tal cual (ver la humedad del
      suelo, que se maneja en m3/m3 y en pantalla va como porcentaje del perfil ocupado). */
  formatearValor?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-ink-800">
          {etiqueta}
        </label>
        <span className="font-mono text-xs text-brand-700">
          {formatearValor ? formatearValor(valor) : `${valor}${unidad}`}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={paso}
        value={valor}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand-600"
      />
      {ayuda && <p className="text-[10px] leading-tight text-ink-600">{ayuda}</p>}
    </div>
  );
}

export function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border border-paper-300 bg-paper-50 p-3">
      <p className="text-[10px] font-medium uppercase tracking-wide text-brand-600">{titulo}</p>
      {children}
    </div>
  );
}

interface PropsControles {
  parametros: ParametrosSimulacion;
  onCambiar: (p: ParametrosSimulacion) => void;
}

/** Lo unico que hace falta para armar un escenario: cuanta lluvia y en cuantas horas. */
export function ControlesSimples({ parametros, onCambiar }: PropsControles) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Deslizador
        etiqueta="Cuánta lluvia"
        valor={parametros.escenarioLluviaMm}
        {...LIMITES_SIMULACION.lluviaMm}
        unidad=" mm"
        ayuda="No cae pareja: se reparte a lo largo de la tormenta como lo hace una de verdad."
        onChange={(v) => onCambiar({ ...parametros, escenarioLluviaMm: v })}
      />
      <Deslizador
        etiqueta="En cuántas horas"
        valor={parametros.horas}
        {...LIMITES_SIMULACION.horas}
        unidad=" horas"
        onChange={(v) => onCambiar({ ...parametros, horas: v })}
      />
    </div>
  );
}

/** Para quien quiere afinar el escenario: como llega el suelo y como sopla el viento. */
export function ControlesAvanzados({ parametros, onCambiar }: PropsControles) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Grupo titulo="Cómo llega el suelo">
        <Deslizador
          etiqueta="Lluvia de los 5 días anteriores"
          valor={parametros.lluvia5DiasMm}
          {...LIMITES_SIMULACION.lluvia5DiasMm}
          unidad=" mm"
          ayuda="Sobre un suelo ya mojado, la misma lluvia deja más agua arriba."
          onChange={(v) => onCambiar({ ...parametros, lluvia5DiasMm: v })}
        />
        <Deslizador
          etiqueta="Humedad del suelo"
          valor={parametros.humedadSueloM3m3}
          min={0.05}
          max={0.45}
          paso={0.01}
          unidad=""
          formatearValor={(v) => `${Math.round((v / HUMEDAD_SATURACION_M3M3) * 100)}% lleno`}
          ayuda="Cuánta agua tiene el suelo antes de la primera gota. Al 100 % ya no le entra una gota más."
          onChange={(v) => onCambiar({ ...parametros, humedadSueloM3m3: v })}
        />
      </Grupo>

      <Grupo titulo="Viento">
        <Deslizador
          etiqueta="Velocidad del viento"
          valor={parametros.vientoKmh}
          min={0}
          max={80}
          paso={1}
          unidad=" km/h"
          ayuda="Seca más rápido el suelo y empuja el agua que queda en superficie."
          onChange={(v) => onCambiar({ ...parametros, vientoKmh: v })}
        />
        <Deslizador
          etiqueta={`Dirección del viento (${rosaDeLosVientos(parametros.direccionVientoDeg)})`}
          valor={parametros.direccionVientoDeg}
          min={0}
          max={350}
          paso={10}
          unidad="°"
          onChange={(v) => onCambiar({ ...parametros, direccionVientoDeg: v })}
        />
      </Grupo>
    </div>
  );
}
