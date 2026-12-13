import { describe, expect, it } from "vitest";
import { anilloEnCuenca, puntoEnCuenca } from "./cuenca-salado";

describe("puntoEnCuenca", () => {
  it("reconoce puntos dentro de la Cuenca del Salado", () => {
    expect(puntoEnCuenca({ lat: -34.9, lon: -60.02 })).toBe(true); // Chivilcoy
    expect(puntoEnCuenca({ lat: -35.75, lon: -57.9 })).toBe(true); // Chascomús
  });

  it("reconoce puntos fuera de la cuenca", () => {
    expect(puntoEnCuenca({ lat: -32.89, lon: -68.84 })).toBe(false); // Mendoza
    expect(puntoEnCuenca({ lat: -31.42, lon: -64.18 })).toBe(false); // Córdoba
    expect(puntoEnCuenca({ lat: -36.78, lon: -59.86 })).toBe(false); // Azul
  });
});

describe("anilloEnCuenca", () => {
  const anilloEn = (lat: number, lon: number) => [
    { lat, lon },
    { lat: lat + 0.01, lon },
    { lat: lat + 0.01, lon: lon + 0.01 },
    { lat, lon: lon + 0.01 },
  ];

  it("usa el centro del lote para decidir", () => {
    expect(anilloEnCuenca(anilloEn(-34.9, -60.02))).toBe(true);
    expect(anilloEnCuenca(anilloEn(-32.89, -68.84))).toBe(false);
  });

  it("no avisa cuando todavía no hay lote dibujado", () => {
    expect(anilloEnCuenca([])).toBe(true);
  });
});
