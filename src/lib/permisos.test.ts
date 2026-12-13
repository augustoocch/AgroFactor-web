import { describe, expect, it } from "vitest";
import { fechaCorta, puede, type Accion } from "@/lib/permisos";
import type { MiAcceso } from "@/lib/types";

const TODAS: Accion[] = ["ver", "operar", "gestionarAsesores", "ceder", "finalizarCesion", "borrar"];

function permitidas(acceso: MiAcceso | undefined): Accion[] {
  return TODAS.filter((accion) => puede(acceso, accion));
}

describe("puede", () => {
  it.each<[MiAcceso, Accion[]]>([
    ["PROPIETARIO", ["ver", "operar", "gestionarAsesores", "ceder", "borrar"]],
    ["PROPIETARIO_CEDIDO", ["finalizarCesion"]],
    ["ADMINISTRADOR", ["ver", "operar", "gestionarAsesores", "finalizarCesion"]],
    ["ASESOR", ["ver", "operar"]],
    ["NINGUNO", []],
  ])("%s solo puede %j", (acceso, esperadas) => {
    expect(permitidas(acceso)).toEqual(esperadas);
  });

  it("sin acceso conocido no permite nada", () => {
    expect(permitidas(undefined)).toEqual([]);
  });
});

describe("fechaCorta", () => {
  it("da vuelta una fecha ISO sin correrla de día", () => {
    expect(fechaCorta("2027-06-30")).toBe("30/06/2027");
  });

  it("ignora la hora de un timestamp", () => {
    expect(fechaCorta("2027-01-01T00:30:00-03:00")).toBe("01/01/2027");
  });
});
