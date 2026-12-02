// Los nombres de las acciones del registro de la party (accionesConocidos.ts), sin nada más, para que deshacer.ts los
// importe sin dar la vuelta por acciones.ts (como tiposAtlas.ts). accionesConocidos.ts comprueba que coinciden. Sin imports.

export const TIPOS_ACCION_CONOCIDOS = [
  'crear-conocido', 'editar-conocido', 'borrar-conocido', 'quien-ve-conocido', 'nota-conocido', 'borrar-nota-conocido',
] as const;

export type NombreAccionConocidos = (typeof TIPOS_ACCION_CONOCIDOS)[number];

export const TIPOS_CONOCIDOS: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_CONOCIDOS);

/** Todas se pueden deshacer (deshacer.ts). */
export const DESHACIBLES_CONOCIDOS: readonly NombreAccionConocidos[] = [...TIPOS_ACCION_CONOCIDOS];
