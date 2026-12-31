// Los nombres de las acciones de los cofres de botín (accionesCofres.ts), sin nada más, para deshacer.ts. Sin imports.

export const TIPOS_ACCION_COFRES = ['guardar-cofre', 'borrar-cofre', 'pedir-cofre', 'abrir-cofre', 'rechazar-cofre', 'guardar-tipo-cofre', 'borrar-tipo-cofre'] as const;

export type NombreAccionCofres = (typeof TIPOS_ACCION_COFRES)[number];

export const TIPOS_COFRES: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_COFRES);

/**
 * Se deshace lo del Máster: preparar, quitar y abrir (si se equivoca, el botín vuelve al cofre). Pedir que se abra no:
 * es un instante, el Máster lo resuelve enseguida.
 */
export const DESHACIBLES_COFRES: readonly NombreAccionCofres[] = ['guardar-cofre', 'borrar-cofre', 'abrir-cofre', 'rechazar-cofre', 'guardar-tipo-cofre', 'borrar-tipo-cofre'];
