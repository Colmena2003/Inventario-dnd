// Qué ve cada jugador de cada objeto (docs/vtt/ANALISIS.md, A1.3 en objetos). Tres casos, además de las bolsas privadas:
//   · oculto (`acceso: 'ninguno'`): solo lo ve el DM; botín preparado que la party aún no ha encontrado;
//   · sin identificar (`acceso: 'limitado'`): los jugadores ven su `aspecto` («Poción desconocida») y no lo que es;
//   · a la vista de solo algunos (`loVen`): además del DM, solo los jugadores de esos personajes.
// Con tablas, quien decide es el servidor (nivel_fila en supabase/15-objetos-acceso.sql, la misma regla que nivelFila en
// acceso.ts): no manda a cada navegador lo que no debe ver, y de lo sin identificar solo los campos de
// CAMPOS_LIMITADOS.objetos. Sin servidor (campañas de este navegador), la pantalla usa `vistaPara`.
// La biblioteca no puede enseñar lo que se esconde así: sincronizarBiblioteca reserva la ficha (`reservaFicha`).

import { CAMPOS_DM, CAMPOS_LIMITADOS, filaPara, type Lector } from './acceso';
import { esTipoCofre, type ElementoCofre } from './cofres';
import type { Fila } from './tablas';
import type { AspectoObjeto, Estado, FichaObjeto, Objeto } from './tipos';
import { igualDatos } from './igual';

export const ASPECTO_DEFECTO: AspectoObjeto = { nombre: 'Objeto desconocido', icono: 'bag' };

/** A la vista de toda la party (sin contar las bolsas privadas). */
export const esPublico = (o: Pick<Objeto, 'acceso' | 'loVen'>) => !o.acceso && !o.loVen?.length;

const privadaDe = (o: Objeto, bolsas: Map<string, Objeto>) => (o.dentroDe ? bolsas.get(o.dentroDe)?.privadaPara : undefined);

export const bolsasDe = (objetos: Objeto[]) => new Map(objetos.filter((o) => o.contenedor).map((o) => [o.id, o]));

/** Las columnas de lectura de la fila de un objeto: bolsa privada (`s`), acceso y quién lo ve (`para`). */
export function columnasObjeto(o: Objeto, bolsas: Map<string, Objeto>): Pick<Fila, 's' | 'acceso' | 'para'> {
  return { s: privadaDe(o, bolsas) ?? null, acceso: o.acceso ?? null, para: o.loVen?.length ? o.loVen.join(',') : null };
}

/** Las escenas que ve la party. */
export const escenasALaVista = (e: Pick<Estado, 'escenas'>): ReadonlySet<string> => new Set((e.escenas ?? []).filter((x) => x.visible).map((x) => x.id));

/**
 * El objeto con el acceso que tiene de verdad: lo que está en el suelo de una escena preparada solo lo ve el DM, como sus
 * fichas (cosasMapa.ts). No se guarda en él: al poner la escena a la vista, vuelve a verse solo.
 */
export const conSitio = (o: Objeto, aLaVista: ReadonlySet<string>): Objeto =>
  (o.propietario.tipo === 'suelo' && o.acceso !== 'ninguno' && !aLaVista.has(o.propietario.escenaId) ? { ...o, acceso: 'ninguno' } : o);

/** Si la party ve un cofre: enseñado o ya abierto y, si está en el mapa, en una escena a la vista. */
export const cofreALaVista = (c: ElementoCofre, aLaVista: ReadonlySet<string>) =>
  !esTipoCofre(c) && !!(c.visible || c.abierto) && (!c.mapa || aLaVista.has(c.mapa.escenaId));

/** Las de una ficha de la biblioteca: la oculta a mano o reservada a un jugador (`s`) y la reservada al DM. */
export const columnasFicha = (f: FichaObjeto): Pick<Fila, 's' | 'acceso'> =>
  ({ s: f.ocultaPara ?? f.soloPara ?? null, acceso: f.soloDm ? 'ninguno' : null });

/**
 * A quién se reserva una ficha según los objetos que salen de ella: a nadie si alguno está a la vista de todos; a un
 * jugador si todos están en bolsas privadas suyas; al DM en lo demás (ocultos, sin identificar, de solo algunos).
 * undefined si no hay ninguno a la vista de este navegador: se queda como estaba (el DM no ve lo de las bolsas privadas).
 */
export function reservaFicha(objetos: Objeto[], bolsas: Map<string, Objeto>): { soloPara?: string; soloDm?: true } | undefined {
  if (!objetos.length) return undefined;
  if (objetos.some((o) => !privadaDe(o, bolsas) && esPublico(o))) return {};
  const duenos = new Set(objetos.map((o) => privadaDe(o, bolsas)));
  if (objetos.every(esPublico) && duenos.size === 1) return { soloPara: [...duenos][0]! };
  return { soloDm: true };
}

/**
 * Un objeto sin identificar tal como llega a un jugador (solo CAMPOS_LIMITADOS.objetos), con lo que falta para
 * enseñarlo: el nombre y el dibujo de su aspecto. Lo añadido no se manda nunca de vuelta: las filas guardadas del
 * navegador también pasan por aquí (completar en tablas.ts), así que no cuenta como cambio.
 */
export function completarObjeto(d: Record<string, unknown>): Record<string, unknown> {
  if ('nombre' in d) return d;
  const a = (d.aspecto as AspectoObjeto | undefined) ?? ASPECTO_DEFECTO;
  return {
    nombre: a.nombre, icono: a.icono ?? 'bag', categoria: 'Varios', rareza: 'común', valorPo: 0, pesoKg: 0, cantidad: 1,
    ...(a.imagenUrl ? { imagenUrl: a.imagenUrl } : {}), ...(a.descripcion ? { descripcion: a.descripcion } : {}),
    ...d,
  };
}

/** Lo que ve un jugador de un objeto que conoce entero o sin identificar (null si no lo ve). */
export function objetoPara(o: Objeto, bolsas: Map<string, Objeto>, l: Lector, { conBolsas = true } = {}): Objeto | null {
  const cols = columnasObjeto(o, bolsas);
  const f = filaPara({ t: 'objetos', id: o.id, d: o as unknown as Record<string, unknown>, ...cols, ...(conBolsas ? {} : { s: null }) }, l);
  return f ? (completarObjeto(f.d) as unknown as Objeto) : null;
}

/**
 * La campaña tal como la ve un jugador, sin servidor: sin los objetos ocultos ni los que no son para él, los sin
 * identificar con su aspecto, y sin las fichas reservadas al DM. Las bolsas privadas se quedan como están (la pantalla
 * ya las cierra). Al DM se le devuelve igual. Con tablas ya llega así del servidor y no cambia nada.
 */
export function vistaPara(e: Estado, l: Lector): Estado {
  if (l.esDm) return e;
  const bolsas = bolsasDe(e.objetos);
  let cambia = false;
  const objetos: Objeto[] = [];
  const vista = escenasALaVista(e);
  for (const x of e.objetos) {
    const o = conSitio(x, vista);
    const v = esPublico(o) ? o : objetoPara(o, bolsas, l, { conBolsas: false });
    if (v !== x) cambia = true;
    if (v) objetos.push(v);
  }
  const biblioteca = (e.biblioteca ?? []).filter((f) => !f.soloDm);
  if (biblioteca.length !== (e.biblioteca ?? []).length) cambia = true;
  // Los cofres: solo los que están a la vista, y sin lo de dentro (lo que manda el servidor, acceso.ts)
  let cofres = e.cofres;
  if (e.cofres?.length) {
    const ocultos: readonly string[] = CAMPOS_DM.cofres;
    cofres = e.cofres.filter((c) => !esTipoCofre(c) && !c.plantilla && cofreALaVista(c, vista))
      .map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => !ocultos.includes(k))) as typeof c);
    cambia = true;
  }
  return cambia ? { ...e, objetos, ...(e.biblioteca ? { biblioteca } : {}), ...(e.cofres ? { cofres } : {}) } : e;
}

const ASPECTO_POR_CATEGORIA: Partial<Record<Objeto['categoria'], string>> = {
  Pociones: 'Poción desconocida', Pergaminos: 'Pergamino desconocido', Armas: 'Arma desconocida', Armaduras: 'Armadura desconocida',
  Comida: 'Comida desconocida', Materiales: 'Material desconocido',
};

/** La cara de un objeto al dejarlo sin identificar, si el DM no pone otra: el nombre por su categoría y su mismo dibujo. */
export const aspectoPorDefecto = (o: Pick<Objeto, 'categoria' | 'icono'>): AspectoObjeto =>
  ({ nombre: ASPECTO_POR_CATEGORIA[o.categoria] ?? ASPECTO_DEFECTO.nombre, icono: o.icono });

/** Quién ve el objeto: oculto, sin identificar (con su aspecto) o de solo algunos. Lo hace el DM (acción visibilidad-objeto). */
export function cambiarVisibilidad(e: Estado, objetoId: string, v: { acceso: Objeto['acceso'] | null; loVen: string[] | null; aspecto?: AspectoObjeto | null }): Estado {
  return {
    ...e,
    objetos: e.objetos.map((o) => {
      if (o.id !== objetoId) return o;
      const { acceso: _a, loVen: _l, aspecto: _x, ...resto } = o;
      const aspecto = v.acceso === 'limitado' ? (v.aspecto ?? o.aspecto ?? aspectoPorDefecto(o)) : undefined;
      return {
        ...resto,
        ...(v.acceso ? { acceso: v.acceso } : {}),
        ...(v.loVen?.length ? { loVen: v.loVen } : {}),
        ...(aspecto ? { aspecto: { ...aspecto, nombre: aspecto.nombre.trim().slice(0, 80) || ASPECTO_DEFECTO.nombre } } : {}),
      };
    }),
  };
}

/** Lo que cambia quién ve un objeto (o cómo lo ven): solo lo toca el DM. */
export const tocaVisibilidad = (antes: Partial<Objeto> | undefined, despues: Partial<Objeto>) =>
  (antes?.acceso ?? null) !== (despues.acceso ?? null)
  || !igualDatos(antes?.loVen ?? [], despues.loVen ?? [])
  || !igualDatos(antes?.aspecto ?? null, despues.aspecto ?? null);

/** Los campos que un jugador ve de un objeto sin identificar (los mismos que tablas_campos en el SQL). */
export const CAMPOS_OBJETO_LIMITADO: readonly string[] = CAMPOS_LIMITADOS.objetos;
