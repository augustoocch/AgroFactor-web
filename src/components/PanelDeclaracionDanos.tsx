"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Tooltip } from "@/components/Tooltip";
import { api, clasificarError } from "@/lib/api";
import { useToast } from "@/lib/toast-context";
import { InfoModal } from "@/components/InfoModal";
import type { AfectacionSugerida, Activo, CultivoImplantado, Lote } from "@/lib/types";

/**
 * El dato central de una DDJJ real de emergencia agropecuaria (Ley 26.509): el formulario oficial
 * de la Provincia de Buenos Aires pide, en cada línea de cultivo o de bien, un "% de afectación"
 * declarado por el productor. El sistema nunca tuvo dónde cargar ese número — solo calculaba la
 * propensión del lote a inundarse, que es otra cosa. Esta pantalla existe para completar eso.
 */
export function PanelDeclaracionDanos({
  establecimientoId,
  vacio,
}: {
  establecimientoId: string;
  /** Lo que se muestra cuando no hay nada cargado para declarar. */
  vacio: React.ReactNode;
}) {
  const { data: lotes = [] } = useQuery({
    queryKey: ["lotes", establecimientoId],
    queryFn: () => api.get<Lote[]>(`/establecimientos/${establecimientoId}/lotes`),
  });
  const { data: activos = [] } = useQuery({
    queryKey: ["activos", establecimientoId],
    queryFn: () => api.get<Activo[]>(`/establecimientos/${establecimientoId}/activos`),
  });
  const { data: cultivos = [] } = useQuery({
    queryKey: ["cultivos", establecimientoId],
    queryFn: () => api.get<CultivoImplantado[]>(`/establecimientos/${establecimientoId}/cultivos`),
  });

  // Sugerencia de % calculada sobre lo que la simulacion ya midio en cada lote. Es opcional por
  // diseño: si el endpoint falla o no hay evento, la pantalla sigue funcionando exactamente como
  // antes y el productor declara a mano. Nunca bloquea la declaracion.
  const { data: sugerencias = [] } = useQuery({
    queryKey: ["afectacion-sugerida", establecimientoId],
    queryFn: () => api.get<AfectacionSugerida[]>(`/establecimientos/${establecimientoId}/afectacion-sugerida`),
    retry: false,
  });

  const nombreDeLote = (loteId: string | null) => lotes.find((l) => l.id === loteId)?.nombre ?? "sin lote";

  if (activos.length === 0 && cultivos.length === 0) return <>{vacio}</>;

  return (
    <div className="space-y-10">
      {cultivos.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-medium text-ink-950">Cultivos</h2>
          <p className="mt-0.5 text-sm text-ink-600">
            Cuando el sistema registró agua sobre el lote, propone el porcentaje de producción perdida. Tocalo para copiarlo al campo.
          </p>
          <ul className="mt-4 divide-y divide-paper-200 rounded-xl border border-paper-300 bg-paper-50">
            {cultivos.map((c) => (
              <FilaDanoCultivo
                key={c.id}
                cultivo={c}
                nombreLote={nombreDeLote(c.loteId)}
                establecimientoId={establecimientoId}
                sugerencia={sugerencias.find((s) => s.cultivoId === c.id) ?? null}
              />
            ))}
          </ul>
        </section>
      )}

      {activos.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-medium text-ink-950">Activos</h2>
          <ul className="mt-4 divide-y divide-paper-200 rounded-xl border border-paper-300 bg-paper-50">
            {activos.map((a) => (
              <FilaDanoActivo key={a.id} activo={a} nombreLote={nombreDeLote(a.loteAsociadoId)} establecimientoId={establecimientoId} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function FilaDano({
  titulo,
  subtitulo,
  valorGuardado,
  fechaDeclarada,
  guardando,
  onGuardar,
  sugerencia,
}: {
  titulo: string;
  subtitulo: string;
  valorGuardado: number | null;
  fechaDeclarada: string | null;
  guardando: boolean;
  onGuardar: (porcentaje: number) => void;
  sugerencia?: AfectacionSugerida | null;
}) {
  const [valor, setValor] = useState(valorGuardado != null ? String(valorGuardado) : "");
  const numero = Number(valor);
  const esValido = valor !== "" && !Number.isNaN(numero) && numero >= 0 && numero <= 100;
  const cambio = valor !== (valorGuardado != null ? String(valorGuardado) : "");

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5">
      <div>
        <p className="font-medium text-ink-950">{titulo}</p>
        <p className="text-sm text-ink-600">
          {subtitulo}
          {fechaDeclarada && (
            <span> · declarado el {new Date(fechaDeclarada).toLocaleDateString("es-AR")}</span>
          )}
        </p>
        {sugerencia && <Sugerencia sugerencia={sugerencia} onUsar={setValor} />}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          max={100}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="%"
          aria-label={`Porcentaje declarado para ${titulo}`}
          className="w-20 rounded-lg border border-paper-300 bg-paper-50 px-2.5 py-1.5 text-right font-mono text-sm outline-none focus:border-brand-500"
        />
        <span className="text-sm text-ink-600">%</span>
        <button
          onClick={() => onGuardar(numero)}
          disabled={!esValido || !cambio || guardando}
          className="ml-1 rounded-full border border-brand-500 px-3 py-1.5 text-sm font-medium text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-40"
        >
          Guardar
        </button>
      </div>
    </li>
  );
}

/**
 * El porcentaje sugerido de producción perdida, con su cuenta a la vista y un botón para copiarlo
 * al campo. Es uno solo (criterio FAO): donde la planta no llega a cosecha se pierde el 100 %, y la
 * implantación ya invertida está adentro de esa pérdida. Si el motor llegara a mandar un daño
 * aparte (pasturas perennes), se muestra también. El botón solo escribe el número en el campo;
 * guardar sigue siendo un acto explícito del productor.
 */
function Sugerencia({
  sugerencia,
  onUsar,
}: {
  sugerencia: AfectacionSugerida;
  onUsar: (valor: string) => void;
}) {
  if (!sugerencia.haySugerencia) {
    return (
      <p className="mt-1 max-w-xl text-[11px] text-ink-500">{sugerencia.motivo}</p>
    );
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-ink-600">Sugerido:</span>
      <BotonSugerido
        etiqueta="pérdida de producción"
        valor={sugerencia.perdidaProduccionPct}
        onUsar={onUsar}
      />
      <BotonSugerido etiqueta="daño" valor={sugerencia.danoPct} onUsar={onUsar} />
      <InfoModal titulo="De dónde sale este porcentaje" etiqueta="cómo se calculó">
        <p>
          El agua estuvo {sugerencia.diasAnegado} día(s) sobre el lote y llegó a cubrir el{" "}
          {sugerencia.superficieAnegadaPct}% de su superficie, según la simulación hidrológica que el sistema corre y
          guarda todos los días.
        </p>
        <p>
          <strong>Pérdida de producción, {sugerencia.perdidaProduccionPct}%.</strong> {sugerencia.formulaPerdida}
        </p>
        {sugerencia.danoPct != null && (
          <p>
            <strong>Daño, {sugerencia.danoPct}%.</strong> {sugerencia.formulaDano}
          </p>
        )}
        <p className="text-clay-600">{sugerencia.advertencia}</p>
      </InfoModal>
    </div>
  );
}

function BotonSugerido({
  etiqueta,
  valor,
  onUsar,
}: {
  etiqueta: string;
  valor: number | null;
  onUsar: (valor: string) => void;
}) {
  if (valor == null) return null;
  return (
    <Tooltip texto={`Copiar ${valor}% al campo`} subrayado={false} enfocable={false}>
      <button
        onClick={() => onUsar(String(valor))}
        className="rounded-full border border-brand-500/60 bg-brand-100/40 px-2 py-0.5 text-[11px] font-medium text-brand-700 transition-colors hover:bg-brand-100"
      >
        {etiqueta} {valor}%
      </button>
    </Tooltip>
  );
}

function FilaDanoCultivo({
  cultivo,
  nombreLote,
  establecimientoId,
  sugerencia,
}: {
  cultivo: CultivoImplantado;
  nombreLote: string;
  establecimientoId: string;
  sugerencia: AfectacionSugerida | null;
}) {
  const { notificar } = useToast();
  const queryClient = useQueryClient();

  const guardar = useMutation({
    mutationFn: (porcentaje: number) =>
      api.put<CultivoImplantado>(`/cultivos/${cultivo.id}/dano-declarado`, { porcentajeDanoDeclarado: porcentaje }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cultivos", establecimientoId] });
      notificar("exito", "Daño declarado");
    },
    onError: (e) => {
      const { tipo, mensaje } = clasificarError(e);
      notificar(tipo, mensaje);
    },
  });

  return (
    <FilaDano
      titulo={`${cultivo.tipoCultivo} — ${cultivo.estadoFenologico}`}
      subtitulo={`Lote ${nombreLote}`}
      valorGuardado={cultivo.porcentajeDanoDeclarado}
      fechaDeclarada={cultivo.danoDeclaradoEn}
      guardando={guardar.isPending}
      onGuardar={(p) => guardar.mutate(p)}
      sugerencia={sugerencia}
    />
  );
}

function FilaDanoActivo({
  activo,
  nombreLote,
  establecimientoId,
}: {
  activo: Activo;
  nombreLote: string;
  establecimientoId: string;
}) {
  const { notificar } = useToast();
  const queryClient = useQueryClient();

  const guardar = useMutation({
    mutationFn: (porcentaje: number) =>
      api.put<Activo>(`/activos/${activo.id}/dano-declarado`, { porcentajeDanoDeclarado: porcentaje }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activos", establecimientoId] });
      notificar("exito", "Daño declarado");
    },
    onError: (e) => {
      const { tipo, mensaje } = clasificarError(e);
      notificar(tipo, mensaje);
    },
  });

  return (
    <FilaDano
      titulo={activo.nombre}
      subtitulo={`Lote ${nombreLote}`}
      valorGuardado={activo.porcentajeDanoDeclarado}
      fechaDeclarada={activo.danoDeclaradoEn}
      guardando={guardar.isPending}
      onGuardar={(p) => guardar.mutate(p)}
    />
  );
}
