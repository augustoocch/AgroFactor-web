import { describe, expect, it } from "vitest";
import { explicarFactores, nivelRiesgo } from "@/lib/explicar-riesgo";
import type { EvaluacionRiesgo } from "@/lib/types";

type Factores = EvaluacionRiesgo["factores"];

const FACTORES_MINIMOS: Factores = {
  elevacionPercentil: null,
  antecedentesHistoricos: 0,
  tipoSueloScore: 0.8,
  precipitacionRecienteMm: null,
  precipitacionPronosticadaMm: null,
  moduladorEnso: null,
  faseEnso: null,
  saturacionRegionalProxy: null,
  probabilidadEventoExtremoPct: null,
};

function lecturaDe(factores: Partial<Factores>, etiqueta: string, antecedentes: number | null = null): string | undefined {
  return explicarFactores({ ...FACTORES_MINIMOS, ...factores }, antecedentes).find((r) => r.etiqueta === etiqueta)?.lectura;
}

describe("nivelRiesgo", () => {
  it.each([
    [0, "bajo"],
    [0.329, "bajo"],
    [0.33, "medio"],
    [0.659, "medio"],
    [0.66, "alto"],
    [1, "alto"],
  ] as const)("%f es %s", (score, nivel) => {
    expect(nivelRiesgo(score)).toBe(nivel);
  });
});

describe("explicarFactores", () => {
  it("con lo mínimo muestra los cinco renglones fijos", () => {
    const etiquetas = explicarFactores(FACTORES_MINIMOS, null).map((r) => r.etiqueta);
    expect(etiquetas).toEqual([
      "Posición en el terreno",
      "Se anegó antes",
      "Absorción del suelo",
      "Lluvia de los últimos 90 días",
      "Lluvia esperada en los próximos días",
    ]);
  });

  it("con todos los datos agrega zona, año y lluvia extrema", () => {
    const renglones = explicarFactores(
      { ...FACTORES_MINIMOS, saturacionRegionalProxy: 0.5, faseEnso: "NEUTRAL", probabilidadEventoExtremoPct: 12 },
      3,
    );
    expect(renglones).toHaveLength(8);
  });

  it("un percentil alto se lee como lote bajo, no al revés", () => {
    expect(lecturaDe({ elevacionPercentil: 0.72 }, "Posición en el terreno")).toBe("Es de lo más bajo del entorno");
    expect(lecturaDe({ elevacionPercentil: 0.5 }, "Posición en el terreno")).toBe("Está a media altura del entorno");
    expect(lecturaDe({ elevacionPercentil: 0.1 }, "Posición en el terreno")).toBe("Es de lo más alto del entorno");
  });

  it("sin elevación lo dice en vez de inventar una posición", () => {
    expect(lecturaDe({}, "Posición en el terreno")).toBe("No se pudo medir en este momento");
  });

  it("cuenta los antecedentes cargados, cero incluido", () => {
    expect(lecturaDe({}, "Se anegó antes", 0)).toBe("0 de los últimos 10 años");
    expect(lecturaDe({}, "Se anegó antes", null)).toBe("Sin antecedentes cargados");
  });

  it("la absorción usa los cortes de la Curva Número y no los tercios", () => {
    expect(lecturaDe({ tipoSueloScore: 0.91 }, "Absorción del suelo")).toBe("Absorbe poco: el agua tiende a quedarse arriba");
    expect(lecturaDe({ tipoSueloScore: 0.86 }, "Absorción del suelo")).toBe("Absorbe parte del agua, el resto escurre");
    expect(lecturaDe({ tipoSueloScore: 0.79 }, "Absorción del suelo")).toBe("Absorbe bien la lluvia");
  });

  it("redondea los milímetros y distingue cero de sin dato", () => {
    expect(lecturaDe({ precipitacionRecienteMm: 123.6 }, "Lluvia de los últimos 90 días")).toBe("124 mm");
    expect(lecturaDe({ precipitacionPronosticadaMm: 0 }, "Lluvia esperada en los próximos días")).toBe("0 mm");
    expect(lecturaDe({}, "Lluvia esperada en los próximos días")).toBe("Sin dato");
  });

  it("traduce la carga de agua de la zona en palabras", () => {
    expect(lecturaDe({ saturacionRegionalProxy: 0.8 }, "Agua acumulada en la zona")).toBe("La zona viene muy cargada de agua");
    expect(lecturaDe({ saturacionRegionalProxy: 0.4 }, "Agua acumulada en la zona")).toBe("La zona viene con agua acumulada normal");
    expect(lecturaDe({ saturacionRegionalProxy: 0 }, "Agua acumulada en la zona")).toBe("La zona viene seca");
  });

  it("explica la fase ENSO y la chance de lluvia extrema", () => {
    expect(lecturaDe({ faseEnso: "LA_NINA" }, "Contexto del año")).toMatch(/^La Niña/);
    expect(lecturaDe({ probabilidadEventoExtremoPct: 7.4 }, "Chance de una lluvia fuera de lo común")).toBe("7%");
  });
});
