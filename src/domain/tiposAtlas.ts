// Los nombres de las acciones del Atlas, sin nada más, para que deshacer.ts los importe sin dar la vuelta por
// acciones.ts (el mismo ciclo que evita tiposMesa.ts). accionesAtlas.ts comprueba que esta lista y sus cuerpos
// coinciden. Sin imports.

export const TIPOS_ACCION_ATLAS = [
  'crear-mapa-atlas', 'editar-mapa-atlas', 'borrar-mapa-atlas',
  'poner-marca', 'editar-marca', 'mover-marca', 'borrar-marca', 'revelar-marca',
] as const;

export type NombreAccionAtlas = (typeof TIPOS_ACCION_ATLAS)[number];

/** Los tipos de acción del Atlas, para reconocerlas en acciones.ts. */
export const TIPOS_ATLAS: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_ATLAS);

/** Todas se pueden deshacer (deshacer.ts). */
export const DESHACIBLES_ATLAS: readonly NombreAccionAtlas[] = [...TIPOS_ACCION_ATLAS];
