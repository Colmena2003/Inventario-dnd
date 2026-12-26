// Los interruptores de la barra: lo que un personaje decide antes de atacar y suele dejar puesto varios turnos. Se
// encienden con un clic y cambian el ataque y el daño de las armas a las que tocan (hoja.ts, ataqueCon), así que la
// probabilidad de acertar que sale al apuntar ya los cuenta.
//   · [2014] Great Weapon Master: −5 al ataque y +10 al daño, cuerpo a cuerpo con un arma pesada con la que sea competente.
//   · [2014] Sharpshooter: lo mismo con un arma a distancia con la que sea competente (no con una lanzada).
//   · [2024] Great Weapon Master: + competencia al daño con un arma pesada, en la acción de Atacar de su turno. No tiene
//     contrapartida, así que viene encendido; se apaga para un golpe que no sea de esa acción.
//   · [2024] Empowered Strikes del monje: sus golpes sin armas, de fuerza o del tipo de siempre. Viene encendido.
//   · [2024] Tactical Master del guerrero: Push, Sap o Slow en vez de la maestría del arma. Uno de los tres como mucho.
//   · Golpe no letal, para todos: quien deja a 0 PV a una criatura cuerpo a cuerpo puede dejarla inconsciente (aplicar.ts).

import { edicionPj, type Edicion } from './ediciones';
import { norm } from './texto';
import type { Estado, Personaje } from './tipos';

export type IdPasiva = 'gran-arma' | 'arma-pesada' | 'tirador' | 'golpe-fuerza' | 'tactica-push' | 'tactica-sap' | 'tactica-slow' | 'no-letal';

export interface Pasiva {
  id: IdPasiva;
  nombre: string;
  /** Lo que se lee en su ficha. */
  texto: string;
  /** Lo que cambia, en dos o tres cifras, para el botón. */
  corta: string;
  encendida: boolean;
}

interface DefPasiva extends Omit<Pasiva, 'encendida'> { dote?: RegExp; ed?: Edicion; deSerie?: true }

const GRAN_ARMA = /^(great weapon master|maestro (?:en|de) armas (?:pesadas|grandes|a dos manos))$/;
export const TIRADOR = /^(sharpshooter|tirador (?:de primera|experto|certero)|francotirador)$/;

const MAESTRO_TACTICO = /^tactical master$/;

const PASIVAS: DefPasiva[] = [
  { id: 'gran-arma', dote: GRAN_ARMA, ed: '2014', nombre: 'Great Weapon Master', corta: '−5 / +10', texto: 'Cuerpo a cuerpo con un arma pesada: −5 al ataque y, si impacta, +10 al daño.' },
  { id: 'arma-pesada', dote: GRAN_ARMA, ed: '2024', deSerie: true, nombre: 'Great Weapon Master', corta: '+ comp.', texto: 'Con un arma pesada, en la acción de Atacar de tu turno: suma tu competencia al daño. Apágalo si el ataque no es de esa acción.' },
  { id: 'tirador', dote: TIRADOR, ed: '2014', nombre: 'Sharpshooter', corta: '−5 / +10', texto: 'Con un arma a distancia: −5 al ataque y, si impacta, +10 al daño.' },
  { id: 'golpe-fuerza', dote: /^empowered strikes$/, ed: '2024', deSerie: true, nombre: 'Empowered Strikes', corta: 'de fuerza', texto: 'Tus golpes sin armas hacen daño de fuerza en vez del suyo. Apágalo si te conviene el normal.' },
  { id: 'tactica-push', dote: MAESTRO_TACTICO, ed: '2024', nombre: 'Tactical Master: Push', corta: 'Push', texto: 'Tus armas con maestría empujan (Push) en vez de usar su propiedad. Al encenderlo se apagan Sap y Slow.' },
  { id: 'tactica-sap', dote: MAESTRO_TACTICO, ed: '2024', nombre: 'Tactical Master: Sap', corta: 'Sap', texto: 'Tus armas con maestría debilitan (Sap: desventaja en su siguiente ataque) en vez de usar su propiedad. Al encenderlo se apagan Push y Slow.' },
  { id: 'tactica-slow', dote: MAESTRO_TACTICO, ed: '2024', nombre: 'Tactical Master: Slow', corta: 'Slow', texto: 'Tus armas con maestría frenan (Slow: −10 pies) en vez de usar su propiedad. Al encenderlo se apagan Push y Sap.' },
  { id: 'no-letal', nombre: 'Golpe no letal', corta: 'sin matar', texto: 'Si dejas a una criatura a 0 PV cuerpo a cuerpo, queda inconsciente en vez de morir.' },
];

export const tieneDote = (p: Pick<Personaje, 'habilidades'>, re: RegExp) => !!p.habilidades?.some((h) => re.test(norm(h.nombre)));

const puesta = (p: Personaje, d: DefPasiva) => p.pasivas?.[d.id] ?? !!d.deSerie;

/** Los interruptores de ese personaje, con la edición que juega. */
export function pasivasDe(e: Estado, p: Personaje): Pasiva[] {
  const ed = edicionPj(e, p);
  return PASIVAS.filter((d) => (!d.ed || d.ed === ed) && (!d.dote || tieneDote(p, d.dote))).map((d) => ({
    id: d.id, nombre: d.nombre, corta: d.corta, encendida: puesta(p, d),
    texto: d.id === 'no-letal' && ed === '2024' ? 'Si dejas a una criatura a 0 PV cuerpo a cuerpo, se queda con 1 PV e inconsciente en vez de morir.' : d.texto,
  }));
}

/** ¿La tiene (por su dote y su edición) y está encendida? */
export function pasivaActiva(p: Personaje, id: IdPasiva, ed: Edicion): boolean {
  const d = PASIVAS.find((x) => x.id === id)!;
  return (!d.ed || d.ed === ed) && (!d.dote || tieneDote(p, d.dote)) && puesta(p, d);
}

/** Lo que sus interruptores cambian en un arma: lo que suman al ataque y al daño, y de qué. */
export function ajustesPasivas(p: Personaje, ed: Edicion, arma: { pesada: boolean; distancia: boolean; aDistancia: boolean; competente: boolean }, competencia: number): { origen: string; ataque: number; dano: number }[] {
  const r: { origen: string; ataque: number; dano: number }[] = [];
  if (arma.pesada && !arma.distancia && arma.competente && pasivaActiva(p, 'gran-arma', ed)) r.push({ origen: 'Great Weapon Master', ataque: -5, dano: 10 });
  if (arma.pesada && pasivaActiva(p, 'arma-pesada', ed)) r.push({ origen: 'Great Weapon Master', ataque: 0, dano: competencia });
  if (arma.aDistancia && arma.competente && pasivaActiva(p, 'tirador', ed)) r.push({ origen: 'Sharpshooter', ataque: -5, dano: 10 });
  return r;
}

/**
 * Lo que las dotes de tiro quitan de en medio al atacar con un arma, leído en cada edición:
 *   · Sharpshooter: sin desventaja a larga distancia y sin cobertura media ni de tres cuartos; en 2024, tampoco por tener
 *     un enemigo a 5 pies, y las desventajas solo se quitan con armas a distancia (no con una jabalina lanzada).
 *   · Crossbow Expert: sin desventaja a 5 pies (en 2014, con cualquier ataque a distancia; en 2024, con ballestas).
 *   · Gunner: sin desventaja a 5 pies (cualquier ataque a distancia; solo está en 2014).
 *   · Bomber: las armas arrojadizas, sin desventaja a larga distancia (solo está en 2024).
 *   · Spell Sniper: los conjuros, sin cobertura media ni de tres cuartos; en 2024, tampoco desventaja a 5 pies.
 */
export function tiroSinEstorbos(p: Personaje | undefined, ed: Edicion, con: { arma?: string; conjuro?: boolean; lanzada?: boolean; /** Un arma cuerpo a cuerpo (lanzada). */ armaCac?: boolean } = {}): { lejos: boolean; cobertura: boolean; pegado: boolean } {
  if (!p) return { lejos: false, cobertura: false, pegado: false };
  const tirador = !con.conjuro && tieneDote(p, TIRADOR);
  // [2024] Long Shots y Firing in Melee: «on your attack rolls with Ranged weapons»; la jabalina lanzada no es un arma a distancia
  const sinDesventaja = tirador && !(ed === '2024' && con.armaCac);
  const francotirador = !!con.conjuro && tieneDote(p, /^(spell sniper|francotirador (?:de conjuros|arcano|magico)|tirador de conjuros)$/);
  const ballesta = tieneDote(p, /^(crossbow expert|experto (?:en|con) ballestas?)$/) && (ed === '2014' || /crossbow|ballesta/i.test(con.arma ?? ''));
  const pistolero = tieneDote(p, /^(gunner|pistolero|artillero)$/);
  return { lejos: sinDesventaja || (!!con.lanzada && tieneDote(p, /^bomber$/)), cobertura: tirador || francotirador, pegado: ((sinDesventaja || francotirador) && ed === '2024') || ballesta || pistolero };
}

const TACTICAS = { 'tactica-push': 'Push', 'tactica-sap': 'Sap', 'tactica-slow': 'Slow' } as const;
/** [2024] Tactical Master: «you can replace that property with the Push, Sap, or Slow property for that attack». La que tiene puesta. */
export function tacticaPuesta(p: Pick<Personaje, 'habilidades'> & Partial<Pick<Personaje, 'pasivas'>>): 'Push' | 'Sap' | 'Slow' | null {
  const id = (Object.keys(TACTICAS) as (keyof typeof TACTICAS)[]).find((x) => p.pasivas?.[x]);
  return id && tieneDote(p, MAESTRO_TACTICO) ? TACTICAS[id] : null;
}

/** Lo que cambia al pulsar un interruptor: el suyo y, si no pueden ir juntos, los otros. */
export const alPulsar = (x: Pick<Pasiva, 'id' | 'encendida'>): Record<string, boolean> =>
  ({ ...(x.id in TACTICAS && !x.encendida ? Object.fromEntries(Object.keys(TACTICAS).map((y) => [y, false])) : {}), [x.id]: !x.encendida });
