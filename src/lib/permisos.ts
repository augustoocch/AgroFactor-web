import type { MiAcceso, RolAcceso } from "@/lib/types";

/**
 * Espejo de PermisosEstablecimiento (api-core). El backend es quien decide; esto solo evita
 * mostrar botones que van a volver 403.
 *
 * Titular = propietario, o el administrador mientras el campo esta cedido. El asesor ve y opera
 * igual que el titular, sin gestionar accesos ni borrar. El propietario con el campo cedido no ve
 * nada: solo puede finalizar la cesion.
 */
export type Accion = "ver" | "operar" | "gestionarAsesores" | "ceder" | "finalizarCesion" | "borrar";

const PERMISOS: Record<MiAcceso, readonly Accion[]> = {
  PROPIETARIO: ["ver", "operar", "gestionarAsesores", "ceder", "borrar"],
  PROPIETARIO_CEDIDO: ["finalizarCesion"],
  ADMINISTRADOR: ["ver", "operar", "gestionarAsesores", "finalizarCesion"],
  ASESOR: ["ver", "operar"],
  NINGUNO: [],
};

export function puede(acceso: MiAcceso | undefined, accion: Accion): boolean {
  return acceso ? PERMISOS[acceso].includes(accion) : false;
}

export const ETIQUETA_ACCESO: Record<MiAcceso, string> = {
  PROPIETARIO: "Propietario",
  PROPIETARIO_CEDIDO: "Propietario (cedido)",
  ADMINISTRADOR: "Administrador · arriendo",
  ASESOR: "Asesor técnico",
  NINGUNO: "Sin acceso",
};

export const FRASE_ESTAS_COMO: Partial<Record<MiAcceso, string>> = {
  ASESOR: "Estás como asesor técnico",
  ADMINISTRADOR: "Estás como administrador (arriendo)",
};

/** Lo que cada rol puede hacer, en el lenguaje del productor. La regla sigue siendo `puede()`. */
export const MATRIZ_PERMISOS: readonly { texto: string; accion: Accion }[] = [
  { texto: "Ver y cargar lotes, cultivos, activos y daños", accion: "operar" },
  { texto: "Armar planes y generar informes", accion: "operar" },
  { texto: "Invitar a un asesor", accion: "gestionarAsesores" },
  { texto: "Ceder el campo por arriendo", accion: "ceder" },
  { texto: "Terminar la cesión", accion: "finalizarCesion" },
  { texto: "Borrar el campo", accion: "borrar" },
];

/**
 * Filas que se le muestran a quien tiene ese acceso. `puede()` sigue espejando al backend (el
 * administrador sí puede finalizar la cesión), pero hoy no hay botón para hacerlo: no se lo
 * prometemos en pantalla. Vuelve a mostrarse cuando exista el botón.
 */
export function filasParaMostrar(acceso: MiAcceso | undefined): readonly { texto: string; accion: Accion }[] {
  return acceso === "ADMINISTRADOR" ? MATRIZ_PERMISOS.filter((fila) => fila.accion !== "finalizarCesion") : MATRIZ_PERMISOS;
}

/**
 * Lo que va a poder (y no) quien recibe una invitación. Se deriva del acceso que le da cada rol:
 * un asesor queda como ASESOR y quien recibe una cesión como ADMINISTRADOR.
 */
function quePuede(acceso: MiAcceso): { puede: string[]; noPuede: string[] } {
  const filas = filasParaMostrar(acceso);
  return {
    puede: filas.filter((fila) => puede(acceso, fila.accion)).map((fila) => fila.texto),
    noPuede: filas.filter((fila) => !puede(acceso, fila.accion)).map((fila) => fila.texto),
  };
}

export const QUE_PUEDE_EL_INVITADO: Record<RolAcceso, { puede: string[]; noPuede: string[] }> = {
  ASESOR: quePuede("ASESOR"),
  ADMINISTRADOR: quePuede("ADMINISTRADOR"),
};

/** "2027-06-30" -> "30/06/2027", sin pasar por Date (evita el corrimiento de zona horaria). */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
