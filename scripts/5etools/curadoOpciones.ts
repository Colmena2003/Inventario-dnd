// Lo que los datos de 5etools no dicen de las opciones de clase y la hoja sí sabe aplicar o recordar. Se suma a lo
// automático (scripts/5etools/opciones.ts). La clave es el nombre del manual; con «@2014» o «@2024», solo para esa
// edición. `parcial` dice que algo queda para la mesa. Los estilos de combate de 2024 son dotes (curadoDotes.ts).

import type { Modificador } from '../../src/domain/tipos';
import type { CuradaDote } from './dotes';

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const vent = (texto: string): Modificador => ({ objetivo: 'ventaja', texto });
const recuerda = (texto: string): CuradaDote => ({ modificadores: [nota(texto)], parcial: true });

export const OPCIONES_CURADAS: Record<string, CuradaDote> = {
  // ── Estilos de combate de 2014 ──
  Archery: { modificadores: [{ objetivo: 'ataque:dist', valor: 2 }] },
  Defense: recuerda('+1 a la CA mientras lleve armadura'),
  Dueling: recuerda('+2 al daño con un arma cuerpo a cuerpo en una mano y ninguna otra arma'),
  'Great Weapon Fighting': recuerda('Con un arma a dos manos o versátil, repite los 1 y 2 de los dados de daño'),
  Protection: recuerda('Con escudo, como reacción da desventaja a un ataque contra un aliado a 5 pies'),
  'Two-Weapon Fighting': recuerda('Suma su modificador al daño del ataque extra con dos armas'),
  'Blind Fighting': { modificadores: [{ objetivo: 'sentido:ciega', valor: 10, fijar: true }] },
  Interception: recuerda('Como reacción, reduce 1d10 + competencia el daño que recibe un aliado a 5 pies'),
  'Thrown Weapon Fighting': recuerda('+2 al daño con armas arrojadizas; saca el arma al lanzarla'),
  'Unarmed Fighting': recuerda('Golpe sin armas de 1d6 (1d8 sin armas ni escudo) + FUE; 1d4 a quien tenga agarrado al empezar su turno'),
  'Superior Technique': { usosMax: 1, recarga: 'Descanso corto', modificadores: [nota('Dado de superioridad d6; aprende una maniobra de Maestro de batalla')], parcial: true },

  // ── Invocaciones sobrenaturales ──
  "Devil's Sight": { modificadores: [{ objetivo: 'sentido:oscuridad', valor: 120, fijar: true }, nota('Ve con normalidad en la oscuridad mágica')] },
  'Eldritch Mind': { modificadores: [vent('salvaciones de CON para mantener la concentración')] },
  'Agonizing Blast': recuerda('Suma su modificador de CAR al daño del truco elegido'),
  'Repelling Blast': recuerda('Al impactar con el truco elegido, empuja al objetivo 10 pies'),
  'Eldritch Spear': recuerda('El alcance del truco elegido aumenta'),
  'Eyes of the Rune Keeper': recuerda('Lee todos los escritos'),
  'Gift of the Depths': recuerda('Respira bajo el agua y tiene velocidad de nado igual a la de caminar'),
  'Aspect of the Moon': recuerda('No necesita dormir ni puede ser dormido por magia'),
  'Thirsting Blade': recuerda('Ataca dos veces con el arma del pacto al usar la acción de Atacar'),
  'Devouring Blade': recuerda('Ataca tres veces con el arma del pacto al usar la acción de Atacar'),
  Lifedrinker: recuerda('Al impactar con el arma del pacto, daño necrótico extra'),
  'Eldritch Smite': recuerda('Al impactar con el arma del pacto, gasta un espacio de pacto para 1d8 de fuerza más por nivel y derribar'),
  'One with Shadows': recuerda('En luz tenue u oscuridad, como acción se vuelve invisible hasta moverse o actuar'),
  'Witch Sight': recuerda('Ve la forma verdadera de cambiaformas y lo transmutado o ilusorio a 30 pies'),
};
