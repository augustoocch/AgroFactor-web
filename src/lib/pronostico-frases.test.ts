import { describe, expect, it } from "vitest";
import {
  aguaDelDia,
  avisoDiferenciaPronostico,
  fraseDelDia,
  fraseResultadoSimulacion,
  mmDelDia,
  nivelDelDia,
  probabilidadEnPalabras,
  proximoEvento,
} from "./pronostico-frases";

interface DiaDePrueba {
  fecha: string;
  precipitacionMm: number;
  probabilidadLluviaPct: number | null;
  condicionHumedadAntecedente: string;
  lluviaPrevia5DiasMm: number;
  laminaMaximaMm: number;
  superficieAnegadaPct: number;
}

function dia(sobre: Partial<DiaDePrueba> = {}): DiaDePrueba {
  return {
    fecha: "2026-12-09",
    precipitacionMm: 0,
    probabilidadLluviaPct: null,
    condicionHumedadAntecedente: "II",
    lluviaPrevia5DiasMm: 0,
    laminaMaximaMm: 0,
    superficieAnegadaPct: 0,
    ...sobre,
  };
}

describe("mmDelDia", () => {
  it("redondea una sola vez y a cero decimales, igual en tarjeta y en detalle", () => {
    expect(mmDelDia(1.5)).toBe("2 mm");
    expect(mmDelDia(36.7)).toBe("37 mm");
  });

  it("no muestra 0 mm cuando llueve algo", () => {
    expect(mmDelDia(0.4)).toBe("menos de 1 mm");
  });

  it("muestra 0 mm cuando no llueve", () => {
    expect(mmDelDia(0)).toBe("0 mm");
  });
});

describe("probabilidadEnPalabras", () => {
  it("la dice en palabras", () => {
    expect(probabilidadEnPalabras(80)).toBe("muy probable");
    expect(probabilidadEnPalabras(70)).toBe("muy probable");
    expect(probabilidadEnPalabras(50)).toBe("probable");
    expect(probabilidadEnPalabras(10)).toBe("poco probable");
  });
});

describe("nivelDelDia", () => {
  it("usa los umbrales de la lamina de agua", () => {
    expect(nivelDelDia(dia({ laminaMaximaMm: 120 }))).toBe("alto");
    expect(nivelDelDia(dia({ laminaMaximaMm: 30 }))).toBe("medio");
    expect(nivelDelDia(dia({ laminaMaximaMm: 5 }))).toBe("bajo");
    expect(nivelDelDia(dia({ laminaMaximaMm: 0 }))).toBe("sin");
  });
});

describe("aguaDelDia", () => {
  it("usa mm para poca agua y cm desde 1 cm", () => {
    expect(aguaDelDia(dia({ laminaMaximaMm: 0 }))).toBe("no queda");
    expect(aguaDelDia(dia({ laminaMaximaMm: 0.3 }))).toBe("menos de 1 mm");
    expect(aguaDelDia(dia({ laminaMaximaMm: 6 }))).toBe("6 mm");
    expect(aguaDelDia(dia({ laminaMaximaMm: 80 }))).toBe("8 cm");
  });
});

describe("fraseDelDia", () => {
  it("arma la frase completa del ejemplo del spec", () => {
    const d = dia({ precipitacionMm: 36.7, probabilidadLluviaPct: 80, laminaMaximaMm: 80, superficieAnegadaPct: 12 });
    expect(fraseDelDia(d)).toBe(
      "miércoles 9 · 37 mm (muy probable) · el suelo llega con humedad media · puede quedar agua: hasta 8 cm",
    );
  });

  it("dice que no queda agua cuando el suelo absorbe todo", () => {
    const d = dia({ precipitacionMm: 12, probabilidadLluviaPct: 50, condicionHumedadAntecedente: "I" });
    expect(fraseDelDia(d)).toBe("miércoles 9 · 12 mm (probable) · el suelo llega seco · no queda agua");
  });

  it("un dia sin lluvia no habla del suelo ni de probabilidad", () => {
    expect(fraseDelDia(dia({ probabilidadLluviaPct: 10 }))).toBe("miércoles 9 · sin lluvia");
  });
});

describe("proximoEvento", () => {
  it("devuelve el primer dia con 1 mm o mas", () => {
    const dias = [dia({ fecha: "2026-12-07", precipitacionMm: 0.5 }), dia({ fecha: "2026-12-08", precipitacionMm: 3 }), dia()];
    expect(proximoEvento(dias)?.fecha).toBe("2026-12-08");
  });

  it("devuelve null si no llueve en toda la ventana", () => {
    expect(proximoEvento([dia(), dia({ precipitacionMm: 0.9 })])).toBeNull();
  });
});

describe("fraseResultadoSimulacion", () => {
  const params = { lluviaTotalMm: 60, laminaMaximaMm: 80, superficieAnegadaPct: 12.4, horaPicoAnegamiento: 18 };
  const paso = (hora: number, superficieAnegadaPct: number) => ({ hora, superficieAnegadaPct });

  it("cuenta las horas con agua dentro de la ventana simulada", () => {
    const pasos = [paso(1, 0), paso(2, 3), paso(3, 12), paso(4, 5)];
    expect(fraseResultadoSimulacion(params, pasos)).toBe(
      "Con 60 mm, quedaría hasta 8 cm de agua sobre el 12% de la superficie. Hay agua durante 3 de las 4 horas simuladas, y lo más alto es a la hora 18.",
    );
  });

  it("dice que el suelo lo absorbe si no queda agua", () => {
    const sinAgua = { ...params, laminaMaximaMm: 0, superficieAnegadaPct: 0 };
    expect(fraseResultadoSimulacion(sinAgua, [paso(1, 0), paso(2, 0)])).toBe(
      "Con 60 mm, el suelo absorbe el agua: no queda agua en superficie.",
    );
  });
});

describe("avisoDiferenciaPronostico", () => {
  const dias = [dia({ fecha: "2026-12-09", precipitacionMm: 37, laminaMaximaMm: 80 })];

  it("avisa si hay un dia con lluvia parecida y otra cantidad de agua", () => {
    expect(avisoDiferenciaPronostico(dias, 40, 250)?.fecha).toBe("2026-12-09");
  });

  it("no avisa si la lluvia elegida es muy distinta o el agua coincide", () => {
    expect(avisoDiferenciaPronostico(dias, 100, 250)).toBeNull();
    expect(avisoDiferenciaPronostico(dias, 40, 80)).toBeNull();
  });
});
