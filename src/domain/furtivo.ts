// Ataque furtivo como en BG3: cuando un golpe con un arma sutil o a distancia impacta y se cumple su condición, la
// tarjeta del ataque ofrece «Daño + Ataque furtivo» (sigue siendo decisión de quien juega: una vez por turno).
// La condición [5e, igual en 2014 y 2024]: tirar con ventaja, o sin desventaja y con otro aliado a 5 pies del objetivo
// que no esté incapacitado. El aliado se mira en el mapa: otro personaje, o una criatura suya, con su ficha junto a la del
// objetivo. El espadachín (Rakish Audacity) y el inquisitivo (Insightful Fighting) tienen además su propia manera.
// Puro.

import { actorDe, motivoActorNoPuedeActuar } from './actor';
import { extrasCondicionales } from './ataques';
import { condicionDe } from './condiciones';
import type { Modo } from './dados';
import { PERSPICAZ } from './efectosSueltos';
import { fichasDe } from './fichas';
import type { ExtraGolpe } from './golpesDeRasgo';
import { idObjetoDeAtaque, type AtaqueArma } from './hoja';
import { conMarcas } from './marcas';
import { deLaParty } from './movimiento';
import { CONDICION_ASTUTO, CONDICION_COLOSOS, CONDICION_FURTIVO, enPie, piesEntre } from './pasivasClase';
import { CONDICION_CARGA } from './pasivasObjeto';
import { ESTE_TURNO, marcaUsado } from './piezasRasgo';
import { norm } from './texto';
import type { Estado, PlantillaEfecto } from './tipos';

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
  /** De los del mismo grupo solo se suma uno (el tipo de daño que se elige). */
  grupo?: string;
}

const claveUso = (x: ExtraGolpe) => marcaUsado(x.grupo ?? x.origen, x.grupo ?? x.origen);
/** De los que solo se suman una vez por turno (los de «a cada criatura», no: dependen de a quién se dé). */
const unaPorTurno = (x: ExtraGolpe) => !!x.porTurno || /una vez por turno(?! a cada)/.test(x.condicion ?? '');
const enSuTurno = /(?:en|de) tu (?:primer )?turno/;

/** ¿Se cumple lo que pide ese daño, con lo que la app sabe? Sin objetivo o sin combate, decide quien juega. */
function seCumple(e: Estado, x: ExtraGolpe, atacanteId: string | undefined, objetivoId: string | undefined): boolean {
  const o = objetivoId ? actorDe(e, objetivoId) : undefined, c = e.encuentro?.activo ? e.encuentro : undefined;
  if (o && (x.condicion === CONDICION_COLOSOS || x.si === 'herido') && o.pvActual >= o.pvMax) return false;
  if (o && x.si === 'asustado' && !o.condiciones.some((y) => condicionDe(y) === 'asustado')) return false;
  if (o && x.si === 'perspicaz' && !o.efectos.some((y) => y.nombre === PERSPICAZ && y.lanzadorId === atacanteId)) return false;
  if (x.si?.endsWith('primera-ronda') && c?.ronda !== 1) return false;
  if (!c || !atacanteId || !c.orden.some((y) => y.id === atacanteId)) return true;
  if (enSuTurno.test(x.condicion ?? '') && c.turno !== atacanteId) return false;
  return !(unaPorTurno(x) && e.personajes.find((p) => p.id === atacanteId)?.efectos?.some((ef) => ef.nombre === claveUso(x)));
}

/** La marca que deja en combate sumar esos daños de una vez por turno, para no volver a ofrecerlos en este. */
export function marcasDeExtras(e: Estado, atacanteId: string, a: AtaqueArma, sumados: readonly number[]): PlantillaEfecto[] {
  if (!e.encuentro?.activo || !e.encuentro.orden.some((y) => y.id === atacanteId)) return [];
  const van = extrasCondicionales(a).filter((x, i) => sumados.includes(i) && unaPorTurno(x));
  return [...new Set(van.map(claveUso))].map((nombre) => ({ nombre, modificadores: [], duracion: ESTE_TURNO }));
}

/** Marca o quita uno de los que se ofrecen; al marcarlo, se van los demás de su grupo. */
export function alternarExtra(marcados: readonly number[], ofrecidos: readonly ExtraOfrecido[], i: number): number[] {
  if (marcados.includes(i)) return marcados.filter((x) => x !== i);
  const grupo = ofrecidos.find((x) => x.i === i)?.grupo;
  return [...marcados.filter((x) => !grupo || ofrecidos.find((y) => y.i === x)?.grupo !== grupo), i];
}

/** Los daños condicionales que se ofrecen al dar un golpe con esa arma. El Ataque furtivo, solo si se cumple. */
export function extrasOfrecidos(e: Estado, arma: AtaqueArma, golpe: { atacanteId?: string; objetivoId?: string; modo?: Modo }): ExtraOfrecido[] {
  // Con las marcas que ha puesto al objetivo (Favored Foe, Slayer's Prey), que van detrás de los suyos
  const a = conMarcas(e, golpe.atacanteId, arma, golpe.objetivoId);
  // Los que se pagan con cargas del arma, tantos como le queden
  let cargas = e.objetos.find((o) => o.id === idObjetoDeAtaque(a.objeto.id))?.cargas ?? 0;
  return extrasCondicionales(a).flatMap((x, i): ExtraOfrecido[] => {
    if (x.condicion === CONDICION_CARGA && cargas-- <= 0) return [];
    if (!seCumple(e, x, golpe.atacanteId, golpe.objetivoId)) return [];
    const furtivo = x.condicion === CONDICION_FURTIVO, porque = furtivo || x.condicion === CONDICION_ASTUTO ? motivoFurtivo(e, golpe.atacanteId, golpe.objetivoId, golpe.modo) : x.condicion;
    return porque ? [{ i, texto: `${x.dado}${x.tipo ? ` ${x.tipo.toLowerCase()}` : ''}`, origen: x.origen, cuando: porque, ...(x.grupo ? { grupo: x.grupo } : {}), ...(furtivo ? { furtivo } : {}) }] : [];
  });
}
