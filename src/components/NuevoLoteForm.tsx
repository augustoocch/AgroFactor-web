"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { z } from "zod";
import { api, clasificarError } from "@/lib/api";
import { anilloEnCuenca } from "@/lib/cuenca-salado";
import { useEvaluarLote } from "@/lib/hooks";
import { useToast } from "@/lib/toast-context";
import { AvisoFueraDeCuenca } from "@/components/AvisoFueraDeCuenca";
import { Modal } from "@/components/Modal";
import type { Coordenada, Lote, TipoUso } from "@/lib/types";

const esquemaLote = z.object({
  nombre: z.string().trim().min(1, "Ingresá el nombre del lote"),
  antecedentes: z
    .number("Poné un número entre 0 y 10")
    .int("Poné un número entero entre 0 y 10")
    .min(0, "Poné un número entre 0 y 10")
    .max(10, "Poné un número entre 0 y 10"),
});

interface Props {
  establecimientoId: string;
  anillo: Coordenada[] | null;
  onCerrar: () => void;
  /** Después de guardar (además de cerrar). Cancelar no lo dispara: vuelve a donde estaba. */
  onGuardado?: () => void;
}

/**
 * Se abre cuando EditorDibujo termina un polígono en el mapa (ver MapaEstablecimiento) o cuando se
 * confirman los vertices de CargaPorCoordenadas.
 */
export function NuevoLoteForm({ establecimientoId, anillo, onCerrar, onGuardado }: Props) {
  const queryClient = useQueryClient();
  const { notificar } = useToast();
  const evaluarLote = useEvaluarLote();
  const [nombre, setNombre] = useState("");
  const [tipoUso, setTipoUso] = useState<TipoUso>("PASTURA");
  const [antecedentes, setAntecedentes] = useState<number>(0);
  const idErrorNombre = useId();
  const idErrorAntecedentes = useId();
  const [errores, setErrores] = useState<{ nombre?: string; antecedentes?: string }>({});

  const crearLote = useMutation({
    mutationFn: () =>
      api.post<Lote>(`/establecimientos/${establecimientoId}/lotes`, {
        nombre,
        tipoUso,
        anillo,
        antecedentesAnegamientoUltimos10Anios: antecedentes,
      }),
    onSuccess: (lote) => {
      queryClient.invalidateQueries({ queryKey: ["lotes", establecimientoId] });
      evaluarLote.mutate(lote.id);
      setNombre("");
      setTipoUso("PASTURA");
      setAntecedentes(0);
      setErrores({});
      notificar("exito", "Lote guardado. Calculando su riesgo…");
      onGuardado?.();
      onCerrar();
    },
    onError: (e) => {
      const { tipo, mensaje } = clasificarError(e);
      notificar(tipo, mensaje, tipo === "error-servicio" ? () => crearLote.mutate() : undefined);
    },
  });

  return (
    <Modal abierto={anillo !== null} onCerrar={onCerrar} titulo={`Nuevo lote · ${anillo?.length ?? 0} vértices`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const resultado = esquemaLote.safeParse({ nombre, antecedentes });
          if (!resultado.success) {
            const campos = resultado.error.flatten().fieldErrors;
            setErrores({ nombre: campos.nombre?.[0], antecedentes: campos.antecedentes?.[0] });
            return;
          }
          setErrores({});
          crearLote.mutate();
        }}
        noValidate
        className="space-y-3"
      >
        {anillo !== null && !anilloEnCuenca(anillo) && <AvisoFueraDeCuenca />}
        <div>
          <label className="block text-xs font-medium text-ink-700">Nombre del lote</label>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Potrero norte"
            aria-invalid={errores.nombre ? true : undefined}
            aria-describedby={errores.nombre ? idErrorNombre : undefined}
            className="mt-1 w-full rounded-lg border border-paper-300 bg-paper-50 px-3 py-2 text-sm outline-none focus:border-brand-500"
          />
          {errores.nombre && (
            <p id={idErrorNombre} className="mt-1 text-xs text-risk-alto">
              {errores.nombre}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-700">Tipo de uso</label>
            <select
              value={tipoUso}
              onChange={(e) => setTipoUso(e.target.value as TipoUso)}
              className="mt-1 w-full rounded-lg border border-paper-300 bg-paper-50 px-3 py-2 text-sm outline-none focus:border-brand-500"
            >
              <option value="AGRICULTURA">Agricultura</option>
              <option value="PASTURA">Pastura</option>
              <option value="POTRERO">Potrero</option>
              <option value="MONTE">Monte</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-700">Veces anegado (10 años)</label>
            <input
              type="number"
              min={0}
              max={10}
              aria-invalid={errores.antecedentes ? true : undefined}
              aria-describedby={errores.antecedentes ? idErrorAntecedentes : undefined}
              value={antecedentes}
              onChange={(e) => setAntecedentes(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-paper-300 bg-paper-50 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
            <p className="mt-1 text-[11px] leading-tight text-ink-600">
              En cuántos de los últimos 10 años se anegó. Un lote con historia de agua se evalúa como más expuesto.
            </p>
            {errores.antecedentes && (
              <p id={idErrorAntecedentes} className="mt-1 text-xs text-risk-alto">
                {errores.antecedentes}
              </p>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onCerrar} className="rounded-full border border-paper-300 px-4 py-2 text-sm text-ink-700">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={crearLote.isPending}
            className="rounded-full bg-brand-700 px-4 py-2 text-sm font-medium text-paper-50 disabled:opacity-50"
          >
            Guardar lote
          </button>
        </div>
      </form>
    </Modal>
  );
}
