// La munición cargada: qué flechas, virotes, balas o agujas dispara un personaje. Mientras la tiene cargada, suma lo suyo a
// los ataques del arma que la usa («You have a +1 bonus to attack and damage rolls made with this piece of magic ammunition»)
// y cada disparo gasta una. Es opcional: sin cargar ninguna, nada cuenta ni se gasta. Puro.

import { armaDeObjeto } from './competenciasEquipo';
import type { Estado, MunicionTirada, Objeto, Personaje, RefAtaque } from './tipos';

type Familia = 'flecha' | 'virote' | 'honda' | 'aguja' | 'fuego';
const DE_NOMBRE: readonly (readonly [RegExp, Familia])[] = [
  [/\b(?:crossbow bolts?|bolts?|virotes?|saetas?)\b/i, 'virote'], [/\b(?:arrows?|flechas?)\b/i, 'flecha'],
  [/\b(?:needles?|agujas?)\b/i, 'aguja'], [/\b(?:firearm|musket|pistol|mosquete|pistola)\b/i, 'fuego'], [/\b(?:sling|bullets?|honda|balas?)\b/i, 'honda'],
];
const familiaDe = (nombre: string): Familia | null => DE_NOMBRE.find(([re]) => re.test(nombre))?.[1] ?? null;

function familiaDeArma(arma: Objeto): Familia | null {
  const k = armaDeObjeto(arma);
  return !k ? null : /crossbow/.test(k) ? 'virote' : /bow$/.test(k) ? 'flecha' : k === 'sling' ? 'honda' : k === 'blowgun' ? 'aguja' : /musket|pistol/.test(k) ? 'fuego' : null;
}

/** ¿La dispara esa arma? Si no se sabe qué arma o qué munición es (caseras), sí. */
export function valeMunicion(arma: Objeto, municion: Pick<Objeto, 'nombre'>): boolean {
  const a = familiaDeArma(arma), m = familiaDe(municion.nombre);
  return !!arma.propiedades?.includes('municion') && (!a || !m || a === m);
}

/** La que tiene cargada y sigue llevando encima. */
export const municionCargada = (e: Pick<Estado, 'objetos'>, p: Pick<Personaje, 'id' | 'municion'>): Objeto[] =>
  (p.municion ?? []).flatMap((id) => e.objetos.filter((o) => o.id === id && o.tipo === 'municion' && o.cantidad > 0 && o.propietario.tipo === 'personaje' && o.propietario.id === p.id));

export const estaCargada = (e: Pick<Estado, 'objetos' | 'personajes'>, o: Objeto): boolean => {
  const id = o.propietario.tipo === 'personaje' ? o.propietario.id : null, p = e.personajes.find((x) => x.id === id);
  return !!p && municionCargada(e, p).some((x) => x.id === o.id);
};

/** «Arrows (20)» es un paquete: al cargarlo se cuenta por unidades. */
function porUnidades(o: Objeto): Objeto {
  const m = /^(.+?) \((\d+)\)$/.exec(o.nombre), n = m ? Number(m[2]) : 1;
  return !m || n < 2 ? o : { ...o, nombre: m[1], cantidad: o.cantidad * n, pesoKg: Math.round((o.pesoKg / n) * 1000) / 1000, valorPo: Math.round((o.valorPo / n) * 1000) / 1000 };
}

/** Por qué no se puede cargar (null: se puede). */
export function motivoCargar(e: Estado, objetoId: string): string | null {
  const o = e.objetos.find((x) => x.id === objetoId);
  if (!o) return 'Esa munición ya no está';
  if (o.tipo !== 'municion') return `${o.nombre} no es munición`;
  return o.propietario.tipo === 'personaje' ? null : 'Tiene que llevarla un personaje';
}

/** La carga (y descarga la otra de su clase) o la descarga. */
export function cargarMunicion(e: Estado, objetoId: string, si: boolean): Estado {
  if (motivoCargar(e, objetoId)) return e;
  const o = e.objetos.find((x) => x.id === objetoId)!, duenoId = (o.propietario as { id: string }).id, f = familiaDe(o.nombre);
  return {
    ...e,
    objetos: si ? e.objetos.map((x) => (x.id === objetoId ? porUnidades(x) : x)) : e.objetos,
    personajes: e.personajes.map((p) => {
      if (p.id !== duenoId) return p;
      const { municion: _m, ...resto } = p;
      const quedan = municionCargada(e, p).filter((x) => x.id !== objetoId && (!si || familiaDe(x.nombre) !== f)).map((x) => x.id), lista = si ? [...quedan, objetoId] : quedan;
      return lista.length ? { ...resto, municion: lista } : resto;
    }),
  };
}

/** Lo que se guarda en la tirada: con la última flecha ya gastada, el daño sigue sumando lo suyo. */
export const copiaMunicion = (o: Objeto): MunicionTirada => ({ id: o.id, nombre: o.nombre, ...(o.edicion ? { edicion: o.edicion } : {}), ...(o.bonoMagico ? { bonoMagico: o.bonoMagico } : {}) });

/** El estado como estaba al disparar: con esa munición cargada (o ninguna), aunque después se gastara o se cambiara. */
export function conMunicionDe(e: Estado, r: RefAtaque): Estado {
  const p = e.personajes.find((x) => x.id === r.personajeId), ahora = p ? municionCargada(e, p) : [];
  if (!p || (!r.municion && !ahora.length) || (r.municion && ahora.length === 1 && ahora[0].id === r.municion.id && (ahora[0].bonoMagico ?? 0) === (r.municion.bonoMagico ?? 0))) return e;
  const personajes = e.personajes.map((x) => (x.id === p.id ? { ...x, municion: r.municion ? [r.municion.id] : undefined } : x));
  if (!r.municion) return { ...e, personajes };
  const copia = { icono: 'bow', categoria: 'Armas', rareza: 'común', pesoKg: 0, valorPo: 0, ...r.municion, tipo: 'municion', cantidad: 1, propietario: { tipo: 'personaje', id: p.id }, equipadoEn: null } as Objeto;
  return { ...e, personajes, objetos: [...e.objetos.filter((o) => o.id !== copia.id), copia] };
}

/** El disparo gasta una. En combate se apunta, para recoger después; la mágica no: «once it hits a target, the ammunition is no longer magical». */
export function gastarMunicion(e0: Estado, r: RefAtaque | undefined): Estado {
  const o = r?.municion && e0.objetos.find((x) => x.id === r.municion!.id);
  if (!o || o.tipo !== 'municion') return e0;
  const e = e0.encuentro?.activo && o.rareza === 'común' && !o.bonoMagico && !o.danosExtra?.length ? apuntarDisparo(e0, r!.personajeId, o) : e0;
  return { ...e, objetos: o.cantidad > 1 ? e.objetos.map((x) => (x.id === o.id ? { ...x, cantidad: x.cantidad - 1 } : x)) : e.objetos.filter((x) => x.id !== o.id) };
}

const apuntarDisparo = (e: Estado, personajeId: string, o: Objeto): Estado => ({
  ...e, personajes: e.personajes.map((p) => {
    if (p.id !== personajeId) return p;
    const l = p.disparada ?? [];
    return { ...p, disparada: l.some((x) => x.objeto.id === o.id) ? l.map((x) => (x.objeto.id === o.id ? { ...x, n: x.n + 1 } : x)) : [...l, { objeto: { ...o, cantidad: 1 }, n: 1 }] };
  }),
});

/**
 * Lo que puede recoger al acabar el combate. [2014] «At the end of the battle, you can recover half your expended ammunition by
 * taking a minute to search the battlefield»; [2024] igual, redondeando hacia abajo.
 */
export const porRecoger = (e: Pick<Estado, 'encuentro' | 'personajes'>, personajeId: string): { objeto: Objeto; n: number; de: number }[] =>
  (e.encuentro?.activo ? [] : e.personajes.find((p) => p.id === personajeId)?.disparada ?? []).flatMap((x) => (x.n > 1 ? [{ objeto: x.objeto, n: Math.floor(x.n / 2), de: x.n }] : []));

/** La recoge (vuelve a su montón; si ya no le quedaba ninguna, a su mochila y cargada) o la deja. */
export function recogerMunicion(e: Estado, personajeId: string, dejar = false): Estado {
  const p = e.personajes.find((x) => x.id === personajeId), l = dejar ? [] : porRecoger(e, personajeId);
  if (!p?.disparada) return e;
  const suya = (o: Objeto) => o.propietario.tipo === 'personaje' && o.propietario.id === personajeId;
  let objetos = e.objetos;
  const vuelven: string[] = [];
  for (const { objeto: o, n } of l) {
    const ya = objetos.find((x) => x.id === o.id), pila = ya && suya(ya) ? ya : undefined;
    // Si el montón se lo ha dado a otro, las recogidas no se le cuelan: van aparte
    const id = ya ? `${o.id}-recogida` : o.id;
    if (!pila && objetos.some((x) => x.id === id)) continue;
    if (!pila) { const { posicion: _p, dentroDe: _d, ...sin } = o; vuelven.push(id); objetos = [...objetos, { ...sin, id, cantidad: n, propietario: { tipo: 'personaje', id: personajeId } }]; }
    else objetos = objetos.map((x) => (x.id === o.id ? { ...x, cantidad: x.cantidad + n } : x));
  }
  const r: Estado = { ...e, objetos, personajes: e.personajes.map((x) => { if (x.id !== personajeId) return x; const { disparada: _x, ...sin } = x; return sin; }) };
  // La que se había quedado a cero estaba cargada; si entretanto ha cargado otra de su clase, manda la otra
  return vuelven.reduce((y, id) => {
    const o = y.objetos.find((x) => x.id === id)!, q = y.personajes.find((x) => x.id === personajeId)!;
    return municionCargada(y, q).some((x) => x.id !== id && familiaDe(x.nombre) === familiaDe(o.nombre)) ? y : cargarMunicion(y, id, true);
  }, r);
}
