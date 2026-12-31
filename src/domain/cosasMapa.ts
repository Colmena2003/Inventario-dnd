// Lo que hay puesto en el mapa y no es una ficha: los cofres de botín (cofres.ts), los vendedores (tiendas.ts) y lo que
// alguien ha dejado en el suelo (un objeto cuyo propietario es una casilla, tipos.ts). Cada cosa sigue viviendo en su
// sitio de siempre: aquí solo se dice dónde está, quién la ve y desde dónde se alcanza.
//
// Reglas:
//   · una cosa ocupa una casilla de una escena; la pone, mueve y quita el Máster (acción `poner-cosa`);
//   · un jugador deja y coge lo del suelo con `mover-objeto`, como con el alijo;
//   · las monedas del suelo son un objeto con `monedas`: al cogerlas van a una bolsa (la de alguien o la común), nunca al
//     inventario;
//   · una tienda puede ir en una casilla (`mapa`) o con una criatura (`enCriatura`): entonces va donde vaya su ficha;
//   · lo de una escena que aún no está a la vista no llega a los jugadores (tablas.ts y visibilidad.ts), y lo que tapan la
//     niebla o la visión no se les pinta, como las fichas;
//   · en combate, coger, dejar o abrir algo pide tenerlo al lado (5 pies). Fuera de combate no se mide.
// Puro: el azar del botín entra como `rng`.

import { enCombate } from './accionesComunes';
import { datosFicha } from './biblioteca';
import { cofresDe, formulaValida, valorFormula, type Cofre } from './cofres';
import { escena } from './escenas';
import { casillasDe, fichaDeActor, PIES_CASILLA } from './fichas';
import { distanciaEntre } from './movimiento';
import { asomaDeLaNiebla } from './niebla';
import { aplicarMonedas, CERO, CLAVES, juntarMonedas, monedasActivas, monedasDeBolsa, texto as textoMonedas, vacia, type Bolsa, type ClaveMoneda, type ResultadoMonedas } from './monedas';
import { normalizar } from './actor';
import { totalEnPo } from './reglas';
import { reglasMesaDe } from './reglasMesa';
import type { Tienda } from './tiendas';
import type { Estado, FichaObjeto, Monedas, Objeto, Propietario } from './tipos';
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
    cofres: aqui(cofresDe(e)).filter((c) => !c.plantilla && (quien.esDm || c.visible || c.abierto)),
    tiendas: aqui(e.tiendas).filter((t) => !t.de && !t.enCriatura && (quien.esDm || t.abierta)),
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

/** Un puñado de monedas en el suelo. Su valor cuenta para verlo en po; el nombre dice cuántas hay de cada una. */
export const objetoMonedas = (id: string, m: Monedas): Objeto => ({
  id, cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null, nombre: textoMonedas(m), categoria: 'Varios', rareza: 'común',
  icono: 'bag', valorPo: totalEnPo(m), pesoKg: 0, monedas: m,
} as Objeto);

const monedasValidas = (m: Monedas) => CLAVES.every((k) => Number.isInteger(m[k]) && m[k] >= 0) && !vacia(m);

/** Saca monedas de una bolsa y las deja en una casilla. El id del objeto viaja en la acción. */
export function soltarMonedas(e: Estado, a: { bolsa: Bolsa; monedas: Monedas; sitio: SitioMapa; objetoId: string }, actor: string): ResultadoMonedas {
  if (!monedasValidas(a.monedas)) return { ok: false, motivo: 'Di cuántas monedas dejas' };
  if (!escena(e, a.sitio.escenaId)) return { ok: false, motivo: 'Esa escena ya no existe' };
  if (e.objetos.some((o) => o.id === a.objetoId)) return { ok: true, estado: e }; // la acción repetida
  const delta = Object.fromEntries(CLAVES.map((k) => [k, -a.monedas[k]])) as unknown as Monedas;
  const r = aplicarMonedas(e, [{ bolsa: a.bolsa, delta }], actor, `Dejó ${textoMonedas(a.monedas)} en el suelo`);
  if (!r.ok) return r;
  return { ok: true, estado: { ...r.estado, objetos: [...r.estado.objetos, { ...objetoMonedas(a.objetoId, a.monedas), propietario: enSuelo(a.sitio) }] } };
}

/** Coge unas monedas del suelo: van a esa bolsa y el montón desaparece. */
export function cogerMonedas(e: Estado, a: { objetoId: string; bolsa: Bolsa }, actor: string): ResultadoMonedas {
  const o = e.objetos.find((x) => x.id === a.objetoId);
  if (!o?.monedas) return { ok: false, motivo: 'Esas monedas ya no están' };
  // Una moneda que el Máster ha quitado de la campaña se da en las que hay, sin perder valor
  const activas = monedasActivas(e);
  const m = CLAVES.some((k) => o.monedas![k] && !activas.includes(k)) ? juntarMonedas(o.monedas, activas) : o.monedas;
  const r = aplicarMonedas(e, [{ bolsa: a.bolsa, delta: m }], actor, `Cogió ${textoMonedas(m)} del suelo`);
  return r.ok ? { ok: true, estado: { ...r.estado, objetos: r.estado.objetos.filter((x) => x.id !== o.id) } } : r;
}

/** Lo que se puede dejar de una bolsa: todas las monedas que tiene. */
export const hayMonedas = (e: Estado, b: Bolsa) => !vacia(monedasDeBolsa(e, b));

const MONEDA_ESCRITA: Record<string, ClaveMoneda> = { ppt: 'ppt', platino: 'ppt', po: 'po', oro: 'po', pe: 'pe', electro: 'pe', pp: 'pp', plata: 'pp', pc: 'pc', cobre: 'pc' };
/** Si una línea del botín de una criatura son monedas: «po», «monedas de oro» o «2d6 po» (con su fórmula). */
export function monedaEscrita(nombre: string): { k: ClaveMoneda; formula?: string } | null {
  const m = /^(?:(\d[\dd+\-×x* ]*?)\s+)?(?:(?:monedas?|piezas?) de )?(ppt|platino|po|oro|pe|electro|pp|plata|pc|cobre)$/.exec(normalizar(nombre).trim());
  return m ? { k: MONEDA_ESCRITA[m[2]], ...(m[1] ? { formula: m[1].trim() } : {}) } : null;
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
  const monedas = { ...CERO };
  const cosas = lista.flatMap((b, n): Objeto[] => {
    const texto = b.cantidad?.trim();
    const f = b.fichaId ? (e.biblioteca ?? []).find((x) => x.id === b.fichaId) : undefined;
    const nombre = f?.nombre ?? b.nombre?.trim();
    if (!nombre) return [];
    const dinero = f ? null : monedaEscrita(nombre);
    const formula = texto || dinero?.formula;
    if (dinero && (!formula || formulaValida(formula))) { monedas[dinero.k] += formula ? Math.max(0, valorFormula(formula, rng)) : 1; return []; }
    // Una cantidad que no se entiende («varias») cuenta como una y se queda escrita en el nombre
    const raro = !!texto && !formulaValida(texto);
    const cantidad = texto && !raro ? valorFormula(texto, rng) : 1;
    if (cantidad < 1) return [];
    const id = `${idBase}-o${n}`;
    if (f) return [objetoDeFicha(f, id, cantidad)];
    return [{ id, cantidad, propietario: { tipo: 'alijo' }, equipadoEn: null, nombre: raro ? `${nombre} (${texto})` : nombre, categoria: 'Varios', rareza: 'común', icono: 'bag', valorPo: 0, pesoKg: 0, ...(b.nota?.trim() ? { descripcion: b.nota.trim() } : {}) } as Objeto];
  });
  // Todas las monedas, juntas en un montón
  return vacia(monedas) ? cosas : [...cosas, objetoMonedas(`${idBase}-m`, monedas)];
}

/** Las tiendas que lleva una criatura, por el id de la criatura: su ficha es la vendedora. Un jugador, solo las abiertas. */
export function tiendasEnCriaturas(e: Pick<Estado, 'tiendas'>, quien: { esDm: boolean }): Map<string, Tienda> {
  const m = new Map<string, Tienda>();
  for (const t of e.tiendas ?? []) if (t.enCriatura && !t.de && (quien.esDm || t.abierta) && !m.has(t.enCriatura)) m.set(t.enCriatura, t);
  return m;
}
