// Ataque furtivo como en BG3: cuando un golpe con un arma sutil o a distancia impacta y se cumple su condición, la
// tarjeta del ataque ofrece «Daño + Ataque furtivo» (sigue siendo decisión de quien juega: una vez por turno).
// La condición [5e, igual en 2014 y 2024]: tirar con ventaja, o sin desventaja y con otro aliado a 5 pies del objetivo
// que no esté incapacitado. El aliado se mira en el mapa (otro personaje con su ficha junto a la del objetivo).
// Puro.

import { actorDe } from './actor';
import { extrasCondicionales } from './ataques';
import type { Modo } from './dados';
import { fichasDe } from './fichas';
import type { AtaqueArma } from './hoja';
import { CONDICION_COLOSOS, CONDICION_FURTIVO, enPie, piesEntre } from './pasivasClase';
import { CONDICION_CARGA } from './pasivasObjeto';
import type { Estado } from './tipos';

/** Por qué vale el Ataque furtivo en ese golpe («con ventaja», «Rapunzel junto al objetivo»), o null si no vale. */
export function motivoFurtivo(e: Estado, atacanteId: string | undefined, objetivoId: string | undefined, modo: Modo | undefined): string | null {
  if (modo === 'ventaja') return 'con ventaja';
  if (modo === 'desventaja' || !objetivoId) return null;
  const todas = fichasDe(e);
  for (const fo of todas.filter((f) => f.actorId === objetivoId)) {
    for (const q of e.personajes) {
      if (q.id === atacanteId || !enPie(e, q)) continue;
      const junto = todas.some((f) => f.actorId === q.id && f.escenaId === fo.escenaId && piesEntre(e, f, fo) <= 5);
      if (junto) return `${q.nombre.split(' ')[0]} junto al objetivo`;
    }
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
