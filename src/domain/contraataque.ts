// Contraatacar: las reacciones que devuelven el golpe a quien acaba de atacar, leídas del compendio en las dos ediciones.
// Salen cuando el ataque de una criatura ya está resuelto (la tarjeta dice a quién atacó, si impactó y si era cuerpo a
// cuerpo: TarjetaLanzamiento.ataques) y mientras quien reacciona tenga su reacción. Hay tres clases:
//   · con un arma cuerpo a cuerpo: Riposte (al fallarte), Retaliation y Giant Killer (al darte), Sentinel (al ir a por otro),
//     Soul of Vengeance (al atacar a quien sea bajo tu voto) y Mage Slayer de 2014 (al lanzar un conjuro a tu lado);
//   · con un rasgo: Wrath of the Storm, Storm's Thunder, Fury of the Frost Giant… (su receta, rasgosAuto.ts, contra él);
//   · con un conjuro: Hellish Rebuke.
// Aquí solo se dice cuáles se pueden usar; el ataque, el rasgo y el conjuro son los de siempre.

import { sinRazaSeparada } from './usosRaza';
import { actorDe } from './actor';
import { agotadoRecurso } from './economia';
import { opcionesDe } from './conjuros';
import { edicionPj, type Edicion } from './ediciones';
import { modoAutomatismo } from './automatismos';
import { modoReaccion } from './preferencias';
import { gastoDeRasgo, piesActores, tieneMarca } from './proteger';
import { deIdHabilidadObjeto, habilidadesDeObjetos, poderLanzable } from './habilidadesObjeto';
import { recetaDe } from './rasgosAuto';
import { armasOportunidad } from './oportunidad';
import { reservaSuperioridad } from './maniobras';
import type { AtaqueArma } from './hoja';
import { norm } from './texto';
import type { EfectoAtaque, EntradaRegistro, Estado, HabilidadPj, Personaje } from './tipos';

/** Lo que se tiene para decidirlo tras resolverse el golpe. */
export const VIGENCIA_CONTRAATAQUE = 45_000;

export type ClaseContra = 'arma' | 'rasgo' | 'conjuro';

interface Def {
  id: string;
  nombre: RegExp;
  ed?: Edicion;
  clase: ClaseContra;
  /** Qué ha tenido que pasar: te impacta, te falla, las dos, va a por otro, ataca a cualquiera o lanza un conjuro. */
  cuando: 'te-da' | 'te-falla' | 'te-ataca' | 'a-otro' | 'da-a-otro' | 'ataca' | 'conjuro';
  /** Solo si su ataque era cuerpo a cuerpo. */
  cac?: true;
  pies?: number;
  /** El atacante es Grande o mayor. */
  grande?: true;
  /** Es de un objeto mágico: con sus cargas o sus usos. */
  objeto?: true;
  /** Con esa arma y no con otra, y con ventaja. */
  propia?: 'ventaja' | 'normal';
  /** La marca suya que tiene que llevar quien ataca. */
  marca?: string;
  lema: string;
}

const TABLA: Def[] = [
  { id: 'riposte', nombre: /^(?:riposte|contraataque|estocada de respuesta)$/, clase: 'arma', cuando: 'te-falla', cac: true, lema: 'Te ha fallado: un ataque cuerpo a cuerpo con un dado de superioridad más de daño' },
  { id: 'retaliation', nombre: /^(?:retaliation|represalia)$/, clase: 'arma', cuando: 'te-da', pies: 5, lema: 'Te ha hecho daño: un ataque cuerpo a cuerpo' },
  { id: 'giant-killer', nombre: /^(?:giant killer|matagigantes)/, ed: '2014', clase: 'arma', cuando: 'te-ataca', pies: 5, grande: true, lema: 'Un ataque contra esa criatura Grande o mayor' },
  // [2014] «makes an attack against a target other than you»; [2024] «hits a target other than you»
  { id: 'sentinel', nombre: /^(?:sentinel|centinela)$/, ed: '2014', clase: 'arma', cuando: 'a-otro', pies: 5, lema: 'Ha atacado a otro junto a ti: un ataque cuerpo a cuerpo' },
  { id: 'sentinel', nombre: /^(?:sentinel|centinela)$/, ed: '2024', clase: 'arma', cuando: 'da-a-otro', pies: 5, lema: 'Ha golpeado a otro junto a ti: un ataque de oportunidad' },
  // [2014] «makes an attack»; [2024] «hits or misses with an attack roll»: contra quien sea
  { id: 'soul-vengeance', nombre: /^soul of vengeance$/, clase: 'arma', cuando: 'ataca', marca: 'Voto de enemistad', lema: 'Ha atacado bajo tu Voto de enemistad: un ataque cuerpo a cuerpo, si le alcanzas' },
  // [PHB 2014] «When a creature within 5 feet of you casts a spell». La de 2024 no lo trae
  { id: 'mage-slayer', nombre: /^mage slayer$/, ed: '2014', clase: 'arma', cuando: 'conjuro', pies: 5, lema: 'Ha lanzado un conjuro a tu lado: un ataque cuerpo a cuerpo' },
  // [2024, FRHoF] «Immediately after a creature within 5 feet of you hits you with a melee attack, you can make an Opportunity Attack»
  { id: 'retaliate', nombre: /^zhentarim tactics$/, clase: 'arma', cuando: 'te-da', cac: true, pies: 5, lema: 'Te ha golpeado cuerpo a cuerpo: un ataque de oportunidad' },
  { id: 'vengeful', nombre: /^vengeful assault$/, clase: 'arma', cuando: 'te-da', lema: 'Te ha hecho daño: un ataque con el arma que empuñas, si le alcanza' },
  { id: 'wrath-storm', nombre: /^wrath of the storm$/, clase: 'rasgo', cuando: 'te-da', pies: 5, lema: 'Relámpago o trueno contra quien te ha golpeado' },
  { id: 'storm-thunder', nombre: /^(?:storm's thunder|goliath \(storm giant ancestry\)|giant ancestry \(storm\))/, clase: 'rasgo', cuando: 'te-da', pies: 60, lema: '1d8 de trueno contra quien te ha dañado' },
  { id: 'frost-fury', nombre: /^fury of the frost giant$/, clase: 'rasgo', cuando: 'te-da', pies: 30, lema: 'Una ráfaga de hielo contra quien te ha golpeado' },
  { id: 'gem-dragon', nombre: /^gift of the gem dragon$/, clase: 'rasgo', cuando: 'te-da', pies: 10, lema: 'Energía telequinética contra quien te ha dañado' },
  { id: 'storm-fury', nombre: /^storm's fury$/, clase: 'rasgo', cuando: 'te-da', cac: true, lema: 'Tu nivel de hechicero en relámpago, y puede empujarlo' },
  { id: 'chilling', nombre: /^chilling retribution$/, clase: 'rasgo', cuando: 'te-da', lema: 'Salva SAB o queda aturdido' },
  { id: 'sun-shield', nombre: /^sun shield$/, clase: 'rasgo', cuando: 'te-da', cac: true, lema: '5 + SAB de daño radiante, si tu luz está encendida' },
  { id: 'represion', nombre: /^(?:hellish rebuke|represion infernal)$/, clase: 'conjuro', cuando: 'te-da', pies: 60, lema: 'Fuego contra quien te ha dañado: salvación de DES, mitad si supera' },
  // Objetos mágicos. Con la propia arma: «make one melee attack with it against any creature in your reach that deals damage to you»
  { id: 'respondona', nombre: /^sword of answering\b/, objeto: true, clase: 'arma', propia: 'ventaja', cuando: 'te-da', lema: 'Te ha hecho daño: un ataque con la espada, con ventaja. Ignora su resistencia y su inmunidad (a mano)' },
  // [EGW] «when you are hit by a melee attack, you can make a melee attack with Ruin's Wake with advantage against the attacker»
  { id: 'ruina', nombre: /^ruin's wake \((?:dormant|awakened|exalted)\)(?: · reaccion)?$/, objeto: true, clase: 'arma', propia: 'ventaja', cuando: 'te-da', cac: true, lema: 'Te ha golpeado: un ataque con la lanza, con ventaja' },
  // [MOT] Khrusor: «On a hit, the spear deals damage as normal, and the creature is blinded until the start of its next turn»
  { id: 'khrusor', nombre: /^sun's retaliation$/, objeto: true, clase: 'arma', propia: 'normal', cuando: 'te-da', pies: 5, lema: 'Te ha hecho daño: un ataque con la lanza. Si impacta, queda cegado hasta su próximo turno' },
  // Las demás se lanzan contra quien ha golpeado (poderesLanzables.ts)
  { id: 'vara-castigo', nombre: /^rod of retribution\b/, objeto: true, clase: 'conjuro', cuando: 'te-da', pies: 60, lema: '2d10 de relámpago a quien te ha dañado; mitad si supera DES' },
  { id: 'rodela', nombre: /^sapphire buckler\b/, objeto: true, clase: 'conjuro', cuando: 'te-da', pies: 5, lema: '2d6 de trueno a quien te ha dañado' },
  { id: 'runa-uven', nombre: /^deadly rebuke\b/, objeto: true, clase: 'conjuro', cuando: 'te-da', cac: true, lema: '3d6 necrótico a quien te ha golpeado' },
  { id: 'fin-sangriento', nombre: /^the bloody end \((?:awakened|exalted)\)/, objeto: true, clase: 'conjuro', cuando: 'te-da', cac: true, lema: 'Daño psíquico a quien te ha golpeado' },
  { id: 'deslumbra', nombre: /^(?:dazzling|radiant) weapon(?: · reaccion)?(?: \[|$)/, objeto: true, clase: 'conjuro', cuando: 'te-da', lema: 'Salva CON o queda cegado hasta el final de su próximo turno' },
  { id: 'repulsion', nombre: /^repulsion shield\b/, objeto: true, clase: 'conjuro', cuando: 'te-da', cac: true, pies: 5, lema: 'Lo empujas hasta 15 pies, si es Grande o más pequeño' },
];

const CIEGA: EfectoAtaque = { id: 'khrusor-ciega', nombre: "Sun's Retaliation", disparo: 'impacto', tipo: 'condicion', condicion: 'Cegado', dura: 'inicioSuyo' };

const GRANDES = new Set(['grande', 'enorme', 'gargantuesco']);

export interface Contraataque { entradaId: string; atacanteId: string; clase: ClaseContra; id: string; lema: string; habilidad: HabilidadPj; /** Solo con el arma que da el poder. */ propia?: 'ventaja' | 'normal' }

/** El contraataque de la tabla que es esa habilidad, en esa edición (para la lista de preferencias). */
export const contraataqueDeRasgo = (h: Pick<HabilidadPj, 'nombre' | 'conjuro' | 'id'>, ed: Edicion): Pick<Def, 'id' | 'lema'> | undefined => definicion(h, ed);

const definicion = (h: Pick<HabilidadPj, 'nombre' | 'conjuro' | 'id'>, ed: Edicion): Def | undefined =>
  TABLA.find((d) => (!d.ed || d.ed === ed) && !!d.objeto === !!deIdHabilidadObjeto(h.id) && (!!d.objeto || (d.clase === 'conjuro') === !!h.conjuro) && d.nombre.test(norm(h.nombre)));

type Tarjeta = Extract<EntradaRegistro, { tipo: 'lanzamiento' }>;
/** El conjuro que acaba de lanzar una criatura (no su segunda tarjeta ni lo que se repite en su área). */
const esConjuro = (x: Tarjeta) => !x.lanzamiento.rasgo && !x.lanzamiento.paso && !x.lanzamiento.repeticion && !x.lanzamiento.ataques?.length;
/** Lo que hace una criatura y se puede contestar: un ataque ya resuelto o un conjuro. */
export const contestable = (x: EntradaRegistro): x is Tarjeta =>
  x.tipo === 'lanzamiento' && !!x.lanzamiento.criatura && !x.lanzamiento.espera && (!!x.lanzamiento.ataques?.length || esConjuro(x));

/** Los contraataques que ese personaje puede hacer ahora por lo que cuenta esa tarjeta del registro. */
export function contraataquesDe(e: Estado, personajeId: string, x: EntradaRegistro, ahora: number): Contraataque[] {
  if (!contestable(x) || ahora - x.fecha > VIGENCIA_CONTRAATAQUE) return [];
  const p = e.personajes.find((y) => y.id === personajeId), atacanteId = x.lanzamiento.criatura!, malo = actorDe(e, atacanteId);
  if (!p || p.pvActual <= 0 || !malo || malo.caido || agotadoRecurso(e, p.id, 'reaccion') || modoAutomatismo(e, 'reacciones') === 'apagado') return [];
  const ed = edicionPj(e, p);
  const ataques = x.lanzamiento.ataques ?? [], mios = ataques.filter((a) => a.actorId === p.id), otros = ataques.filter((a) => a.actorId !== p.id);
  let pies: number | undefined | null = null;
  // Un mismo objeto puede traer la reacción en dos poderes (The Bloody End exaltada): una sola vez
  const vistas = new Set<string>();
  return [...sinRazaSeparada(p.habilidades ?? []), ...habilidadesDeObjetos(e, p).map((h) => poderLanzable(e, p.id, h) ?? h)].flatMap((h): Contraataque[] => {
    const d = definicion(h, ed);
    if (d?.objeto && (d.clase === 'conjuro') !== !!h.conjuro) return [];
    if (!d || modoReaccion(p, d.id) === 'nunca') return [];
    const sirve = d.cuando === 'conjuro' ? esConjuro(x) : d.cuando === 'ataca' ? ataques.length > 0 : (d.cuando === 'a-otro' || d.cuando === 'da-a-otro' ? otros : mios).some((a) =>
      (!d.cac || a.cac) && (d.cuando === 'te-ataca' || d.cuando === 'a-otro' || (d.cuando === 'te-falla' ? !a.impacta : a.impacta)));
    if (!sirve || (d.marca && !tieneMarca(e, atacanteId, d.marca, p.id)) || (d.grande && !GRANDES.has(malo.tamano ?? ''))) return [];
    // Un arma cuerpo a cuerpo llega a 5 pies, o a lo que diga el arma: eso lo mira la mesa al elegirla
    if (pies === null) pies = piesActores(e, p.id, atacanteId);
    if (d.pies && pies !== undefined && pies > d.pies) return [];
    if (d.clase === 'conjuro' ? !opcionesDe(p, h, [], ed).some((o) => !o.ritual) : !gastoDeRasgo(e, p, h)) return [];
    if (d.clase === 'rasgo' && !recetaDe(e, p, h)?.opciones?.length) return [];
    if (d.objeto) { const k = `${d.id}:${h.origen}`; if (vistas.has(k)) return []; vistas.add(k); }
    return [{ entradaId: x.id, atacanteId, clase: d.clase, id: d.id, lema: d.lema, habilidad: h, ...(d.propia ? { propia: d.propia } : {}) }];
  });
}

/** Lo último que ha pasado en el registro que ese personaje puede contestar (nada si ya no está a tiempo). */
export function contraataquesPendientes(e: Estado, personajeId: string, ahora: number): Contraataque[] {
  for (const x of e.registro ?? []) {
    if (ahora - x.fecha > VIGENCIA_CONTRAATAQUE) break;
    const l = contraataquesDe(e, personajeId, x, ahora);
    if (l.length) return l;
  }
  return [];
}

/** Con qué se puede devolver ese golpe: sus armas cuerpo a cuerpo que lleguen. El Riposte lleva su dado de superioridad en el daño. */
export function armasContra(e: Estado, p: Personaje, c: Contraataque): AtaqueArma[] {
  const pies = piesActores(e, p.id, c.atacanteId), suya = c.propia ? deIdHabilidadObjeto(c.habilidad.id)?.objetoId : undefined;
  return armasOportunidad(e, p)
    .filter((a) => !c.propia || a.objeto.id === suya)
    .map((a): AtaqueArma => (c.propia === 'ventaja' ? { ...a, modoBase: a.modoBase === 'desventaja' ? undefined : 'ventaja' } : a))
    .map((a) => (c.id === 'khrusor' ? { ...a, efectos: [...(a.efectos ?? []), CIEGA] } : a))
    .filter((a) => pies === undefined || pies <= Math.max(5, a.alcancePies?.cuerpo ?? 5))
    .map((a) => (c.id === 'riposte' ? { ...a, extras: [...a.extras, { dado: reservaSuperioridad(p)?.dado ?? '1d8', ...(a.tipo ? { tipo: a.tipo } : {}), origen: 'Riposte' }] } : a));
}

/** Lo que gasta además de la reacción: el dado de superioridad del Riposte. */
export const gastoContra = (e: Estado, p: Personaje, c: Contraataque) => {
  const g = c.clase === 'arma' ? gastoDeRasgo(e, p, c.habilidad)?.[0] : undefined;
  return g?.tipo === 'usos' ? { habilidadId: g.habilidadId, n: g.n ?? 1 } : undefined;
};
