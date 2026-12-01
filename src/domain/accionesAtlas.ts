// Las acciones del Atlas (atlas.ts). Viven aquí, como las del tablero en accionesMesa.ts, para que acciones.ts solo las
// enchufe: tipo, permiso, reductor y deshacer, una línea en cada sitio. Cada acción nueva:
//   1. su cuerpo en `CuerpoAccionAtlas` (solo datos; ningún campo puede llamarse `id`, `fecha` ni `quien`);
//   2. su nombre en `TIPOS_ACCION_ATLAS` de tiposAtlas.ts (si falta, no compila);
//   3. su permiso en `motivoAccionAtlas` (y en supabase/19-atlas.sql, aplicar_accion);
//   4. lo que hace en `reducirAtlas`, puro y repetible (los ids, de la acción; nada de Math.random ni Date.now).
//
// Permisos de siempre: el DM puede todo y un espectador solo mira (eso ya lo filtra acciones.ts). Los mapas los sube
// el DM. Una marca la pone cualquiera que juegue, firmada con su personaje; solo quien la puso (o el DM) la cambia, la
// mueve o la borra. Las secretas son del DM.

import { ErrorAccion } from './acciones';
import {
  AUTOR_DM, autorDe, limpiarDatos, mapaAtlas, mapasAtlas, MAPAS_MAX, MARCAS_POR_MAPA, marcaAtlas, marcasAtlas, motivoDatosMarca,
  motivoNombre, motivoSitio, nombreEstado, puedeTocarMarca, type DatosMarca, type ElementoAtlas, type MarcaAtlas,
} from './atlas';
import { anotar } from './registro';
import type { Rol } from './roles';
import { DESHACIBLES_ATLAS, TIPOS_ATLAS, type NombreAccionAtlas } from './tiposAtlas';
import type { EntradaRegistro, Estado } from './tipos';

/** Lo que lleva cada acción del Atlas. */
export type CuerpoAccionAtlas =
  /** Un mapa nuevo en el atlas, con una imagen de Recursos ya subida. */
  | { tipo: 'crear-mapa-atlas'; mapaId: string; nombre: string; recursoId: string }
  | { tipo: 'editar-mapa-atlas'; mapaId: string; nombre: string }
  /** Quita el mapa del atlas con sus marcas (la imagen sigue en Recursos). */
  | { tipo: 'borrar-mapa-atlas'; mapaId: string }
  /** `secreta`: solo el DM, y solo la ve él hasta que la enseña. */
  | { tipo: 'poner-marca'; marcaId: string; mapaId: string; x: number; y: number; datos: DatosMarca; secreta?: boolean }
  | { tipo: 'editar-marca'; marcaId: string; cambios: Partial<DatosMarca> }
  | { tipo: 'mover-marca'; marcaId: string; x: number; y: number }
  | { tipo: 'borrar-marca'; marcaId: string }
  /** El DM enseña a todos una marca secreta. */
  | { tipo: 'revelar-marca'; marcaId: string };

export type TipoAccionAtlas = CuerpoAccionAtlas['tipo'];

// Si un cuerpo de aquí no está en tiposAtlas.ts, o al revés, esta línea no compila
const mismosTipos: [TipoAccionAtlas] extends [NombreAccionAtlas] ? ([NombreAccionAtlas] extends [TipoAccionAtlas] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_ATLAS, TIPOS_ATLAS };

export function esAccionAtlas<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionAtlas> {
  return TIPOS_ATLAS.has(a.tipo);
}

const SOLO_DM_ATLAS: Partial<Record<TipoAccionAtlas, string>> = {
  'crear-mapa-atlas': 'Solo el DM sube los mapas del atlas',
  'editar-mapa-atlas': 'Solo el DM cambia los mapas del atlas',
  'borrar-mapa-atlas': 'Solo el DM quita mapas del atlas',
  'revelar-marca': 'Solo el DM enseña sus marcas secretas',
};

const ajena = (m: MarcaAtlas, e: Estado) => {
  if (m.autor === AUTOR_DM) return 'Esa marca es del DM: propónselo';
  const p = e.personajes.find((x) => x.id === m.autor);
  return `Esa marca es de ${p?.nombre.split(' ')[0] ?? 'otro personaje'}: solo la cambia quien la puso`;
};

/**
 * Por qué este rol no puede hacer la acción del Atlas (null si puede). acciones.ts ya ha descartado al espectador y a
 * quien no ha elegido rol.
 */
export function motivoAccionAtlas(e: Estado, a: CuerpoAccionAtlas, rol: Rol): string | null {
  const soloDm = SOLO_DM_ATLAS[a.tipo];
  if (soloDm) return rol.tipo === 'dm' ? null : soloDm;
  switch (a.tipo) {
    case 'poner-marca':
      if (a.secreta && rol.tipo !== 'dm') return 'Solo el DM pone marcas secretas';
      return autorDe(rol) ? null : 'Elige tu personaje para marcar el mapa';
    case 'editar-marca': case 'mover-marca': case 'borrar-marca': {
      const m = marcaAtlas(e, a.marcaId);
      if (!m) return null; // ya no está: lo dice el reductor
      return puedeTocarMarca(m, rol) ? null : ajena(m, e);
    }
    default:
      return null;
  }
}

const SIN_MAPA = 'Ese mapa ya no está en el atlas';
const SIN_MARCA = 'Esa marca ya no está en el mapa';

/** La imagen de un mapa del atlas: un recurso de Recursos que siga ahí, con su tamaño. */
function imagenDe(e: Estado, recursoId: string) {
  const d = (e.documentos ?? []).find((x) => x.id === recursoId);
  if (!d?.recurso || !d.imagenUrl) throw new ErrorAccion('Esa imagen ya no está en Recursos');
  return { ancho: d.recurso.ancho, alto: d.recurso.alto };
}

const conAtlas = (e: Estado, lista: ElementoAtlas[]): Estado => {
  const { atlas: _fuera, ...sin } = e;
  return lista.length ? { ...sin, atlas: lista } : sin;
};

const comprobar = (m: string | null) => { if (m) throw new ErrorAccion(m); };

/** Una línea en el registro de partida, como un «/me» de quien lo hace: «Ana marcó…». Id fijo: al repetir la acción no se duplica. */
function nota(e: Estado, a: { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }, texto: string, n = 0): Estado {
  const rol = a.quien.rol;
  const quien = rol?.tipo === 'jugador' ? rol.personajeId : rol?.tipo === 'dm' ? 'dm' : undefined;
  const entrada = { id: `${a.id}:atlas${n || ''}`, fecha: a.fecha, autor: a.quien.actor, ...(quien ? { quien } : {}), tipo: 'mensaje', emote: true, texto } as EntradaRegistro;
  return anotar(e, entrada);
}

/** Aplica la acción del Atlas al estado. Lanza ErrorAccion si ya no vale. */
export function reducirAtlas(e: Estado, a: CuerpoAccionAtlas & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const lista = e.atlas ?? [];
  const cambiar = (id: string, f: (x: ElementoAtlas) => ElementoAtlas) => conAtlas(e, lista.map((x) => (x.id === id ? f(x) : x)));
  switch (a.tipo) {
    case 'crear-mapa-atlas': {
      if (lista.some((x) => x.id === a.mapaId)) return e; // ya creado (la acción repetida)
      comprobar(motivoNombre(a.nombre, 'el mapa'));
      if (mapasAtlas(e).length >= MAPAS_MAX) throw new ErrorAccion(`El atlas aguanta ${MAPAS_MAX} mapas: quita alguno antes`);
      imagenDe(e, a.recursoId);
      const nombre = a.nombre.trim();
      const x = conAtlas(e, [...lista, { clase: 'mapa', id: a.mapaId, nombre, recursoId: a.recursoId, creada: a.fecha, actualizada: a.fecha }]);
      return nota(x, a, `añadió el mapa «${nombre}» al atlas`);
    }
    case 'editar-mapa-atlas': {
      if (!mapaAtlas(e, a.mapaId)) throw new ErrorAccion(SIN_MAPA);
      comprobar(motivoNombre(a.nombre, 'el mapa'));
      return cambiar(a.mapaId, (x) => ({ ...x, nombre: a.nombre.trim(), actualizada: a.fecha }));
    }
    case 'borrar-mapa-atlas': {
      const m = mapaAtlas(e, a.mapaId);
      if (!m) throw new ErrorAccion(SIN_MAPA);
      const x = conAtlas(e, lista.filter((y) => y.id !== a.mapaId && !(y.clase === 'marca' && y.mapaId === a.mapaId)));
      return nota(x, a, `quitó el mapa «${m.nombre}» del atlas`);
    }
    case 'poner-marca': {
      if (lista.some((x) => x.id === a.marcaId)) return e;
      const mapa = mapaAtlas(e, a.mapaId);
      if (!mapa) throw new ErrorAccion(SIN_MAPA);
      const datos = limpiarDatos(a.datos);
      comprobar(motivoDatosMarca(datos));
      comprobar(motivoSitio(a.x, a.y, imagenDe(e, mapa.recursoId)));
      if (marcasAtlas(e).filter((x) => x.mapaId === a.mapaId).length >= MARCAS_POR_MAPA) {
        throw new ErrorAccion(`Un mapa aguanta ${MARCAS_POR_MAPA} marcas: borra alguna antes`);
      }
      const rol = a.quien.rol;
      const autor = rol ? autorDe(rol) : null;
      if (!autor) throw new ErrorAccion('Elige tu personaje para marcar el mapa', true);
      const marca: MarcaAtlas = {
        clase: 'marca', id: a.marcaId, mapaId: a.mapaId, x: a.x, y: a.y, ...datos,
        ...(a.secreta ? { secreta: true as const } : {}), autor, creada: a.fecha, actualizada: a.fecha,
      };
      const x = conAtlas(e, [...lista, marca]);
      // Lo secreto no sale en el registro de toda la party: se anota al enseñarlo
      return a.secreta ? x : nota(x, a, `marcó «${marca.nombre}» en ${mapa.nombre} (${nombreEstado(marca.estado).toLowerCase()})`);
    }
    case 'editar-marca': {
      const m = marcaAtlas(e, a.marcaId);
      if (!m) throw new ErrorAccion(SIN_MARCA);
      const cambios = limpiarDatos(a.cambios);
      comprobar(motivoDatosMarca(cambios));
      const sinResumen = 'resumen' in a.cambios && !cambios.resumen;
      const x = cambiar(m.id, (y) => {
        const z = { ...(y as MarcaAtlas), ...cambios, actualizada: a.fecha };
        if (sinResumen) delete z.resumen;
        return z;
      });
      // El cambio de estado sí se cuenta: «confirmó», «despejó» o «volvió a rumor»
      if (m.secreta || !cambios.estado || cambios.estado === m.estado) return x;
      const verbo = cambios.estado === 'confirmado' ? 'confirmó' : cambios.estado === 'despejado' ? 'despejó' : 'devolvió a rumor';
      return nota(x, a, `${verbo} «${cambios.nombre ?? m.nombre}»`);
    }
    case 'mover-marca': {
      const m = marcaAtlas(e, a.marcaId);
      if (!m) throw new ErrorAccion(SIN_MARCA);
      const mapa = mapaAtlas(e, m.mapaId);
      comprobar(motivoSitio(a.x, a.y, mapa ? imagenDe(e, mapa.recursoId) : undefined));
      return cambiar(m.id, (y) => ({ ...y, x: a.x, y: a.y, actualizada: a.fecha }) as MarcaAtlas);
    }
    case 'borrar-marca': {
      const m = marcaAtlas(e, a.marcaId);
      if (!m) throw new ErrorAccion(SIN_MARCA);
      const x = conAtlas(e, lista.filter((y) => y.id !== m.id));
      return m.secreta ? x : nota(x, a, `borró la marca «${m.nombre}»`);
    }
    case 'revelar-marca': {
      const m = marcaAtlas(e, a.marcaId);
      if (!m) throw new ErrorAccion(SIN_MARCA);
      if (!m.secreta) return e;
      const x = cambiar(m.id, (y) => {
        const { secreta: _fuera, ...resto } = y as MarcaAtlas;
        return { ...resto, actualizada: a.fecha };
      });
      return nota(x, a, `enseñó «${m.nombre}» en el atlas`);
    }
  }
}
