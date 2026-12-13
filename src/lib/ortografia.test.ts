import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Lista de control de ortografia sobre los textos que ve el productor.
 * Revisa literales de texto (strings y texto JSX) y no comentarios ni nombres de variable.
 */

const RAIZ_SRC = join(process.cwd(), "src");

/** Palabra mal escrita (sin tilde o sin voseo) -> forma correcta. */
const PALABRAS: Array<[RegExp, string]> = [
  [/\banios?\b/i, "año(s)"],
  [/\bsesion(es)?\b/i, "sesión"],
  [/\bcontrasenas?\b/i, "contraseña"],
  [/\bultim[oa]s?\b/i, "último/a"],
  [/\bdias?\b/i, "día(s)"],
  [/\basi\b/i, "así"],
  [/\bmas\b/i, "más"],
  [/\bhidric[oa]s?\b/i, "hídrica"],
  [/\bevapotranspiracion\b/i, "evapotranspiración"],
  [/\baccion\b/i, "acción"],
  [/\bagricolas?\b/i, "agrícola"],
  [/\belegi\b/i, "elegí"],
  [/\bocurrio\b/i, "ocurrió"],
  [/\bseccion\b/i, "sección"],
  [/\binformacion\b/i, "información"],
  [/\binvalid[oa]s?\b/i, "inválido"],
  [/\bingresa\b/, "ingresá"],
  [/\bIngresa\b/, "Ingresá"],
  [/\baccede con tu\b/i, "accedé"],
  [/\btenes\b/i, "tenés"],
  [/\binterrupcion\b/i, "interrupción"],
  [/\bpodes\b/i, "podés"],
  [/\bvolve\b/i, "volvé"],
  [/\bproteccion\b/i, "protección"],
  [/\bsimulacion\b/i, "simulación"],
  [/\bubicacion\b/i, "ubicación"],
  [/\bpronostico\b/i, "pronóstico"],
  [/\bestimacion\b/i, "estimación"],
  [/\bdeclaracion\b/i, "declaración"],
  [/\bsuperficie\s+hidrica\b/i, "hídrica"],
  [/\bregion\b/i, "región"],
  [/\bvertices\b/i, "vértices"],
  [/\b(analisis|dano|danos|catalogo|poligono|elevacion)\b/i, "falta la tilde o la eñe"],
  [/\b[A-Za-z][a-z]{2,}(cion|sion)\b/, "terminada en -ción / -sión"],
  [/\b(llovio|sembro|respondio|anego|empezo|encontro|proba|elegi|abri|volve)\b/i, "tilde o voseo"],
  [/\b(tambien|despues|ademas|segun|aqui|alli|todavia|rapido|facil|unico|pagina|numero|codigo|telefono|tecnico|historico|periodo|maximo|minimo|basico|util|metodo)\b/i, "falta la tilde"],
  [/\bcoordenada\s+invalida\b/i, "inválida"],
];

function archivos(dir: string): string[] {
  const salida: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivos(ruta));
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\.ts$/.test(nombre)) salida.push(ruta);
  }
  return salida;
}

type Fragmento = { texto: string; linea: number };

/**
 * Recorre el codigo, descarta comentarios y junta los literales de texto: strings, plantillas
 * (solo la parte fija) y texto JSX entre etiquetas.
 */
function extraerLiterales(codigo: string): Fragmento[] {
  const fragmentos: Fragmento[] = [];
  let linea = 1;
  let i = 0;
  const n = codigo.length;
  // Codigo sin comentarios ni strings, para detectar el texto JSX con un regex mas abajo.
  let sinLiterales = "";

  while (i < n) {
    const c = codigo[i];
    const d = codigo[i + 1];

    if (c === "/" && d === "/") {
      while (i < n && codigo[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && d === "*") {
      i += 2;
      while (i < n && !(codigo[i] === "*" && codigo[i + 1] === "/")) {
        if (codigo[i] === "\n") {
          linea++;
          sinLiterales += "\n";
        }
        i++;
      }
      i += 2;
      continue;
    }
    if (c === "/" && /[=(,:[!&|?{;]$|\breturn$/.test(sinLiterales.trimEnd())) {
      // Literal de regex: se salta entero para que sus comillas no se lean como un string.
      i++;
      let enClase = false;
      while (i < n && (codigo[i] !== "/" || enClase) && codigo[i] !== "\n") {
        if (codigo[i] === "\\") i++;
        else if (codigo[i] === "[") enClase = true;
        else if (codigo[i] === "]") enClase = false;
        i++;
      }
      i++;
      sinLiterales += "0";
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const comilla = c;
      const lineaInicial = linea;
      let texto = "";
      i++;
      while (i < n && codigo[i] !== comilla) {
        if (codigo[i] === "\\") {
          texto += codigo[i + 1] ?? "";
          i += 2;
          continue;
        }
        if (comilla === "`" && codigo[i] === "$" && codigo[i + 1] === "{") {
          // Expresion dentro de la plantilla: se salta balanceando llaves.
          let prof = 0;
          while (i < n) {
            if (codigo[i] === "{") prof++;
            if (codigo[i] === "}") {
              prof--;
              if (prof === 0) break;
            }
            if (codigo[i] === "\n") linea++;
            i++;
          }
          i++;
          texto += " ";
          continue;
        }
        if (codigo[i] === "\n") linea++;
        texto += codigo[i];
        i++;
      }
      i++;
      fragmentos.push({ texto, linea: lineaInicial });
      sinLiterales += '""' + "\n".repeat(linea - lineaInicial);
      continue;
    }
    if (c === "\n") linea++;
    sinLiterales += c;
    i++;
  }

  // Texto JSX: entre `>` y `<`, sin llaves; el `>` no puede ser parte de `=>` ni de un generico.
  const regexJsx = /(?<![=-])[>}]([^<>{}]*[A-Za-zÀ-ÿ][^<>{}]*)[<{]/g;
  for (const m of sinLiterales.matchAll(regexJsx)) {
    const antes = sinLiterales.slice(0, m.index);
    // Entre dos etiquetas tambien puede haber codigo (`</a>;` `return x ? (` `<b`): no es texto.
    if (/^\s*[,;)]/.test(m[1]) || /[()]\s*$/.test(m[1]) || /[;=|]|&&/.test(m[1]) || /(?<![A-Za-z])(return|const|let|if|else|function|type|interface|export|import|await|async)(?![A-Za-z])/.test(m[1])) continue;
    const lineaJsx = antes.split("\n").length;
    const desplazamiento = m[1].length - m[1].trimStart().length;
    const saltos = m[1].slice(0, desplazamiento).split("\n").length - 1;
    fragmentos.push({ texto: m[1], linea: lineaJsx + saltos });
  }
  return fragmentos;
}

function buscarErrores(): string[] {
  const errores: string[] = [];
  for (const ruta of archivos(RAIZ_SRC)) {
    const codigo = readFileSync(ruta, "utf8");
    for (const { texto, linea } of extraerLiterales(codigo)) {
      // Rutas, clases CSS y claves no son texto visible.
      if (texto.startsWith("/") || /^[\w\-/.:#@[\]()%,!]+$/.test(texto) && !/^[A-ZÁÉÍÓÚ][a-záéíóúñ]+$/.test(texto)) continue;
      for (const [patron, correcta] of PALABRAS) {
        const coincidencia = texto.match(patron);
        if (coincidencia) {
          errores.push(
            `${relative(process.cwd(), ruta).replaceAll("\\", "/")}:${linea} "${coincidencia[0]}" -> ${correcta}`,
          );
        }
      }
    }
  }
  return errores;
}

describe("ortografia de los textos visibles", () => {
  it("no tiene palabras sin tilde ni voseo incorrecto", () => {
    expect(buscarErrores()).toEqual([]);
  });
});
