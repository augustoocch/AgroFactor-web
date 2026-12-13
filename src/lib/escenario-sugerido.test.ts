import { describe, expect, it } from "vitest";
import { ajustarAlControl, coincideConSugerido, escenarioSugerido, LIMITES_SIMULACION } from "./escenario-sugerido";

const BASE = { escenarioLluviaMm: 60, horas: 24, lluvia5DiasMm: 20, vientoKmh: 12 };

describe("ajustarAlControl", () => {
  it("redondea al paso y respeta los limites", () => {
    expect(ajustarAlControl(37, LIMITES_SIMULACION.lluviaMm)).toBe(35);
    expect(ajustarAlControl(900, LIMITES_SIMULACION.lluviaMm)).toBe(300);
    expect(ajustarAlControl(-4, LIMITES_SIMULACION.lluvia5DiasMm)).toBe(0);
  });
});

describe("escenarioSugerido", () => {
  it("toma la lluvia y la lluvia previa del dia, ajustadas al control, y conserva el resto", () => {
    const e = escenarioSugerido(BASE, { precipitacionMm: 36.7, lluviaPrevia5DiasMm: 12 });
    expect(e).toEqual({ ...BASE, escenarioLluviaMm: 35, lluvia5DiasMm: 10 });
  });

  it("nunca sugiere 0 mm: 1 mm sube al primer paso del control", () => {
    expect(escenarioSugerido(BASE, { precipitacionMm: 1, lluviaPrevia5DiasMm: 0 }).escenarioLluviaMm).toBe(5);
  });
});

describe("coincideConSugerido", () => {
  it("compara solo lo que decide el sugerido", () => {
    const sugerido = escenarioSugerido(BASE, { precipitacionMm: 37, lluviaPrevia5DiasMm: 20 });
    const conOtroViento = { ...sugerido, vientoKmh: 40 };
    expect(coincideConSugerido(conOtroViento, sugerido)).toBe(true);
    expect(coincideConSugerido({ ...sugerido, horas: 48 }, sugerido)).toBe(false);
  });
});
