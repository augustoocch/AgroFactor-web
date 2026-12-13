import { describe, expect, it } from "vitest";
import { puntoDentroDelLote, seCruzaASiMismo, seSuperponen, validarPoligonoDibujado, type ZonaExistente } from "@/lib/reglas-de-dibujo";
import type { Coordenada } from "@/lib/types";

function rectangulo(latNorte: number, latSur: number, lonOeste: number, lonEste: number): Coordenada[] {
  return [
    { lat: latNorte, lon: lonOeste },
    { lat: latNorte, lon: lonEste },
    { lat: latSur, lon: lonEste },
    { lat: latSur, lon: lonOeste },
  ];
}

const LOTE = rectangulo(-36.3, -36.31, -57.69, -57.68);
const MITAD_OESTE = rectangulo(-36.301, -36.309, -57.689, -57.685);
const MITAD_ESTE = rectangulo(-36.301, -36.309, -57.685, -57.681);
const CRUZADO = [LOTE[0], LOTE[2], LOTE[1], LOTE[3]];

describe("puntoDentroDelLote", () => {
  it("distingue adentro de afuera", () => {
    expect(puntoDentroDelLote({ lat: -36.305, lon: -57.685 }, LOTE)).toBe(true);
    expect(puntoDentroDelLote({ lat: -36.2, lon: -57.685 }, LOTE)).toBe(false);
  });

  it("sin un lote válido no restringe", () => {
    expect(puntoDentroDelLote({ lat: 0, lon: 0 }, LOTE.slice(0, 2))).toBe(true);
  });
});

describe("seSuperponen", () => {
  it("dos zonas pegadas comparten borde pero no superficie", () => {
    expect(seSuperponen(MITAD_OESTE, MITAD_ESTE)).toBe(false);
  });

  it("una astilla menor al 1 % se tolera", () => {
    const casiPegada = rectangulo(-36.301, -36.309, -57.68503, -57.681);
    expect(seSuperponen(casiPegada, MITAD_OESTE)).toBe(false);
  });

  it("detecta un solape real", () => {
    const corrida = rectangulo(-36.301, -36.309, -57.687, -57.683);
    expect(seSuperponen(corrida, MITAD_OESTE)).toBe(true);
  });

  it("con un polígono inválido no reporta solape", () => {
    expect(seSuperponen(MITAD_OESTE.slice(0, 2), MITAD_OESTE)).toBe(false);
  });
});

describe("seCruzaASiMismo", () => {
  it("detecta los lados cruzados", () => {
    expect(seCruzaASiMismo(CRUZADO)).toBe(true);
  });

  it("un rectángulo no se cruza", () => {
    expect(seCruzaASiMismo(LOTE)).toBe(false);
  });
});

describe("validarPoligonoDibujado", () => {
  const existentes: ZonaExistente[] = [{ id: "z1", nombre: "Soja 1ra", anillo: MITAD_OESTE }];

  it("acepta un polígono dentro del lote y sin solapes", () => {
    expect(validarPoligonoDibujado(MITAD_ESTE, LOTE, existentes, "cultivo")).toBeNull();
  });

  it("exige al menos tres puntos", () => {
    expect(validarPoligonoDibujado(MITAD_ESTE.slice(0, 2), LOTE, [], "sector de suelo")).toBe("Un sector de suelo necesita al menos 3 puntos.");
  });

  it("rechaza el dibujo que se cruza", () => {
    expect(validarPoligonoDibujado(CRUZADO, LOTE, [], "cultivo")).toContain("se cruza a sí mismo");
  });

  it("cuenta los puntos que quedaron afuera", () => {
    const desborda = rectangulo(-36.301, -36.309, -57.689, -57.67);
    expect(validarPoligonoDibujado(desborda, LOTE, [], "cultivo")).toBe(
      "2 de los 4 puntos quedaron fuera del lote. Lo que cae afuera del alambrado no entra en ningún cálculo.",
    );
  });

  it("avisa cuando quedó entero afuera", () => {
    const afuera = rectangulo(-36.2, -36.21, -57.69, -57.68);
    expect(validarPoligonoDibujado(afuera, LOTE, [], "cultivo")).toBe("El cultivo quedó entero fuera del lote. Tiene que estar dentro del alambrado.");
  });

  it.each([
    ["cultivo", "Un pedazo de campo tiene un solo cultivo implantado"],
    ["sector de suelo", "Cada parte del lote tiene un solo tipo de suelo"],
  ] as const)("nombra la zona pisada por un %s", (queEs, motivo) => {
    const mensaje = validarPoligonoDibujado(rectangulo(-36.301, -36.309, -57.687, -57.683), LOTE, existentes, queEs);
    expect(mensaje).toContain('Se superpone con "Soja 1ra"');
    expect(mensaje).toContain(motivo);
  });
});
