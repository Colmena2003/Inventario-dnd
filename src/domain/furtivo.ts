// Ataque furtivo como en BG3: cuando un golpe con un arma sutil o a distancia impacta y se cumple su condición, la
// tarjeta del ataque ofrece «Daño + Ataque furtivo» (sigue siendo decisión de quien juega: una vez por turno).
// La condición [5e, igual en 2014 y 2024]: tirar con ventaja, o sin desventaja y con otro aliado a 5 pies del objetivo
// que no esté incapacitado. El aliado se mira en el mapa: otro personaje, o una criatura suya, con su ficha junto a la del
// objetivo. El espadachín (Rakish Audacity) y el inquisitivo (Insightful Fighting) tienen además su propia manera.
// Puro.

import { actorDe, motivoActorNoPuedeActuar } from './actor';
import { extrasCondicionales } from './ataques';
import type { Modo } from './dados';
import { PERSPICAZ } from './efectosSueltos';
import { fichasDe } from './fichas';
import type { AtaqueArma } from './hoja';
import { deLaParty } from './movimiento';
import { CONDICION_COLOSOS, CONDICION_FURTIVO, enPie, piesEntre } from './pasivasClase';
import { CONDICION_CARGA } from './pasivasObjeto';
import { norm } from './texto';
import type { Estado } from './tipos';

/** ¿Es del bando de los jugadores y puede pelear? Los personajes y lo que han traído (un compañero, una invocación). */
function amenaza(e: Estado, id: string): boolean {
  const p = e.personajes.find((x) => x.id === id);
  if (p) return enPie(e, p);
  const a = deLaParty(e, id) ? actorDe(e, id) : undefined;
  return !!a && !a.caido && !motivoActorNoPuedeActuar(e, id);
}

/** Por qué vale el Ataque furtivo en ese golpe («con ventaja», «Rapunzel junto al objetivo»), o null si no vale. */
export function motivoFurtivo(e: Estado, atacanteId: string | undefined, objetivoId: string | undefined, modo: Modo | undefined): string | null {
  if (modo === 'ventaja') return 'con ventaja';
  if (modo === 'desventaja' || !objetivoId) return null;
  // [XGE] Insightful Fighting: «you can use your Sneak Attack against that target even if you don't have advantage»
  if (atacanteId && actorDe(e, objetivoId)?.efectos.some((x) => x.nombre === PERSPICAZ && x.lanzadorId === atacanteId)) return 'le has leído los movimientos';
  const yo = e.personajes.find((x) => x.id === atacanteId);
  const audaz = yo?.habilidades?.some((h) => !h.conjuro && /^(?:rakish audacity|audacia (?:temeraria|granuja))$/.test(norm(h.nombre)));
  const todas = fichasDe(e);
  for (const fo of todas.filter((f) => f.actorId === objetivoId)) {
    const cerca = todas.filter((f) => f.escenaId === fo.escenaId && f.actorId !== objetivoId);
    for (const f of cerca) {
      if (f.actorId === atacanteId || piesEntre(e, f, fo) > 5 || !amenaza(e, f.actorId)) continue;
      return `${actorDe(e, f.actorId)!.nombre.split(' ')[0]} junto al objetivo`;
    }
    // [XGE] Rakish Audacity: «if you are within 5 feet of it, no other creatures are within 5 feet of you»
    const mia = audaz && cerca.find((f) => f.actorId === atacanteId);
    if (mia && piesEntre(e, mia, fo) <= 5 && !cerca.some((f) => f.id !== mia.id && !actorDe(e, f.actorId)?.caido && piesEntre(e, mia, f) <= 5)) return 'a solas con el objetivo';
  }
  return null;
}

/** Un daño que solo se suma si quien juega dice que toca («una vez por turno», «contra no muertos»). */
export interface ExtraOfrecido {
  /** Su puesto en `extrasCondicionales`, que es lo que pide `tiradaDano`. */
  i: number;
  /** «1d6 radiante» */
  texto: string;
  origen: string;
  /** Cuándo vale: su condición o, en el Ataque furtivo, por qué se cumple. */
  cuando: string;
  furtivo?: true;
}

/** Los daños condicionales que se ofrecen al dar un golpe con esa arma. El Ataque furtivo, solo si se cumple. */
export function extrasOfrecidos(e: Estado, a: AtaqueArma, golpe: { atacanteId?: string; objetivoId?: string; modo?: Modo }): ExtraOfrecido[] {
  // Los que se pagan con cargas del arma, tantos como le queden
  let cargas = e.objetos.find((o) => o.id === a.objeto.id)?.cargas ?? 0;
  return extrasCondicionales(a).flatMap((x, i): ExtraOfrecido[] => {
    if (x.condicion === CONDICION_CARGA && cargas-- <= 0) return [];
    if (x.condicion === CONDICION_COLOSOS && golpe.objetivoId) { const o = actorDe(e, golpe.objetivoId); if (o && o.pvActual >= o.pvMax) return []; }
    const furtivo = x.condicion === CONDICION_FURTIVO, porque = furtivo ? motivoFurtivo(e, golpe.atacanteId, golpe.objetivoId, golpe.modo) : x.condicion;
    return porque ? [{ i, texto: `${x.dado}${x.tipo ? ` ${x.tipo.toLowerCase()}` : ''}`, origen: x.origen, cuando: porque, ...(furtivo ? { furtivo } : {}) }] : [];
  });
}
