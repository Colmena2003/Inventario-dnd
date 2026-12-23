// Lo que hay puesto en el mapa y no es una ficha: los cofres de botín (cofres.ts), los vendedores (tiendas.ts) y lo que
// alguien ha dejado en el suelo (un objeto cuyo propietario es una casilla, tipos.ts). Cada cosa sigue viviendo en su
// sitio de siempre: aquí solo se dice dónde está, quién la ve y desde dónde se alcanza.
//
// Reglas:
//   · una cosa ocupa una casilla de una escena; la pone, mueve y quita el Máster (acción `poner-cosa`);
//   · un jugador deja y coge lo del suelo con `mover-objeto`, como con el alijo;
//   · lo de una escena que aún no está a la vista no llega a los jugadores (tablas.ts y visibilidad.ts), y lo que tapan la
//     niebla o la visión no se les pinta, como las fichas;
//   · en combate, coger, dejar o abrir algo pide tenerlo al lado (5 pies). Fuera de combate no se mide.
// Puro: el azar del botín entra como `rng`.

import { enCombate } from './accionesComunes';
import { datosFicha } from './biblioteca';
import { formulaValida, valorFormula, type Cofre } from './cofres';
import { escena } from './escenas';
import { casillasDe, fichaDeActor, PIES_CASILLA } from './fichas';
import { distanciaEntre } from './movimiento';
import { asomaDeLaNiebla } from './niebla';
import { reglasMesaDe } from './reglasMesa';
import type { Tienda } from './tiendas';
import type { Estado, FichaObjeto, Objeto, Propietario } from './tipos';
import { fichaVista, type Campo } from './vision';
import { visionDe } from './visionMesa';

/** Una casilla de una escena. */
export interface SitioMapa { escenaId: string; x: number; y: number }

export type TipoCosa = 'cofre' | 'tienda';

/** Lo que hay suelto en una casilla. */
export interface Monton {
  clave: string;
  sitio: SitioMapa;
  /** Lo que se ve (lo de dentro de una bolsa va con ella). */
  objetos: Objeto[];
  /** La party no ve nada de lo que hay (solo el Máster). */
  escondido: boolean;
}

export interface CosasMapa { cofres: Cofre[]; tiendas: Tienda[]; montones: Monton[] }

/** El propietario de lo que está en esa casilla. */
export const enSuelo = (s: SitioMapa): Extract<Propietario, { tipo: 'suelo' }> => ({ tipo: 'suelo', escenaId: s.escenaId, x: Math.floor(s.x), y: Math.floor(s.y) });

/** Los objetos sueltos de una escena, juntos por casilla. */
export function montonesDe(e: Pick<Estado, 'objetos'>, escenaId: string): Monton[] {
  const m = new Map<string, Monton>();
  for (const o of e.objetos) {
    const p = o.propietario;
    if (p.tipo !== 'suelo' || p.escenaId !== escenaId || o.dentroDe) continue;
    const clave = `${p.x},${p.y}`;
    const ya = m.get(clave) ?? { clave, sitio: { escenaId, x: p.x, y: p.y }, objetos: [], escondido: true };
    ya.objetos.push(o);
    if (o.acceso !== 'ninguno') ya.escondido = false;
    m.set(clave, ya);
  }
  return [...m.values()];
}

/**
 * Lo que ve quien mira en una escena. El estado que le llega a un jugador ya no trae lo escondido (visibilidad.ts); aquí
 * se le quita además lo que tapan la niebla y, con la visión encendida (`campo`), lo que no ven sus fichas.
 */
export function cosasDeEscena(e: Estado, escenaId: string | undefined, quien: { esDm: boolean }, campo?: Campo | null): CosasMapa {
  const x = escena(e, escenaId);
  if (!x) return { cofres: [], tiendas: [], montones: [] };
  const ev = campo && !quien.esDm ? visionDe(x) : null;
  const una = { ancho: 1, alto: 1 };
  const seVe = (s: SitioMapa) => quien.esDm
    || (!!x.visible && asomaDeLaNiebla(x.niebla, s.x, s.y, una) && (!campo || !ev || fichaVista(campo, ev, s, una)));
  const aqui = <T extends { mapa?: SitioMapa }>(l: T[] | undefined) => (l ?? []).filter((c) => c.mapa?.escenaId === x.id && seVe(c.mapa));
  return {
    cofres: aqui(e.cofres).filter((c) => !c.plantilla && (quien.esDm || c.visible || c.abierto)),
    tiendas: aqui(e.tiendas).filter((t) => !t.de && (quien.esDm || t.abierta)),
    montones: montonesDe(e, x.id).filter((m) => seVe(m.sitio) && (quien.esDm || !m.escondido))
      // El Máster mirando como un jugador tiene lo escondido en su estado: tampoco se pinta
      .map((m) => (quien.esDm ? m : { ...m, objetos: m.objetos.filter((o) => o.acceso !== 'ninguno') })),
  };
}

/** Por qué ese personaje no llega a una casilla: solo se mide en combate, a 5 pies de su ficha. */
export function motivoAlcance(e: Estado, personajeId: string, s: SitioMapa): string | null {
  if (!enCombate(e, personajeId)) return null;
  const f = fichaDeActor(e, s.escenaId, personajeId);
  if (!f) return 'Tu personaje no está en esa escena';
  const pies = distanciaEntre({ x: f.x, y: f.y, ...casillasDe(e, f) }, { x: s.x, y: s.y, ancho: 1, alto: 1 }, reglasMesaDe(e).diagonales);
  return pies <= PIES_CASILLA ? null : `Acércate: estás a ${pies} pies y hay que estar a ${PIES_CASILLA}`;
}

/** Dónde cae lo que suelta un personaje: la casilla del centro de su ficha en la escena en la que está. */
export function sitioDeActor(e: Estado, escenaId: string | undefined, actorId: string): SitioMapa | null {
  const f = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined;
  if (!f) return null;
  const { ancho, alto } = casillasDe(e, f);
  // Con un ancho par, el centro cae en una raya: la casilla de arriba a la izquierda de las cuatro
  return { escenaId: f.escenaId, x: Math.ceil(f.x + ancho / 2) - 1, y: Math.ceil(f.y + alto / 2) - 1 };
}

/** Un objeto nuevo a partir de una ficha de la biblioteca, con las cargas llenas y sin sitio aún. */
export function objetoDeFicha(f: FichaObjeto, id: string, cantidad: number): Objeto {
  const d = datosFicha(f);
  return { ...(d as Objeto), id, cantidad, propietario: { tipo: 'alijo' }, equipadoEn: null, fichaId: f.id, ...(d.cargasMax ? { cargas: d.cargasMax } : {}) };
}

/**
 * Los objetos del botín de una criatura (el que tiene apuntado en su ficha), con sus cantidades ya tiradas. Lo que no
 * tiene ficha en la biblioteca sale con su nombre y sin precio. Los ids salen de `idBase`.
 */
export function botinDeInstancia(e: Estado, instanciaId: string, idBase: string, rng: () => number = Math.random): Objeto[] {
  const i = (e.instancias ?? []).find((x) => x.id === instanciaId);
  // Convertida en otra cosa (polimorfar.ts), sigue llevando lo suyo: el de su ficha, no el de la forma
  const lista = (e.bestiario ?? []).find((c) => c.id === i?.criaturaId)?.botin ?? [];
  return lista.flatMap((b, n): Objeto[] => {
    const texto = b.cantidad?.trim();
    const f = b.fichaId ? (e.biblioteca ?? []).find((x) => x.id === b.fichaId) : undefined;
    const nombre = f?.nombre ?? b.nombre?.trim();
    if (!nombre) return [];
    // Una cantidad que no se entiende («varias») cuenta como una y se queda escrita en el nombre
    const raro = !!texto && !formulaValida(texto);
    const cantidad = texto && !raro ? valorFormula(texto, rng) : 1;
    if (cantidad < 1) return [];
    const id = `${idBase}-o${n}`;
    if (f) return [objetoDeFicha(f, id, cantidad)];
    return [{ id, cantidad, propietario: { tipo: 'alijo' }, equipadoEn: null, nombre: raro ? `${nombre} (${texto})` : nombre, categoria: 'Varios', rareza: 'común', icono: 'bag', valorPo: 0, pesoKg: 0, ...(b.nota?.trim() ? { descripcion: b.nota.trim() } : {}) } as Objeto];
  });
}
