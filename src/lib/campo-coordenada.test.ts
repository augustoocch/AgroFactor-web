import { describe, expect, it } from "vitest";
import {
  CAMPO_VACIO,
  aDms,
  anilloDeFilas,
  campoDesdeValor,
  editarCampo,
  estadoDecimal,
  estadoDms,
  filaDesdeVertice,
  limpiarDecimal,
  limpiarEntero,
  verticeDeFila,
  verticesDePegado,
  type FilaVertice,
} from "@/lib/campo-coordenada";

function fila(id: number, lat: number, lon: number): FilaVertice {
  return filaDesdeVertice(id, { lat, lon });
}

const FILA_VACIA: FilaVertice = { id: 9, lat: CAMPO_VACIO, lon: CAMPO_VACIO };

describe("limpiarDecimal y limpiarEntero", () => {
  it("descarta el signo y lo que no es número, y pasa la coma a punto", () => {
    expect(limpiarDecimal("-35,44a12")).toBe("35.4412");
  });

  it("corta los enteros y los decimales posibles", () => {
    expect(limpiarDecimal("123.123456789")).toBe("12.1234567");
    expect(limpiarDecimal("60.5", 3, 0)).toBe("60");
  });

  it("deja un solo separador decimal", () => {
    expect(limpiarDecimal("35.44.12")).toBe("35.4412");
  });

  it("deja solo dígitos en los enteros", () => {
    expect(limpiarEntero("5a9b7", 2)).toBe("59");
  });
});

describe("estadoDecimal", () => {
  it("un campo vacío o a medio escribir no es error", () => {
    expect(estadoDecimal("lat", "")).toEqual({ valor: null });
    expect(estadoDecimal("lat", ".")).toEqual({ valor: null });
  });

  it("devuelve el valor con signo sur/oeste", () => {
    expect(estadoDecimal("lon", "60.8812")).toEqual({ valor: -60.8812, aviso: undefined });
  });

  it("rechaza fuera del rango del país", () => {
    expect(estadoDecimal("lat", "12.5")).toEqual({ valor: null, error: "Entre 21° y 56° S" });
  });

  it("avisa cuánto se puede correr con pocos decimales", () => {
    expect(estadoDecimal("lat", "35.4").aviso).toBe("Con 1 decimal el vértice se puede correr hasta ~5 km");
    expect(estadoDecimal("lat", "35").aviso).toBe("Con 0 decimales el vértice se puede correr hasta ~55 km");
  });
});

describe("estadoDms", () => {
  it("convierte a decimal negativo", () => {
    expect(estadoDms("lat", "35", "26", "28").valor).toBeCloseTo(-35.44111, 5);
  });

  it.each([
    ["sin grados", ["", "26", "28"], "Faltan los grados"],
    ["grados fuera de rango", ["80", "0", "0"], "Entre 21° y 56° S"],
    ["minutos de más", ["35", "60", "0"], "Los minutos van de 0 a 59"],
    ["segundos de más", ["35", "10", "60"], "Los segundos van de 0 a 59,99"],
    ["el máximo superado por los minutos", ["56", "30", "0"], "Entre 21° y 56° S"],
  ])("rechaza %s", (_, [g, m, s], error) => {
    expect(estadoDms("lat", g, m, s).error).toBe(error);
  });

  it("avisa si faltan minutos o segundos", () => {
    expect(estadoDms("lat", "35", "", "").aviso).toContain("~2 km");
  });
});

describe("aDms y campoDesdeValor", () => {
  it("no produce 60 segundos por redondeo", () => {
    expect(aDms(35.999999)).toEqual({ g: "36", m: "0", s: "0" });
  });

  it("arma los dos formatos desde un valor guardado", () => {
    expect(campoDesdeValor(-35.5)).toEqual({ dec: "35.5", g: "35", m: "30", s: "0" });
  });
});

describe("editarCampo", () => {
  it("al escribir en decimal recalcula grados, minutos y segundos", () => {
    expect(editarCampo("lat", CAMPO_VACIO, { dec: "35.5" }, "decimal")).toEqual({ dec: "35.5", g: "35", m: "30", s: "0" });
  });

  it("al escribir en DMS recalcula el decimal", () => {
    expect(editarCampo("lat", CAMPO_VACIO, { g: "35", m: "30", s: "0" }, "dms").dec).toBe("35.5");
  });

  it("si lo escrito no es válido vacía el otro formato", () => {
    const campo = campoDesdeValor(-35.5);
    expect(editarCampo("lat", campo, { dec: "99" }, "decimal")).toEqual({ dec: "99", g: "", m: "", s: "" });
  });
});

describe("verticeDeFila y anilloDeFilas", () => {
  it("lee el vértice de una fila completa", () => {
    expect(verticeDeFila(fila(1, -36.3, -57.69), "decimal")).toEqual({ lat: -36.3, lon: -57.69 });
  });

  it("no arma vértice si falta un eje", () => {
    expect(verticeDeFila({ id: 1, lat: campoDesdeValor(-36.3), lon: CAMPO_VACIO }, "decimal")).toBeNull();
  });

  it("ignora las filas vacías y arma el anillo", () => {
    const filas = [fila(1, -36.3, -57.69), FILA_VACIA, fila(2, -36.3, -57.68), fila(3, -36.31, -57.68)];
    expect(anilloDeFilas(filas, "decimal")).toEqual({
      anillo: [
        { lat: -36.3, lon: -57.69 },
        { lat: -36.3, lon: -57.68 },
        { lat: -36.31, lon: -57.68 },
      ],
    });
  });

  it("señala la fila incompleta", () => {
    const incompleta = { id: 2, lat: campoDesdeValor(-36.3), lon: CAMPO_VACIO };
    expect(anilloDeFilas([fila(1, -36.3, -57.69), incompleta], "decimal")).toEqual({ pendiente: "Completá o corregí el vértice 2." });
  });

  it("dice cuántos vértices faltan", () => {
    expect(anilloDeFilas([fila(1, -36.3, -57.69)], "decimal")).toEqual({ pendiente: "Faltan 2 vértices: un lote necesita al menos tres." });
    expect(anilloDeFilas([fila(1, -36.3, -57.69), fila(2, -36.3, -57.68)], "decimal")).toEqual({
      pendiente: "Falta 1 vértice: un lote necesita al menos tres.",
    });
  });
});

describe("verticesDePegado", () => {
  it("acepta valores sin signo y en cualquier orden", () => {
    expect(verticesDePegado("57.69, 36.3\n36.3 57.68")).toEqual([
      { lat: -36.3, lon: -57.69 },
      { lat: -36.3, lon: -57.68 },
    ]);
  });

  it("no confunde un número suelto con coma decimal con un par", () => {
    expect(verticesDePegado("35,4412")).toBeNull();
  });

  it("rechaza un vértice fuera del país", () => {
    expect(verticesDePegado("10, 20")).toBeNull();
  });
});
