// Los nombres de las acciones del tablero de investigación, sin nada más, para que deshacer.ts los importe sin dar la
// vuelta por acciones.ts (como tiposAtlas.ts). accionesInvestigacion.ts comprueba que esta lista y sus cuerpos
// coinciden. Sin imports.

export const TIPOS_ACCION_INVESTIGACION = [
  'crear-tablero-inv', 'editar-tablero-inv', 'borrar-tablero-inv',
  'poner-pieza-inv', 'editar-pieza-inv', 'mover-pieza-inv', 'bloquear-pieza-inv', 'quitar-pieza-inv',
  'atar-cordel-inv', 'editar-cordel-inv', 'reatar-cordel-inv', 'cortar-cordel-inv',
  'estado-pieza-inv', 'ocultar-pieza-inv', 'ocultar-cordel-inv',
  'poner-zona-inv', 'editar-zona-inv', 'mover-zona-inv', 'quitar-zona-inv',
] as const;

export type NombreAccionInvestigacion = (typeof TIPOS_ACCION_INVESTIGACION)[number];

/** Los tipos de acción del tablero de investigación, para reconocerlas en acciones.ts. */
export const TIPOS_INVESTIGACION: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_INVESTIGACION);

/** Todas se pueden deshacer (deshacer.ts). */
export const DESHACIBLES_INVESTIGACION: readonly NombreAccionInvestigacion[] = [...TIPOS_ACCION_INVESTIGACION];
