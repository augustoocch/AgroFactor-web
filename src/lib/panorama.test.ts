import { describe, expect, it } from "vitest";
import { accionPrincipal, cuandoFue, diaLargo, horasHastaElPico, lotesContradichos, resumenSemana } from "./panorama";

function dia(fecha: string, laminaMaximaMm: number, horaPico = 15) {
  return { fecha, laminaMaximaMm, horaPico };
}

const SIETE_DIAS_SECOS = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"].map(
  (f) => dia(f, 0),
);

const BASE = {
  dias: SIETE_DIAS_SECOS,
  pronosticoOk: true,
  alertas: [],
  lotes: 2,
  sinEvaluar: 0,
  activos: 3,
  hoy: "2026-12-05",
  ahora: new Date(2026, 11, 5, 10, 0),
};

function alerta(loteId: string, fecha: string, horasHastaPico = 20) {
  return { loteId, fecha, generadaEn: new Date(2026, 11, 5, 8, 0).toISOString(), horasHastaPico };
}

describe("resumenSemana", () => {
  it("sin agua en los 7 dias y todo evaluado: dice que esta calmo", () => {
    const r = resumenSemana(BASE);
    expect(r.estado).toBe("calmo");
    expect(r.titulo).toContain("Sin agua prevista");
    expect(r.titulo).toContain("7 días");
    expect(r.titulo).not.toContain("48 horas");
  });

  it("agua en 5 dias con un lote sin evaluar: el titulo nombra el dia y no afirma que no hay agua", () => {
    const dias = SIETE_DIAS_SECOS.map((d) => (d.fecha === "2026-12-09" ? dia(d.fecha, 120) : d));
    const r = resumenSemana({ ...BASE, dias, sinEvaluar: 1 });
    expect(r.estado).toBe("agua");
    expect(r.titulo).toContain("miércoles");
    expect(r.titulo).not.toContain("Sin agua");
    expect(r.primerDia).toBe("2026-12-09");
  });

  it("con alerta vigente: el titulo cuenta los lotes alertados y el dia", () => {
    const dias = SIETE_DIAS_SECOS.map((d) => (d.fecha === "2026-12-06" ? dia(d.fecha, 50) : d));
    const r = resumenSemana({
      ...BASE,
      dias,
      alertas: [alerta("a", "2026-12-06"), alerta("b", "2026-12-06"), alerta("a", "2026-12-07")],
    });
    expect(r.estado).toBe("agua");
    expect(r.loteAlertados).toBe(2);
    expect(r.titulo).toContain("mañana");
    expect(r.titulo).toContain("2 lotes");
  });

  it("agua en el pronostico y sin alertas: habla de tu campo, no de lotes", () => {
    const dias = SIETE_DIAS_SECOS.map((d) => (d.fecha === "2026-12-09" ? dia(d.fecha, 120) : d));
    const r = resumenSemana({ ...BASE, dias });
    expect(r.titulo).toContain("tu campo");
    expect(r.loteAlertados).toBe(0);
  });

  it("alerta sin pronostico disponible: usa el dia de la alerta", () => {
    const r = resumenSemana({ ...BASE, dias: [], pronosticoOk: false, alertas: [alerta("a", "2026-12-05")] });
    expect(r.estado).toBe("agua");
    expect(r.titulo).toContain("hoy");
    expect(r.titulo).toContain("un lote");
  });

  it("sin agua pero con lote sin evaluar: dice que falta calcular, nunca 'Sin agua'", () => {
    const r = resumenSemana({ ...BASE, sinEvaluar: 1 });
    expect(r.estado).toBe("falta");
    expect(r.titulo).not.toContain("Sin agua");
    expect(r.bajada).toContain("Calcular ahora");
  });

  it("pronostico no disponible y sin alertas: no afirma nada", () => {
    const r = resumenSemana({ ...BASE, dias: [], pronosticoOk: false });
    expect(r.estado).toBe("sinPronostico");
    expect(r.titulo).not.toContain("Sin agua");
  });

  it("pronostico disponible pero sin dias: no afirma 'Sin agua' ni '0 días'", () => {
    const r = resumenSemana({ ...BASE, dias: [] });
    expect(r.estado).toBe("sinPronostico");
    expect(r.titulo).not.toContain("Sin agua");
    expect(r.titulo).not.toContain("0 días");
  });

  it("la bajada cuenta las horas desde ahora, no desde que se emitio la alerta", () => {
    const dias = SIETE_DIAS_SECOS.map((d) => (d.fecha === "2026-12-05" ? dia(d.fecha, 50) : d));
    const r = resumenSemana({ ...BASE, dias, alertas: [alerta("a", "2026-12-05", 20)] });
    expect(r.bajada).toContain("unas 18 horas");
  });

  it("si el pico de la alerta ya paso, no promete horas", () => {
    const dias = SIETE_DIAS_SECOS.map((d) => (d.fecha === "2026-12-05" ? dia(d.fecha, 50) : d));
    const r = resumenSemana({ ...BASE, dias, alertas: [alerta("a", "2026-12-05", 1)] });
    expect(r.bajada).not.toContain("horas");
  });

  it("sin lotes: invita a dibujar el campo", () => {
    const r = resumenSemana({ ...BASE, lotes: 0 });
    expect(r.estado).toBe("sinCampo");
    expect(r.titulo).toContain("dibujar");
  });
});

describe("horasHastaElPico", () => {
  const ahora = new Date(2026, 11, 5, 10, 0);
  it("toma el pico mas cercano que todavia no paso", () => {
    expect(horasHastaElPico([alerta("a", "2026-12-05", 1), alerta("b", "2026-12-05", 30)], ahora)).toBe(28);
  });
  it("sin alertas o con todos los picos pasados devuelve null", () => {
    expect(horasHastaElPico([], ahora)).toBeNull();
    expect(horasHastaElPico([alerta("a", "2026-12-05", 1)], ahora)).toBeNull();
  });
});

describe("diaLargo", () => {
  it("escribe el dia de la semana y el numero sin correrse por la zona horaria", () => {
    expect(diaLargo("2026-12-09")).toBe("miércoles 9");
    expect(diaLargo("2026-12-05")).toBe("sábado 5");
  });
});

describe("cuandoFue", () => {
  const ahora = new Date(2026, 11, 5, 14, 5);
  it("hoy, ayer y fecha corta", () => {
    expect(cuandoFue(new Date(2026, 11, 5, 8, 10).getTime(), ahora)).toBe("hoy 08:10");
    expect(cuandoFue(new Date(2026, 11, 4, 8, 10).getTime(), ahora)).toBe("ayer 08:10");
    expect(cuandoFue(new Date(2026, 10, 28, 8, 10).getTime(), ahora)).toBe("28 nov 08:10");
  });
});

describe("lotesContradichos", () => {
  const lotes = [
    { id: "a", antecedentesAnegamientoUltimos10Anios: 0 },
    { id: "b", antecedentesAnegamientoUltimos10Anios: 3 },
    { id: "c", antecedentesAnegamientoUltimos10Anios: null },
  ];
  it("marca los lotes donde el satelite vio agua y los antecedentes dicen 0", () => {
    const reproduccion = {
      lotes: [
        { loteId: "a", huboAnegamiento: true },
        { loteId: "b", huboAnegamiento: true },
        { loteId: "c", huboAnegamiento: true },
      ],
    };
    expect(lotesContradichos(lotes, reproduccion).map((l) => l.id)).toEqual(["a", "c"]);
  });
  it("sin reproduccion no hay contradiccion", () => {
    expect(lotesContradichos(lotes, null)).toEqual([]);
  });
  it("lote sin agua en el satelite no se marca", () => {
    expect(lotesContradichos(lotes, { lotes: [{ loteId: "a", huboAnegamiento: false }] })).toEqual([]);
  });
});

describe("accionPrincipal", () => {
  it("una accion por estado", () => {
    expect(accionPrincipal("agua")).toEqual({ texto: "Ver el plan de acción", segmento: "plan-accion" });
    expect(accionPrincipal("falta")).toEqual({ texto: "Calcular ahora", segmento: null });
    expect(accionPrincipal("calmo")).toEqual({ texto: "Ver el pronóstico", segmento: "pronostico" });
    expect(accionPrincipal("sinPronostico")).toEqual({ texto: "Ver el pronóstico", segmento: "pronostico" });
    expect(accionPrincipal("sinCampo")).toBeNull();
  });
});
