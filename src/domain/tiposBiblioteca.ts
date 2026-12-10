// Los nombres de las acciones con las que el Máster ordena la biblioteca (accionesBiblioteca.ts), sin nada más, para
// deshacer.ts. Sin imports.

export const TIPOS_ACCION_BIBLIOTECA = ['bib-crear', 'bib-editar', 'bib-olvidar'] as const;

export type NombreAccionBiblioteca = (typeof TIPOS_ACCION_BIBLIOTECA)[number];

export const TIPOS_BIBLIOTECA: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_BIBLIOTECA);

/** Todo se deshace: crear, cambiar en lote y quitar fichas. */
export const DESHACIBLES_BIBLIOTECA: readonly NombreAccionBiblioteca[] = TIPOS_ACCION_BIBLIOTECA;
