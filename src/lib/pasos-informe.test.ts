import { describe, expect, it } from "vitest";
import { planDesactualizado } from "@/lib/hooks";
import { calcularPasos, calcularRequisitos, primerBloqueante, type DatosPasos } from "@/lib/pasos-informe";

const VACIO: DatosPasos = {
  danoDeclarado: false,
  hayBorrador: false,
  confirmado: false,
  tieneCuit: false,
  tieneRenspa: false,
  hayInformeEmitido: false,
  hayAgua: false,
  hayPlan: false,
  planConsultaFallo: false,
  puedeEditar: true,
};

describe("calcularPasos", () => {
  it("sin nada hecho: el primero pendiente y los siguientes bloqueados, salvo los datos del productor", () => {
    expect(calcularPasos(VACIO).map((p) => p.estado)).toEqual([
      "pendiente",
      "bloqueado",
      "bloqueado",
      "pendiente",
      "bloqueado",
    ]);
  });

  it("los datos del productor no dependen de los pasos anteriores ni frenan al informe", () => {
    const pasos = calcularPasos({ ...VACIO, danoDeclarado: true, hayBorrador: true, confirmado: true });
    expect(pasos.map((p) => p.estado)).toEqual(["hecho", "hecho", "hecho", "pendiente", "pendiente"]);
  });

  it("con daños y borrador, queda pendiente confirmar", () => {
    const estados = calcularPasos({ ...VACIO, danoDeclarado: true, hayBorrador: true }).map((p) => p.estado);
    expect(estados).toEqual(["hecho", "hecho", "pendiente", "pendiente", "bloqueado"]);
  });
});

describe("calcularRequisitos", () => {
  it("sin plan ni agua, el primer bloqueante es el agua; CUIT y RENSPA no bloquean", () => {
    const requisitos = calcularRequisitos(VACIO);
    expect(primerBloqueante(requisitos)?.clave).toBe("agua");
    expect(requisitos.filter((r) => r.bloquea).map((r) => r.clave)).toEqual(["agua", "plan"]);
  });

  it("con agua y sin plan, el bloqueante es el plan y enlaza al plan de acción", () => {
    const bloqueante = primerBloqueante(calcularRequisitos({ ...VACIO, hayAgua: true }));
    expect(bloqueante?.clave).toBe("plan");
    expect(bloqueante?.segmento).toBe("plan-accion");
  });

  it("con agua y plan no hay bloqueante aunque falten CUIT y RENSPA", () => {
    expect(primerBloqueante(calcularRequisitos({ ...VACIO, hayAgua: true, hayPlan: true }))).toBeNull();
  });

  it("si falla la consulta del plan no dice que falta: avisa que no pudo consultarlo, ofrece reintentar y bloquea", () => {
    const plan = primerBloqueante(calcularRequisitos({ ...VACIO, hayAgua: true, planConsultaFallo: true }));
    expect(plan?.clave).toBe("plan");
    expect(plan?.textoFalta).toBe("No pudimos consultar el plan de acción");
    expect(plan?.reintentable).toBe(true);
    expect(plan?.segmento).toBeNull();
  });

  it("si el plan simplemente no existe, enlaza a armarlo y no ofrece reintentar", () => {
    const plan = primerBloqueante(calcularRequisitos({ ...VACIO, hayAgua: true }));
    expect(plan?.textoFalta).toBe("Falta armar el plan de acción");
    expect(plan?.reintentable).toBe(false);
  });

  it("sin permiso de edición, los datos fiscales faltantes no llevan enlace", () => {
    const cuit = calcularRequisitos({ ...VACIO, puedeEditar: false }).find((r) => r.clave === "cuit");
    expect(cuit?.segmento).toBeNull();
  });
});

describe("planDesactualizado", () => {
  it("es true si hay una evaluación posterior al plan", () => {
    expect(planDesactualizado("2026-12-01T10:00:00Z", "2026-12-02T08:00:00Z")).toBe(true);
  });
  it("es false si la evaluación es anterior o no hay ninguna", () => {
    expect(planDesactualizado("2026-12-01T10:00:00Z", "2026-11-30T08:00:00Z")).toBe(false);
    expect(planDesactualizado("2026-12-01T10:00:00Z", null)).toBe(false);
  });
});
