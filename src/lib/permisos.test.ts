import { describe, expect, it } from "vitest";
import { fechaCorta, filasParaMostrar, MATRIZ_PERMISOS, puede, QUE_PUEDE_EL_INVITADO, type Accion } from "@/lib/permisos";
import type { MiAcceso, RolAcceso } from "@/lib/types";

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

describe("asesor", () => {
  it("no puede borrar ni invitar", () => {
    expect(puede("ASESOR", "borrar")).toBe(false);
    expect(puede("ASESOR", "gestionarAsesores")).toBe(false);
  });
});

describe("MATRIZ_PERMISOS", () => {
  it.each<RolAcceso>(["ASESOR", "ADMINISTRADOR"])("las filas del invitado %s coinciden con puede()", (rol) => {
    const marcadas = filasParaMostrar(rol)
      .filter((fila) => puede(rol, fila.accion))
      .map((fila) => fila.texto);
    const invitado = QUE_PUEDE_EL_INVITADO[rol];
    expect(invitado.puede).toEqual(marcadas);
    expect(invitado.puede.length + invitado.noPuede.length).toBe(filasParaMostrar(rol).length);
  });

  it("puede() sigue espejando al backend: el administrador puede terminar la cesión", () => {
    expect(puede("ADMINISTRADOR", "finalizarCesion")).toBe(true);
  });

  it("al administrador no se le muestra 'Terminar la cesión' mientras no exista el botón", () => {
    const textos = [
      ...filasParaMostrar("ADMINISTRADOR").map((fila) => fila.texto),
      ...QUE_PUEDE_EL_INVITADO.ADMINISTRADOR.puede,
      ...QUE_PUEDE_EL_INVITADO.ADMINISTRADOR.noPuede,
    ];
    expect(textos).not.toContain("Terminar la cesión");
    expect(filasParaMostrar("ASESOR")).toBe(MATRIZ_PERMISOS);
  });

  it("al asesor le dice que no puede borrar ni invitar", () => {
    const { puede: sePuede, noPuede } = QUE_PUEDE_EL_INVITADO.ASESOR;
    expect(noPuede).toContain("Borrar el campo");
    expect(noPuede).toContain("Invitar a un asesor");
    expect(sePuede).not.toContain("Borrar el campo");
  });

  it("al administrador no le dice que puede ceder ni borrar", () => {
    expect(QUE_PUEDE_EL_INVITADO.ADMINISTRADOR.noPuede).toEqual(["Ceder el campo por arriendo", "Borrar el campo"]);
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
