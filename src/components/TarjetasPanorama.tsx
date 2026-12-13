import Link from "next/link";
import { boton, enlace, tarjeta } from "@/lib/estilos";
import { rutaDe } from "@/lib/navegacion";
import { cuandoFue, diaLargo, diasHasta, horasHastaElPico, type ResumenSemana } from "@/lib/panorama";
import type { Alerta, PlanAccion } from "@/lib/types";

const ROTULO = "text-xs font-medium uppercase tracking-[0.08em] text-brand-600";
const PIE = "mt-auto pt-4 text-xs text-ink-500";

interface Props {
  establecimientoId: string;
  resumen: ResumenSemana;
  alertas: Alerta[];
  plan: PlanAccion | undefined;
  hayActivos: boolean;
  /** Momento (ms) en que se consulto el pronostico dia a dia, para decir de cuando es lo que se ve. */
  pronosticoConsultadoEn: number | null;
}

/**
 * Las tres respuestas del Panorama, una al lado de la otra: que se anega y cuando, cuanta plata
 * esta en riesgo y que hacer primero. Todas salen del mismo resumen que el titular de la pantalla,
 * y cada una dice de cuando es su dato.
 */
export function TarjetasPanorama({
  establecimientoId,
  resumen,
  alertas,
  plan,
  hayActivos,
  pronosticoConsultadoEn,
}: Props) {
  return (
    <section aria-label="Resumen de la semana" className="mb-10 grid gap-4 lg:grid-cols-3">
      <TarjetaQueSeAnega
        establecimientoId={establecimientoId}
        resumen={resumen}
        alertas={alertas}
        pronosticoConsultadoEn={pronosticoConsultadoEn}
      />
      <TarjetaPlata plan={plan} hayActivos={hayActivos} establecimientoId={establecimientoId} />
      <TarjetaPrimeraAccion establecimientoId={establecimientoId} resumen={resumen} alertas={alertas} plan={plan} />
    </section>
  );
}

function TarjetaQueSeAnega({
  establecimientoId,
  resumen,
  alertas,
  pronosticoConsultadoEn,
}: {
  establecimientoId: string;
  resumen: ResumenSemana;
  alertas: Alerta[];
  pronosticoConsultadoEn: number | null;
}) {
  const lotesAlertados = [...new Map(alertas.map((a) => [a.loteId, a])).values()];
  const ultimaAlerta = alertas.length > 0 ? Math.max(...alertas.map((a) => new Date(a.generadaEn).getTime())) : null;
  const pie = [
    ultimaAlerta !== null ? `Alerta de ${cuandoFue(ultimaAlerta)}` : null,
    pronosticoConsultadoEn !== null ? `Pronóstico consultado ${cuandoFue(pronosticoConsultadoEn)}` : null,
  ].filter((t): t is string => t !== null);

  return (
    <div className={`${tarjeta} flex flex-col p-5`}>
      <h2 className={ROTULO}>Qué se anega y cuándo</h2>
      {resumen.estado === "agua" && resumen.primerDia ? (
        <>
          <p className="mt-2 font-display text-2xl font-medium leading-tight text-ink-950">{diaLargo(resumen.primerDia)}</p>
          {lotesAlertados.length > 0 ? (
            <ul className="mt-3 space-y-1.5 text-sm">
              {lotesAlertados.slice(0, 4).map((a) => (
                <li key={a.loteId}>
                  <Link href={rutaDe(establecimientoId, `lotes/${encodeURIComponent(a.loteId)}`)} className={enlace}>
                    {a.loteNombre}
                  </Link>
                  <span className="text-ink-600">
                    {" "}
                    · hasta {(a.laminaMaximaEsperadaMm / 10).toFixed(0)} cm sobre el {a.superficieAnegadaPct.toFixed(0)}%
                  </span>
                </li>
              ))}
              {lotesAlertados.length > 4 && (
                <li className="text-ink-600">y {lotesAlertados.length - 4} lotes más</li>
              )}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-700">
              El pronóstico marca agua en tu campo. Todavía no hay una alerta para ningún lote en particular.
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-700">
          {resumen.estado === "falta"
            ? "Todavía no podemos decir qué se anega: falta calcular el riesgo de algún lote."
            : resumen.estado === "sinPronostico"
              ? "No hay pronóstico disponible para revisar en este momento."
              : "No se espera que se anegue nada en los próximos días."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link href={rutaDe(establecimientoId, "pronostico")} className={enlace}>
          Ver el pronóstico día a día
        </Link>
        {alertas.length > 0 && (
          <Link href={rutaDe(establecimientoId, "alertas")} className={enlace}>
            Ver las alertas
          </Link>
        )}
      </div>
      {pie.length > 0 && <p className={PIE}>{pie.join(" · ")}</p>}
    </div>
  );
}

function TarjetaPlata({
  plan,
  hayActivos,
  establecimientoId,
}: {
  plan: PlanAccion | undefined;
  hayActivos: boolean;
  establecimientoId: string;
}) {
  const total = plan ? plan.items.reduce((acc, i) => acc + (i.valorEnRiesgo ?? 0), 0) : 0;

  return (
    <div className={`${tarjeta} flex flex-col p-5`}>
      <h2 className={ROTULO}>Plata en riesgo</h2>
      {!hayActivos ? (
        <>
          <p className="mt-2 font-display text-2xl font-medium leading-tight text-ink-950">Falta cargar activos</p>
          <p className="mt-2 text-sm text-ink-700">Sin hacienda, maquinaria o instalaciones cargadas no se puede estimar.</p>
          <Link href={rutaDe(establecimientoId, "lotes")} className={`${enlace} mt-3 text-sm`}>
            Cargar activos
          </Link>
        </>
      ) : plan && total > 0 ? (
        <>
          <p className="mt-2 font-display text-3xl font-medium tabular-nums text-ink-950">
            USD {Math.round(total).toLocaleString("es-AR")}
          </p>
          <p className="mt-1 text-sm text-ink-600">Estimación, no cifra exacta · entre los {plan.items.length} activos del plan</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-700">Todavía no hay una estimación: el plan de acción no tiene valores en riesgo.</p>
      )}
      {plan && hayActivos && <p className={PIE}>Plan de {cuandoFue(plan.fecha)}</p>}
    </div>
  );
}

function TarjetaPrimeraAccion({
  establecimientoId,
  resumen,
  alertas,
  plan,
}: {
  establecimientoId: string;
  resumen: ResumenSemana;
  alertas: Alerta[];
  plan: PlanAccion | undefined;
}) {
  const hrefPlan = rutaDe(establecimientoId, "plan-accion");
  const primero = plan?.items[0];
  const horas = horasHastaElPico(alertas);
  const dias = resumen.primerDia ? diasHasta(resumen.primerDia) : null;
  const alertaMasNueva = alertas.length > 0 ? Math.max(...alertas.map((a) => new Date(a.generadaEn).getTime())) : null;
  const planViejo = plan && alertaMasNueva !== null && new Date(plan.fecha).getTime() < alertaMasNueva;

  return (
    <div className={`${tarjeta} flex flex-col p-5`}>
      <h2 className={ROTULO}>Qué hacer primero</h2>
      {primero ? (
        <>
          <p className="mt-2 font-display text-2xl font-medium leading-tight text-ink-950">{primero.activoNombre}</p>
          <p className="mt-2 text-sm leading-snug text-ink-700">{primero.recomendacion}</p>
          {horas !== null ? (
            <p className="mt-2 text-sm font-medium text-ink-900">Tenés unas {horas} horas hasta el pico.</p>
          ) : (
            dias !== null && (
              <p className="mt-2 text-sm font-medium text-ink-900">
                {dias === 0 ? "El agua se espera para hoy." : dias === 1 ? "Falta 1 día." : `Faltan ${dias} días.`}
              </p>
            )
          )}
          {planViejo && <p className="mt-1 text-xs text-ink-600">Este plan es anterior a la última alerta.</p>}
          <Link href={hrefPlan} className={`${enlace} mt-3 text-sm`}>
            Ver por qué este orden
          </Link>
          {plan && <p className={PIE}>Plan de {cuandoFue(plan.fecha)}</p>}
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-700">Todavía no se armó el orden de prioridad de tus activos.</p>
          <Link href={hrefPlan} className={`${boton.secundario} mt-4 self-start`}>
            Armar el plan de acción
          </Link>
        </>
      )}
    </div>
  );
}
