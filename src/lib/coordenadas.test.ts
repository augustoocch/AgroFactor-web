import { describe, expect, it } from "vitest";
import { distanciaKm, hectareas, leerVertices, parsearCoordenadas, validarAnillo } from "@/lib/coordenadas";
import type { Coordenada } from "@/lib/types";

const CUADRADO: Coordenada[] = [
  { lat: -36.3, lon: -57.69 },
  { lat: -36.3, lon: -57.68 },
  { lat: -36.31, lon: -57.68 },
  { lat: -36.31, lon: -57.69 },
];

function vertices(texto: string): Coordenada[] {
  const leidos = leerVertices(texto);
  if (!leidos.ok) throw new Error(leidos.error);
  return leidos.vertices;
}

describe("leerVertices", () => {
  it.each([
    ["coma y espacio", "-35.4412, -60.8812"],
    ["punto y coma con coma decimal", "-35,4412; -60,8812"],
    ["solo espacios", "-35.4412 -60.8812"],
    ["tabulación", "-35.4412\t-60.8812"],
    ["coma decimal y coma separadora", "-35,4412, -60,8812"],
  ])("lee un par con %s", (_, texto) => {
    expect(vertices(texto)).toEqual([{ lat: -35.4412, lon: -60.8812 }]);
  });

  it("convierte grados, minutos y segundos con hemisferio", () => {
    const [v] = vertices(`35°26'28"S 60°52'52"O`);
    expect(v.lat).toBeCloseTo(-35.44111, 5);
    expect(v.lon).toBeCloseTo(-60.88111, 5);
  });

  it("da vuelta el par copiado de un SIG en lon/lat", () => {
    expect(vertices("-60.8812, -35.4412")).toEqual([{ lat: -35.4412, lon: -60.8812 }]);
  });

  it("no repite el vértice que cierra el anillo", () => {
    expect(vertices("-36.3, -57.69\n-36.3, -57.68\n-36.31, -57.68\n-36.3, -57.69")).toHaveLength(3);
  });

  it("toma el primer polígono de un GeoJSON y lo pasa a lat/lon", () => {
    const geojson = JSON.stringify({
      type: "FeatureCollection",
      features: [{ type: "Feature", geometry: { type: "Polygon", coordinates: [[[-57.69, -36.3], [-57.68, -36.3], [-57.68, -36.31]]] } }],
    });
    expect(vertices(geojson)).toEqual([
      { lat: -36.3, lon: -57.69 },
      { lat: -36.3, lon: -57.68 },
      { lat: -36.31, lon: -57.68 },
    ]);
  });

  it("rechaza un GeoJSON sin polígono", () => {
    expect(leerVertices('{"type":"Point","coordinates":[-57.69,-36.3]}')).toEqual({
      ok: false,
      error: "El GeoJSON no tiene un polígono que se pueda leer.",
    });
  });

  it("señala la línea que no entiende", () => {
    const resultado = leerVertices("-36.3, -57.69\nhola");
    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.error).toContain("línea 2");
  });

  it("rechaza el texto vacío", () => {
    expect(leerVertices("   ").ok).toBe(false);
  });
});

describe("distanciaKm y hectareas", () => {
  it("un grado de latitud mide unos 111 km", () => {
    expect(distanciaKm({ lat: -36, lon: -58 }, { lat: -37, lon: -58 })).toBeCloseTo(111.2, 0);
  });

  it("calcula la superficie de un cuadrado de 0,01°", () => {
    expect(hectareas(CUADRADO)).toBeCloseTo(99.9, 0);
  });
});

describe("validarAnillo", () => {
  it("acepta un lote posible con superficie y perímetro redondeados", () => {
    const validacion = validarAnillo(CUADRADO);
    expect(validacion.error).toBeNull();
    expect(validacion.advertencias).toEqual([]);
    expect(validacion.hectareas).toBe(99.9);
    expect(validacion.perimetroKm).toBeCloseTo(4.01, 1);
  });

  it.each([
    ["menos de tres vértices", CUADRADO.slice(0, 2), "al menos tres vértices"],
    ["un vértice fuera del país", [...CUADRADO.slice(0, 3), { lat: 36.31, lon: -57.69 }], "fuera de Argentina"],
    ["dos vértices iguales", [...CUADRADO, CUADRADO[1]], "son el mismo punto"],
    ["un lado demasiado largo", [CUADRADO[0], CUADRADO[1], { lat: -36.7, lon: -57.68 }], "revisá los números"],
    ["lados cruzados", [CUADRADO[0], CUADRADO[2], CUADRADO[1], CUADRADO[3]], "Los lados se cruzan"],
    ["menos de 0,1 ha", [{ lat: -36.3, lon: -57.69 }, { lat: -36.3, lon: -57.6898 }, { lat: -36.3002, lon: -57.6898 }], "menos de 0,1 ha"],
  ])("rechaza %s", (_, anillo, mensaje) => {
    expect(validarAnillo(anillo).error).toContain(mensaje);
  });

  it("advierte un lote enorme sin bloquearlo", () => {
    const enorme = [
      { lat: -36.3, lon: -57.9 },
      { lat: -36.3, lon: -57.68 },
      { lat: -36.5, lon: -57.68 },
      { lat: -36.5, lon: -57.9 },
    ];
    const validacion = validarAnillo(enorme);
    expect(validacion.error).toBeNull();
    expect(validacion.advertencias[0]).toContain("es un lote muy grande");
  });

  it("advierte un lote lejos del partido declarado", () => {
    const validacion = validarAnillo(CUADRADO, { lat: -34.6, lon: -58.4 });
    expect(validacion.error).toBeNull();
    expect(validacion.advertencias[0]).toContain("del partido declarado");
  });
});

describe("parsearCoordenadas", () => {
  it("devuelve el anillo y su superficie", () => {
    expect(parsearCoordenadas("-36.3, -57.69\n-36.3, -57.68\n-36.31, -57.68\n-36.31, -57.69")).toEqual({
      ok: true,
      anillo: CUADRADO,
      hectareas: 99.9,
    });
  });

  it("pide vértices cuando no hay texto", () => {
    expect(parsearCoordenadas("")).toEqual({ ok: false, error: "Pegá al menos tres vértices, uno por línea." });
  });

  it("propaga el error de validación", () => {
    expect(parsearCoordenadas("-36.3, -57.69\n-36.3, -57.68")).toEqual({ ok: false, error: "Un lote necesita al menos tres vértices." });
  });
});
