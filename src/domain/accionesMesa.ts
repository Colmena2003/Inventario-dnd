// Las acciones del tablero (Listado B de docs/vtt/ANALISIS.md: escenas, fichas en el mapa, niebla, dibujo…).
//
// Viven aquí y no en acciones.ts para que el bloque Mesa (docs/hoja-de-ruta/PC1-MESA.md) las añada sin tocar el
// archivo que cambia el bloque Cofre: acciones.ts solo las enchufa (tipo, permiso, reductor y deshacer), una línea en
// cada sitio. Cada acción nueva:
//   1. su cuerpo en `CuerpoAccionMesa` (solo datos; ningún campo puede llamarse `id`, `fecha` ni `quien`);
//   2. su nombre en `TIPOS_ACCION_MESA` de tiposMesa.ts (si falta, no compila);
//   3. su permiso en `motivoAccionMesa` (y en el SQL: aplicar_accion, con la regla de docs/hoja-de-ruta);
//   4. lo que hace en `reducirMesa`, puro y repetible (los ids, de la acción; nada de Math.random ni Date.now);
//   5. en `DESHACIBLES_MESA` de tiposMesa.ts si se puede deshacer.

import { ErrorAccion } from './acciones';
import {
  conCambios, escena, escenasDe, ID_PRINCIPAL, limpiarMesa, motivoCuadricula, motivoNombreEscena, nombreCopia, NOMBRE_PRINCIPAL, principalDe,
  type CambiosEscena, type Escena, type MesaEscenas,
} from './escenas';
import { motivoReglasMesa, type ReglasMesa } from './reglasMesa';
import type { Rol } from './roles';
import { DESHACIBLES_MESA, TIPOS_MESA, type NombreAccionMesa } from './tiposMesa';
import type { Estado } from './tipos';

/** Lo que lleva cada acción del tablero. */
export type CuerpoAccionMesa =
  // ── Escenas (B1, escenas.ts) ──
  | { tipo: 'crear-escena'; escenaId: string; nombre: string; carpeta?: string; mapaId?: string; visible?: boolean }
  | { tipo: 'editar-escena'; escenaId: string; cambios: CambiosEscena }
  | { tipo: 'duplicar-escena'; escenaId: string; copiaId: string }
  | { tipo: 'borrar-escena'; escenaId: string }
  /** El orden nuevo de las escenas (las que no estén en la lista quedan detrás, como estaban). */
  | { tipo: 'ordenar-escenas'; orden: string[] }
  /**
   * Lleva al grupo a una escena (sin `personajes`: a todos, y nadie se queda en otra) o solo a esos personajes. Con
   * `escenaId` null y personajes, los devuelve a la escena del grupo. Una escena preparada pasa a estar a la vista.
   */
  | { tipo: 'activar-escena'; escenaId: string | null; personajes?: string[] }
  /** Crea la escena principal si la campaña aún no la tiene (las de antes; las nuevas ya nacen con ella). */
  | { tipo: 'asegurar-principal' }
  /** Retira a esos personajes de la escena en la que estén: vuelven a la escena principal. */
  | { tipo: 'retirar-de-escena'; personajes: string[] }
  // ── Reglas de mesa (reglasMesa.ts, M-1f): las que se pasen; las demás se quedan como estaban ──
  | { tipo: 'reglas-mesa'; reglas: ReglasMesa };

export type TipoAccionMesa = CuerpoAccionMesa['tipo'];

// Las listas de nombres viven en tiposMesa.ts (sin imports, para no hacer un ciclo con deshacer.ts). Si un cuerpo de
// aquí no está allí, o al revés, esta línea no compila.
const mismosTipos: [TipoAccionMesa] extends [NombreAccionMesa] ? ([NombreAccionMesa] extends [TipoAccionMesa] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_MESA, TIPOS_MESA };

/** Lo que solo hace el Máster, con el motivo para los demás. */
const SOLO_DM_MESA: Partial<Record<TipoAccionMesa, string>> = {
  'crear-escena': 'Solo el Máster prepara las escenas',
  'editar-escena': 'Solo el Máster prepara las escenas',
  'duplicar-escena': 'Solo el Máster prepara las escenas',
  'borrar-escena': 'Solo el Máster prepara las escenas',
  'ordenar-escenas': 'Solo el Máster prepara las escenas',
  'activar-escena': 'Solo el Máster lleva al grupo a otra escena',
  'asegurar-principal': 'Solo el Máster prepara las escenas',
  'retirar-de-escena': 'Solo el Máster lleva al grupo a otra escena',
  'reglas-mesa': 'Solo el Máster elige las reglas de la mesa',
};

export function esAccionMesa<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionMesa> {
  return TIPOS_MESA.has(a.tipo);
}

/**
 * Por qué este rol no puede hacer la acción del tablero (null si puede). acciones.ts ya ha descartado al espectador y a
 * quien no ha elegido rol.
 */
export function motivoAccionMesa(_e: Estado, a: CuerpoAccionMesa, rol: Rol): string | null {
  const soloDm = SOLO_DM_MESA[a.tipo];
  if (soloDm && rol.tipo !== 'dm') return soloDm;
  return null;
}

const existe = (e: Estado, id: string): Escena => {
  const x = escena(e, id);
  if (!x) throw new ErrorAccion('Esa escena ya no existe');
  return x;
};

/** El mapa de una escena tiene que ser una imagen de Recursos que siga ahí. */
function comprobarMapa(e: Estado, mapaId: string | undefined) {
  if (!mapaId) return;
  const d = (e.documentos ?? []).find((y) => y.id === mapaId);
  if (!d?.recurso || !d.imagenUrl) throw new ErrorAccion('Ese mapa ya no está en Recursos');
}

const conMesa = (e: Estado, m: MesaEscenas | undefined): Estado => {
  const { mesa: _fuera, ...sin } = e;
  return m && Object.keys(m).length ? { ...sin, mesa: m } : sin;
};

/** La escena principal recién hecha: sin mapa, a la vista y con su id fijo (dos pestañas del Máster no la duplican). */
const conPrincipal = (fecha: number): Escena => ({ id: ID_PRINCIPAL, nombre: NOMBRE_PRINCIPAL, visible: true, principal: true, creada: fecha, actualizada: fecha });

/** Aplica la acción del tablero al estado. Lanza ErrorAccion si ya no vale. */
export function reducirMesa(e: Estado, a: CuerpoAccionMesa & { fecha: number }): Estado {
  const lista = escenasDe(e);
  const poner = (escenas: Escena[]): Estado => {
    const { escenas: _fuera, ...sin } = e;
    return escenas.length ? { ...sin, escenas } : sin;
  };
  switch (a.tipo) {
    case 'crear-escena': {
      if (escena(e, a.escenaId)) throw new ErrorAccion('Esa escena ya existe');
      const m = motivoNombreEscena(a.nombre, a.carpeta);
      if (m) throw new ErrorAccion(m);
      comprobarMapa(e, a.mapaId);
      const base: Escena = { id: a.escenaId, nombre: '', creada: a.fecha, actualizada: a.fecha };
      return poner([...lista, conCambios(base, { nombre: a.nombre, carpeta: a.carpeta, mapaId: a.mapaId, visible: !!a.visible }, a.fecha)]);
    }
    case 'editar-escena': {
      const x = existe(e, a.escenaId);
      // La principal está siempre a la vista y suelta, arriba del todo
      if (x.principal && a.cambios.visible === false) throw new ErrorAccion('La escena principal está siempre a la vista: es adonde vuelven los jugadores');
      if (x.principal && a.cambios.carpeta) throw new ErrorAccion('La escena principal va siempre arriba, fuera de las carpetas');
      const m = motivoNombreEscena(a.cambios.nombre, a.cambios.carpeta);
      if (m) throw new ErrorAccion(m);
      if (a.cambios.mapaId) comprobarMapa(e, a.cambios.mapaId);
      const mg = motivoCuadricula(a.cambios.cuadricula);
      if (mg) throw new ErrorAccion(mg);
      // La escena en la que está alguien no puede volver a quedar preparada: los jugadores dejarían de verla
      const m2 = e.mesa ?? {};
      if (a.cambios.visible === false && (m2.activa === x.id || Object.values(m2.jugadores ?? {}).includes(x.id))) {
        throw new ErrorAccion('Hay jugadores en esa escena: llévalos a otra antes de esconderla');
      }
      return poner(lista.map((y) => (y.id === x.id ? conCambios(y, a.cambios, a.fecha) : y)));
    }
    case 'duplicar-escena': {
      const x = existe(e, a.escenaId);
      if (escena(e, a.copiaId)) throw new ErrorAccion('Esa escena ya existe');
      // La copia sale preparada, justo detrás de la original (y la copia de la principal es una escena más)
      const { visible: _v, principal: _p, ...resto } = x;
      const copia: Escena = { ...resto, id: a.copiaId, nombre: nombreCopia(x.nombre, lista.map((y) => y.nombre)), creada: a.fecha, actualizada: a.fecha };
      const i = lista.findIndex((y) => y.id === x.id);
      return poner([...lista.slice(0, i + 1), copia, ...lista.slice(i + 1)]);
    }
    case 'borrar-escena': {
      if (existe(e, a.escenaId).principal) throw new ErrorAccion('La escena principal no se puede borrar: es adonde vuelven los jugadores');
      const quedan = lista.filter((y) => y.id !== a.escenaId);
      return conMesa(poner(quedan), limpiarMesa(e.mesa, new Set(quedan.map((y) => y.id))));
    }
    case 'ordenar-escenas': {
      const pos = new Map(a.orden.map((id, i) => [id, i]));
      const ordenadas = [...lista].sort((x, y) => (pos.get(x.id) ?? Infinity) - (pos.get(y.id) ?? Infinity));
      return poner(ordenadas);
    }
    case 'activar-escena': {
      const destino = a.escenaId ? existe(e, a.escenaId) : null;
      // Llevar a alguien a una escena preparada la pone a la vista
      const conVista = destino && !destino.visible ? poner(lista.map((y) => (y.id === destino.id ? conCambios(y, { visible: true }, a.fecha) : y))) : e;
      const m = e.mesa ?? {};
      if (!a.personajes) {
        if (!destino) throw new ErrorAccion('Elige a qué escena llevar al grupo');
        return conMesa(conVista, { activa: destino.id });
      }
      const jugadores = { ...(m.jugadores ?? {}) };
      for (const pj of a.personajes) {
        if (!e.personajes.some((p) => p.id === pj)) throw new ErrorAccion('Ese personaje ya no existe');
        // Llevarlo a la escena del grupo es lo mismo que devolverlo con todos
        if (!destino || destino.id === m.activa) delete jugadores[pj];
        else jugadores[pj] = destino.id;
      }
      return conMesa(conVista, { ...(m.activa ? { activa: m.activa } : {}), ...(Object.keys(jugadores).length ? { jugadores } : {}) });
    }
    case 'asegurar-principal':
      return principalDe(e) ? e : poner([conPrincipal(a.fecha), ...lista]);
    case 'retirar-de-escena': {
      // Hace falta la principal para volver a ella (en una campaña de antes, se crea ahora)
      const base = principalDe(e) ? e : poner([conPrincipal(a.fecha), ...lista]);
      const principal = principalDe(base)!;
      const m = e.mesa ?? {};
      const jugadores = { ...(m.jugadores ?? {}) };
      // Si el grupo está en la principal (o en ninguna), basta con devolverlo con todos
      const grupoEnPrincipal = !m.activa || m.activa === principal.id || !escena(base, m.activa);
      for (const pj of a.personajes) {
        if (!e.personajes.some((p) => p.id === pj)) throw new ErrorAccion('Ese personaje ya no existe');
        if (grupoEnPrincipal) delete jugadores[pj];
        else jugadores[pj] = principal.id;
      }
      // Si ya no queda nadie en la escena del grupo, el grupo entero está en la principal
      if (!grupoEnPrincipal && e.personajes.length && e.personajes.every((p) => jugadores[p.id] === principal.id)) return conMesa(base, { activa: principal.id });
      return conMesa(base, { ...(m.activa ? { activa: m.activa } : {}), ...(Object.keys(jugadores).length ? { jugadores } : {}) });
    }
    case 'reglas-mesa': {
      const m = motivoReglasMesa(a.reglas);
      if (m) throw new ErrorAccion(m);
      const reglas = e.party.reglas ?? {};
      return { ...e, party: { ...e.party, reglas: { ...reglas, mesa: { ...(reglas.mesa ?? {}), ...a.reglas } } } };
    }
  }
}
