// Los nombres de las acciones de tiendas y tratos (accionesTiendas.ts), sin nada más, para deshacer.ts. Sin imports.

export const TIPOS_ACCION_TIENDAS = ['guardar-tienda', 'borrar-tienda', 'proponer-trato', 'responder-trato', 'borrar-trato', 'reputacion-tiendas', 'abrir-trueque', 'cambiar-trueque', 'pedir-trastienda', 'responder-trastienda', 'tirar-trastienda', 'abrir-trastienda', 'ayudar-trueque', 'sincronizar-trueques', 'contratar-servicio', 'reponer-tiendas', 'configurar-tiradas-tienda', 'reiniciar-tiradas-tienda', 'tirar-en-tienda', 'resolver-tiradas-tienda'] as const;

export type NombreAccionTiendas = (typeof TIPOS_ACCION_TIENDAS)[number];

export const TIPOS_TIENDAS: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_TIENDAS);

/** Se deshace montar o quitar una tienda y lo que el Máster pone en sus tiradas; un trato no (decidido: un trato cerrado no
 *  se deshace con «Deshacer») ni una tirada hecha (lo tirado, tirado está). */
export const DESHACIBLES_TIENDAS: readonly NombreAccionTiendas[] = ['guardar-tienda', 'borrar-tienda', 'reputacion-tiendas', 'configurar-tiradas-tienda', 'reiniciar-tiradas-tienda'];
