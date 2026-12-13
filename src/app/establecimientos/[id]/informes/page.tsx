"use client";

import { use } from "react";
import { EncabezadoPantalla } from "@/components/EncabezadoPantalla";
import { PanelReportes } from "@/components/PanelReportes";
import { PasosDespuesDelEvento } from "@/components/PasosDespuesDelEvento";

/**
 * Salida documental: el informe de emergencia agropecuaria y todo lo emitido. Lo que falta para
 * generarlo (agua, plan, CUIT, RENSPA) se lista en el panel, con el enlace para resolverlo.
 */
export default function InformesPage({ params }: PageProps<"/establecimientos/[id]/informes">) {
  const { id } = use(params);
  return (
    <div>
      <EncabezadoPantalla
        segmento="informes"
        titulo="Informes"
        descripcion="Documentos en PDF armados con lo que el sistema ya sabe de tu campo, para presentar ante un organismo o una aseguradora."
      />

      <PasosDespuesDelEvento establecimientoId={id} actual="informes" />

      <PanelReportes establecimientoId={id} />
    </div>
  );
}
