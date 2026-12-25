// Los estilos de combate que la hoja aplica sola, como en BG3 (antes eran una nota que había que recordar):
//  · Defensa: +1 a la CA con armadura puesta.
//  · Duelo: +2 al daño con un arma cuerpo a cuerpo en una mano y ninguna otra arma (el escudo vale). Con un arma
//    versátil y la otra mano libre conviene más a una mano (1d8 + 2 > 1d10), así que la hoja la usa así.
//  · Combate con dos armas: la mano secundaria suma el modificador al daño.
//  · Armas arrojadizas: +2 al daño al lanzar un arma arrojadiza.
//  · Armas a dos manos (Great Weapon Fighting): con un arma cuerpo a cuerpo a dos manos (o versátil a dos manos), los
//    1 y 2 de los dados de daño se repiten una vez en 2014 y cuentan como 3 en 2024 (`ajusteDados`).
// En 2014 son opciones de clase (opcion:dueling) y en 2024 dotes (dote:dueling-2024), con el mismo nombre y el mismo
// efecto en estos cuatro. Se reconocen por el compendio o por el nombre (también en castellano), así valen para los
// personajes ya hechos. Tiro con arco ya iba como modificador. Puro.

import type { Personaje } from './tipos';
import { norm } from './texto';

export type EstiloCombate = 'defensa' | 'duelo' | 'dosArmas' | 'arrojadizas' | 'granArma';

const ESTILOS: { id: EstiloCombate; compendio: RegExp; nombre: RegExp }[] = [
  { id: 'defensa', compendio: /^(opcion:defense|dote:defense-2024)$/, nombre: /^(defense|defensa)$/ },
  { id: 'duelo', compendio: /^(opcion:dueling|dote:dueling-2024)$/, nombre: /^(dueling|duelo|combate con un arma)$/ },
  { id: 'dosArmas', compendio: /^(opcion:two-weapon-fighting|dote:two-weapon-fighting-2024)$/, nombre: /^(two-weapon fighting|combate con dos armas|lucha con dos armas)$/ },
  { id: 'granArma', compendio: /^(opcion:great-weapon-fighting|dote:great-weapon-fighting-2024)$/, nombre: /^(great weapon fighting|combate con armas a dos manos|combate con armas grandes|lucha con armas a dos manos)$/ },
  { id: 'arrojadizas', compendio: /^(opcion:thrown-weapon-fighting-tce|dote:thrown-weapon-fighting-2024)$/, nombre: /^(thrown weapon fighting|combate con armas arrojadizas|lucha con armas arrojadizas)$/ },
];

/** Los estilos de combate que tiene el personaje. */
export function estilosDe(p: Pick<Personaje, 'habilidades'>): Set<EstiloCombate> {
  const r = new Set<EstiloCombate>();
  for (const h of p.habilidades ?? []) {
    // «Estilo de combate: Duelo» o solo «Duelo»
    const nombre = norm(h.nombre).replace(/^(fighting style|estilo de combate)\s*:\s*/, '');
    for (const e of ESTILOS) if ((h.compendioId && e.compendio.test(h.compendioId)) || e.nombre.test(nombre)) r.add(e.id);
  }
  return r;
}

/**
 * Los rasgos de Tiro con arco (Archery: «+2 bonus to attack rolls you make with ranged weapons»), como `habilidad:<id>`: su +2
 * va como modificador de ataque a distancia, pero una jabalina o un hacha lanzadas siguen siendo armas cuerpo a cuerpo.
 */
export function rasgosTiroConArco(p: Pick<Personaje, 'habilidades'>): Set<string> {
  const r = new Set<string>();
  for (const h of p.habilidades ?? []) {
    const nombre = norm(h.nombre).replace(/^(fighting style|estilo de combate)\s*:\s*/, '');
    if ((h.compendioId && /^(opcion:archery|dote:archery-2024)$/.test(h.compendioId)) || /^(archery|tiro con arco|arqueria)$/.test(nombre)) r.add(`habilidad:${h.id}`);
  }
  return r;
}

export const NOMBRE_ESTILO: Record<EstiloCombate, string> = {
  defensa: 'Estilo de combate: Defensa', duelo: 'Estilo de combate: Duelo', dosArmas: 'Estilo de combate: Dos armas', arrojadizas: 'Estilo de combate: Arrojadizas', granArma: 'Estilo de combate: Armas a dos manos',
};
