import type { NombreIcono } from "@/components/Icono";

/**
 * Mapa de pantallas de un establecimiento. Una sola fuente para el menu lateral y para el
 * encabezado de cada pantalla, asi el grupo que dice el menu y el que dice la pagina no pueden
 * discrepar.
 *
 * Los grupos responden a lo que el usuario quiere saber: que viene, que hago, mi campo y si ya
 * paso. "Panorama" va solo arriba, sin titulo. "Mi campo" queda abajo, pero sube justo debajo de
 * "Hoy" mientras falten lotes o activos (ver `ordenarGrupos`): el Panorama guia la carga inicial.
 *
 * Hay pantallas que existen y se alcanzan desde otra (`enMenu: false`): no ocupan un lugar en el
 * menu y mientras se las usa marcan la seccion que las contiene (`activaComo`).
 */
export interface Seccion {
  segmento: string;
  etiqueta: string;
  icono: NombreIcono;
  /** Que resuelve la pantalla, en una linea. Se usa como tooltip del menu contraido. */
  proposito: string;
  /** Con `false` la pantalla existe pero no aparece en el menu. */
  enMenu?: false;
  /** Segmento del menu que queda marcado mientras se esta en esta pantalla. */
  activaComo?: string;
}

export interface GrupoNavegacion {
  titulo: string | null;
  secciones: Seccion[];
}

export const GRUPOS: GrupoNavegacion[] = [
  {
    titulo: null,
    secciones: [
      { segmento: "", etiqueta: "Panorama", icono: "panorama", proposito: "Cómo está el campo hoy" },
    ],
  },
  {
    titulo: "Qué viene",
    secciones: [
      { segmento: "alertas", etiqueta: "Alertas", icono: "alerta", proposito: "Agua prevista en las próximas 48 horas" },
      { segmento: "pronostico", etiqueta: "Pronóstico", icono: "pronostico", proposito: "Lluvia de los próximos días y lo que ya cayó" },
      {
        segmento: "simulacion",
        etiqueta: "Probar una lluvia",
        icono: "simulador",
        proposito: "Qué pasaría si llueve",
        enMenu: false,
        activaComo: "pronostico",
      },
    ],
  },
  {
    titulo: "Qué hago",
    secciones: [
      { segmento: "plan-accion", etiqueta: "Plan de acción", icono: "plan", proposito: "Qué proteger primero" },
    ],
  },
  {
    titulo: "Mi campo",
    secciones: [
      { segmento: "lotes", etiqueta: "Lotes", icono: "lotes", proposito: "Dibujar lotes y cargar lo que tienen" },
      { segmento: "activos", etiqueta: "Activos", icono: "activos", proposito: "Hacienda, maquinaria e instalaciones" },
      { segmento: "ajustes", etiqueta: "Datos y acceso", icono: "ajustes", proposito: "CUIT, RENSPA y quién más accede" },
      {
        segmento: "evento-2025",
        etiqueta: "Historia del campo",
        icono: "historico",
        proposito: "Cuándo tuvo agua tu campo, con fotos del satélite",
        enMenu: false,
        activaComo: "lotes",
      },
    ],
  },
  {
    titulo: "Si ya pasó",
    secciones: [
      { segmento: "danos", etiqueta: "Declarar daños", icono: "danos", proposito: "Porcentaje de daño por cultivo y activo" },
      { segmento: "impacto", etiqueta: "Cuánto se perdió", icono: "impacto", proposito: "Cuánto se perdió, a precio de mercado" },
      { segmento: "informes", etiqueta: "Informes", icono: "informe", proposito: "Informe de emergencia agropecuaria en PDF" },
    ],
  },
];

const TITULO_MI_CAMPO = "Mi campo";

/** Los grupos tal como se ven en el menu. Con datos pendientes, "Mi campo" sube justo debajo de "Hoy". */
export function ordenarGrupos(pendiente: boolean): GrupoNavegacion[] {
  if (!pendiente) return GRUPOS;
  const miCampo = GRUPOS.find((g) => g.titulo === TITULO_MI_CAMPO);
  if (!miCampo) return GRUPOS;
  const [inicio, ...resto] = GRUPOS.filter((g) => g !== miCampo);
  return [inicio, miCampo, ...resto];
}

export interface AccesoBarra {
  etiqueta: string;
  segmento: string;
  icono: NombreIcono;
  /** Titulo del grupo que marca este acceso (null: "Hoy"). */
  grupo: string | null;
}

/** Accesos de la barra inferior en pantallas chicas; el resto se abre con "Mas". */
export const GRUPOS_BARRA: AccesoBarra[] = [
  { etiqueta: "Hoy", segmento: "", icono: "panorama", grupo: null },
  { etiqueta: "Qué viene", segmento: "alertas", icono: "alerta", grupo: "Qué viene" },
  { etiqueta: "Qué hago", segmento: "plan-accion", icono: "plan", grupo: "Qué hago" },
  { etiqueta: "Mi campo", segmento: "lotes", icono: "lotes", grupo: TITULO_MI_CAMPO },
];

export function rutaDe(establecimientoId: string, segmento: string): string {
  return segmento ? `/establecimientos/${establecimientoId}/${segmento}` : `/establecimientos/${establecimientoId}`;
}

/** El grupo al que pertenece una seccion, para el antetitulo de cada pantalla. */
export function grupoDe(segmento: string): string | null {
  return GRUPOS.find((g) => g.secciones.some((s) => s.segmento === segmento))?.titulo ?? null;
}

/**
 * Seccion activa a partir de la URL. Todo lo que cuelga de /lotes/... (el detalle de un lote,
 * la carga de un cultivo) sigue marcando "Lotes": el usuario no salio de ahi. Las pantallas
 * fuera del menu marcan la seccion que declaran en `activaComo`.
 */
export function seccionActiva(pathname: string, establecimientoId: string): string {
  const base = `/establecimientos/${establecimientoId}`;
  const resto = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\//, "") : "";
  const segmento = resto.split("/")[0] ?? "";
  const seccion = GRUPOS.flatMap((g) => g.secciones).find((s) => s.segmento === segmento);
  return seccion?.activaComo ?? segmento;
}
