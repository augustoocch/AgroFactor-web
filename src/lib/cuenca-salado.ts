import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import type { MultiPolygon } from "geojson";
import cuencaGeoJson from "./datos/cuenca_salado.json";
import type { Coordenada } from "@/lib/types";

/**
 * La Cuenca del Salado es la zona donde el modelo de riesgo está validado. Fuera de ella el
 * sistema calcula igual, pero sin respaldo: la pantalla avisa, no bloquea.
 *
 * El contorno es el mismo que usa el motor de riesgo (límite SSRH, dato público).
 */
const CUENCA = cuencaGeoJson as unknown as MultiPolygon;

/** GeoJSON va en (lon, lat); Coordenada va en { lat, lon }. */
export function puntoEnCuenca(punto: Coordenada): boolean {
  return booleanPointInPolygon([punto.lon, punto.lat], CUENCA);
}

/**
 * Un lote cuenta como "en la cuenca" según su centro. Sin vértices todavía no hay nada que
 * avisar, así que devuelve true.
 */
export function anilloEnCuenca(anillo: Coordenada[]): boolean {
  if (anillo.length === 0) return true;
  const lat = anillo.reduce((suma, c) => suma + c.lat, 0) / anillo.length;
  const lon = anillo.reduce((suma, c) => suma + c.lon, 0) / anillo.length;
  return puntoEnCuenca({ lat, lon });
}
