// Ajustes de la mesa.

/**
 * Party de vuestra mesa antes de que hubiera campañas. Quien ya jugaba en ella conserva al entrar el rol
 * que tenía (store/campanas.ts). Se puede cambiar con la variable VITE_PARTY.
 */
export const PARTY_POR_DEFECTO = ((import.meta.env.VITE_PARTY as string | undefined) ?? '253UKZ').trim().toUpperCase();
