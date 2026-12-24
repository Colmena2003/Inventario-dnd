// [5.5e] Las invocaciones del brujo que se aplican a un truco suyo: Agonizing Blast, Eldritch Spear y Repelling Blast de
// 2024 («Choose one of your known Warlock cantrips that…»). El truco queda en `opcionElegida`, que es lo que miran sus
// mecánicas (mecanicasRasgo.ts), y se pueden coger otra vez con otro truco. En 2014 son siempre de Eldritch Blast.

import type { EntradaConjuro, EntradaDote, EntradaOpcion } from './compendio';
import { claveDe } from './cambiosNivel';
import type { Catalogo, DecisionesNivel } from './progresion';
import type { HabilidadPj, Personaje } from './tipos';

const tira = (x: EntradaConjuro, tipo: 'ataque' | 'dano') => !!x.tiradas?.some((t) => t.tipo === tipo);

const REGLAS: Record<string, { vale: (x: EntradaConjuro) => boolean; pide: string }> = {
  'opcion:agonizing-blast-2024': { vale: (x) => tira(x, 'dano'), pide: 'Pide un truco de brujo que haga daño' },
  'opcion:eldritch-spear-2024': {
    vale: (x) => tira(x, 'dano') && x.alcancePies?.tipo === 'distancia' && (x.alcancePies.pies ?? 0) >= 10,
    pide: 'Pide un truco de brujo que haga daño a 10 pies o más',
  },
  'opcion:repelling-blast-2024': { vale: (x) => tira(x, 'dano') && tira(x, 'ataque'), pide: 'Pide un truco de brujo que haga daño con una tirada de ataque' },
};

/** Lo que cuenta como truco de brujo: los de su lista que no vienen de otro sitio, los del patrón y los de Pact of the Tome («function as Warlock spells»). */
const deBrujo = (h: HabilidadPj, x: EntradaConjuro) => (h.origen ? /^(subclase:warlock|opcion:pact-of-the-tome)/.test(h.origen) : x.clases.includes('Brujo'));

/** Los trucos a los que se puede aplicar ahora, por su nombre: los que sabe y los que aprende en este nivel, sin los que ya la llevan. */
export function trucosDeInvocacion(cat: Pick<Catalogo, 'conjuros'>, o: { id: string; nombre: string }, p?: Personaje, d?: DecisionesNivel): string[] {
  const regla = REGLAS[o.id];
  if (!regla) return [];
  const cambios = Object.values(d?.cambios ?? {}), fuera = new Set(cambios.filter((c) => c.opcion || c.conjuro).map((c) => c.fuera));
  const quedan = (p?.habilidades ?? []).filter((h) => !fuera.has(claveDe(h)));
  const ya = new Set(quedan.filter((h) => h.compendioId === o.id).map((h) => h.opcionElegida ?? 'Eldritch Blast'));
  const nuevos = new Set([...(d?.conjuros ?? []), ...cambios.map((c) => c.conjuro)]);
  return cat.conjuros.filter((x) => x.conjuro.nivel === 0 && regla.vale(x) && !ya.has(x.nombre)
    && ((nuevos.has(x.id) && x.clases.includes('Brujo')) || quedan.some((h) => (h.compendioId === x.id || h.nombre === x.nombre) && deBrujo(h, x)))).map((x) => x.nombre);
}

/** Por qué no se puede coger: no sabe un truco que valga, o ya la lleva en todos. */
export function sinTruco(cat: Pick<Catalogo, 'conjuros'>, o: { id: string; nombre: string }, p?: Personaje, d?: DecisionesNivel): string | undefined {
  if (!REGLAS[o.id] || trucosDeInvocacion(cat, o, p, d).length) return undefined;
  return p?.habilidades?.some((h) => h.compendioId === o.id) ? 'Ya la llevan todos los trucos que valen' : REGLAS[o.id].pide;
}

/** La ficha de la opción con el truco por elegir. Un nivel de antes de que se eligiera, que no lo lleva, se rehace como estaba. */
export function conTruco<X extends EntradaDote | EntradaOpcion>(cat: Pick<Catalogo, 'conjuros'>, x: X, p?: Personaje, d?: DecisionesNivel, elegido?: string): X {
  if (!REGLAS[x.id] || (d?.deAntes && !elegido)) return x;
  const opciones = trucosDeInvocacion(cat, x, p, d);
  if (d?.deAntes && elegido && !opciones.includes(elegido)) opciones.push(elegido);
  return { ...x, eligeOpcion: { titulo: 'El truco al que se aplica', opciones } };
}

/** Si lo que pide esa opción es un truco: sus botones llevan el icono del conjuro. */
export const eligeTruco = (id: string) => id in REGLAS;
