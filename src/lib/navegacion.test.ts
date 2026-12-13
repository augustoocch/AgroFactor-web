import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GRUPOS, GRUPOS_BARRA, grupoDe, ordenarGrupos, seccionActiva } from "./navegacion";

const CARPETA_PANTALLAS = join(process.cwd(), "src", "app", "establecimientos", "[id]");
const ID = "abc";

describe("menu del establecimiento", () => {
  it("tiene como maximo 4 grupos con titulo", () => {
    expect(GRUPOS.filter((g) => g.titulo !== null).length).toBeLessThanOrEqual(4);
  });

  it("no repite segmentos", () => {
    const segmentos = GRUPOS.flatMap((g) => g.secciones.map((s) => s.segmento));
    expect(new Set(segmentos).size).toBe(segmentos.length);
  });

  it("cada segmento tiene su pantalla", () => {
    for (const grupo of GRUPOS) {
      for (const { segmento } of grupo.secciones) {
        const pagina = join(CARPETA_PANTALLAS, segmento, "page.tsx");
        const raiz = join(CARPETA_PANTALLAS, "page.tsx");
        expect(existsSync(segmento ? pagina : raiz), `falta la pantalla de "${segmento}"`).toBe(true);
      }
    }
  });

  it("los accesos de la barra inferior son 4 y existen en el menu", () => {
    expect(GRUPOS_BARRA).toHaveLength(4);
    const segmentos = GRUPOS.flatMap((g) => g.secciones.map((s) => s.segmento));
    for (const { segmento } of GRUPOS_BARRA) expect(segmentos).toContain(segmento);
  });

  it("con datos pendientes, Mi campo sube justo debajo de Hoy", () => {
    const titulos = ordenarGrupos(true).map((g) => g.titulo);
    expect(titulos[0]).toBeNull();
    expect(titulos[1]).toBe("Mi campo");
  });

  it("sin datos pendientes, el orden no cambia", () => {
    expect(ordenarGrupos(false)).toEqual(GRUPOS);
  });

  it("las pantallas fuera del menu siguen marcando su seccion y su grupo", () => {
    expect(seccionActiva(`/establecimientos/${ID}/evento-2025`, ID)).toBe("lotes");
    expect(seccionActiva(`/establecimientos/${ID}/simulacion`, ID)).toBe("pronostico");
    expect(seccionActiva(`/establecimientos/${ID}/lotes/xyz`, ID)).toBe("lotes");
    expect(grupoDe("evento-2025")).toBe("Mi campo");
    expect(grupoDe("simulacion")).toBe("Qué viene");
  });
});
