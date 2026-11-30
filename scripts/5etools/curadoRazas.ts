// Lo que los datos de 5etools no dicen de las razas del manual y la hoja sí sabe aplicar o recordar: ventajas en
// salvaciones, PV por nivel, el arma de aliento con sus dados, usos por descanso… Se suma a lo automático
// (scripts/5etools/razas.ts). La clave es el nombre («Half-Orc@2014»); «Elf*@2014» vale para todas las de esa
// raza en esa edición. También despliega los diez colores del dracónido de 2014, que el manual da en una tabla.

import type { Modificador, TiradaHab } from '../../src/domain/tipos';
import type { Con } from './cargar';
import type { CuradaRaza } from './razas';

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const vent = (texto: string, aplicaA?: Modificador['aplicaA']): Modificador => ({ objetivo: 'ventaja', texto, ...(aplicaA ? { aplicaA } : {}) });
const dano = (formula: string, etiqueta: string): TiradaHab => ({ tipo: 'dano', formula, etiqueta });

const FEERICO = [vent('salvaciones contra quedar hechizado'), nota('La magia no puede dormirle; descansa con un trance de 4 horas')];
const ASTUCIA_2014 = vent('salvaciones de INT, SAB y CAR contra la magia');
const MEDIANO_2014 = [nota('Afortunado: repite los 1 del d20 en ataques, pruebas y salvaciones'), vent('salvaciones contra quedar asustado'), nota('Puede moverse a través del espacio de criaturas más grandes')];

/** Ascendencia de los gigantes (goliat de 2024): lo que hace cada una, con su dado si tira. */
const GIGANTES: Record<string, { texto: string; tirada?: TiradaHab }> = {
  Cloud: { texto: 'Salto de las nubes: como acción adicional, te teletransportas 30 pies' },
  Fire: { texto: 'Quemadura de fuego: al impactar, +1d10 de fuego', tirada: dano('1d10', 'fuego') },
  Frost: { texto: 'Escalofrío de escarcha: al impactar, +1d6 de frío y −10 pies de velocidad al objetivo', tirada: dano('1d6', 'frío') },
  Hill: { texto: 'Caída de colina: al impactar a una criatura Grande o menor, la derribas' },
  Stone: { texto: 'Aguante de piedra: como reacción al recibir daño, lo reduces 1d12 + CON' },
  Storm: { texto: 'Trueno de tormenta: como reacción al recibir daño de alguien a 60 pies, le haces 1d8 de trueno', tirada: dano('1d8', 'trueno') },
};

export function curadaGoliat(nombre: string): CuradaRaza | undefined {
  const g = GIGANTES[nombre.match(/\((\w+) Giant Ancestry\)/)?.[1] ?? ''];
  if (!g) return undefined;
  return {
    usosMax: 2, recarga: 'Descanso largo', parcial: true,
    ...(g.tirada ? { mecanica: 'tirada', tiradas: [g.tirada] } : {}),
    modificadores: [
      nota(`${g.texto}. Usos: tu bonificador por competencia por descanso largo`),
      nota('Forma grande (nivel 5): una vez por descanso largo, 10 minutos de tamaño Grande con ventaja en FUE y +10 pies de velocidad'),
      nota('Complexión poderosa: cuenta como una talla mayor para cargar y empujar'),
    ],
  };
}

/** Los diez colores del dracónido de 2014: tipo de daño, forma del aliento y salvación. */
const COLORES_2014: [string, string, string, string, 'des' | 'con'][] = [
  ['Black', 'acid', 'ácido', 'línea de 5 × 30 pies', 'des'], ['Blue', 'lightning', 'relámpago', 'línea de 5 × 30 pies', 'des'],
  ['Brass', 'fire', 'fuego', 'línea de 5 × 30 pies', 'des'], ['Bronze', 'lightning', 'relámpago', 'línea de 5 × 30 pies', 'des'],
  ['Copper', 'acid', 'ácido', 'línea de 5 × 30 pies', 'des'], ['Gold', 'fire', 'fuego', 'cono de 15 pies', 'des'],
  ['Green', 'poison', 'veneno', 'cono de 15 pies', 'con'], ['Red', 'fire', 'fuego', 'cono de 15 pies', 'des'],
  ['Silver', 'cold', 'frío', 'cono de 15 pies', 'con'], ['White', 'cold', 'frío', 'cono de 15 pies', 'con'],
];

const SALV: Record<string, string> = { des: 'DES', con: 'CON' };

/** El dracónido del PHB de 2014 como diez razas, una por color, para que el aliento y la resistencia vayan solos. */
export function draconidos2014(base: Con): { raza: Con; curada: CuradaRaza }[] {
  return COLORES_2014.map(([color, ingles, es, forma, car]) => ({
    raza: { ...base, name: `Dragonborn (${color})`, padre: 'Dragonborn', resist: [ingles] } as Con,
    curada: {
      usosMax: 1, recarga: 'Descanso corto', mecanica: 'tirada', tiradas: [dano('2d6', es)], parcial: true,
      modificadores: [nota(`Arma de aliento (acción): ${forma}, salvación de ${SALV[car]} con CD 8 + CON + competencia; mitad si la supera. 3d6 a nivel 6, 4d6 a 11 y 5d6 a 16`)],
    },
  }));
}

/** El aliento del dracónido de 2024, igual para todos los colores salvo el daño (ya viene en su resistencia). */
export function curadaDraconido2024(r: Con): CuradaRaza {
  const tipo = String(((r.resist as string[] | undefined) ?? [])[0] ?? '');
  const ES: Record<string, string> = { acid: 'ácido', lightning: 'relámpago', fire: 'fuego', poison: 'veneno', cold: 'frío' };
  return {
    usosMax: 2, recarga: 'Descanso largo', mecanica: 'tirada', tiradas: [dano('1d10', ES[tipo] ?? tipo)], parcial: true,
    modificadores: [
      nota('Arma de aliento (en lugar de un ataque): cono de 15 pies o línea de 30, salvación de DES con CD 8 + CON + competencia; mitad si la supera. 2d10 a nivel 5, 3d10 a 11 y 4d10 a 17. Usos: tu bonificador por competencia'),
      nota('Vuelo dracónico (nivel 5): una vez por descanso largo, alas durante 10 minutos con velocidad de vuelo igual a la de andar'),
    ],
  };
}

/** El daño de cada color de dragón (los cromáticos, metálicos y gemas de Fizban). */
const DANO_COLOR: Record<string, [string, string]> = {
  Black: ['acid', 'ácido'], Blue: ['lightning', 'relámpago'], Brass: ['fire', 'fuego'], Bronze: ['lightning', 'relámpago'], Copper: ['acid', 'ácido'],
  Gold: ['fire', 'fuego'], Green: ['poison', 'veneno'], Red: ['fire', 'fuego'], Silver: ['cold', 'frío'], White: ['cold', 'frío'],
  Amethyst: ['force', 'fuerza'], Crystal: ['radiant', 'radiante'], Emerald: ['psychic', 'psíquico'], Sapphire: ['thunder', 'trueno'], Topaz: ['necrotic', 'necrótico'],
};

/** El color de un dracónido por su nombre: «Dragonborn (Chromatic (Black))» → Black. */
const colorDe = (nombre: string) => /^Dragonborn \((?:\w+ \()?(\w+)\)+$/.exec(nombre)?.[1];

/**
 * Los dracónidos de Fizban vienen ya por color, pero 5etools les deja la resistencia «a elegir»: el color la fija.
 * Así la resistencia y el daño del aliento salen solos.
 */
export function conColorDraconido(r: Con): Con {
  const dano = DANO_COLOR[colorDe(r.name) ?? ''];
  if (!dano || !r.name.startsWith('Dragonborn (') || r.source !== 'FTD') return r;
  return { ...r, resist: [dano[0]] };
}

/**
 * Draconblood y Ravenite (Explorer's Guide to Wildemount) cambian la resistencia del dracónido por otro rasgo (Forceful
 * Presence, Vengeful Assault): su texto no da ninguna, pero al fusionar la subraza heredan la «a elegir» del padre.
 */
export function sinResistenciaHeredada(r: Con): Con {
  if (r.source !== 'EGW' || !/^Dragonborn \((Draconblood|Ravenite)\)$/.test(r.name)) return r;
  const { resist: _r, ...resto } = r;
  return resto as Con;
}

/** El aliento de los dracónidos de Fizban (cromático, metálico, gema): como el de 2024, con su rasgo de nivel 5. */
export function curadaDraconidoFtd(r: Con): CuradaRaza | undefined {
  const color = colorDe(r.name);
  const tipo = DANO_COLOR[color ?? ''];
  if (!tipo || r.source !== 'FTD') return undefined;
  const linaje = /Chromatic/.test(r.name) ? 'Chromatic' : /Metallic/.test(r.name) ? 'Metallic' : 'Gem';
  const nivel5: Record<string, string> = {
    Chromatic: `Protección cromática (nivel 5): como acción, inmunidad a ${tipo[1]} durante 1 minuto, una vez por descanso largo`,
    Metallic: 'Aliento metálico (nivel 5): un segundo aliento en cono de 15 pies (enervante o repulsor), una vez por descanso largo',
    Gem: 'Vuelo de gema (nivel 5): como acción adicional, vuelo igual a tu velocidad durante 1 minuto, una vez por descanso largo',
  };
  return {
    usosMax: 2, recarga: 'Descanso largo', mecanica: 'tirada', tiradas: [dano('1d10', tipo[1])], parcial: true,
    modificadores: [
      nota('Arma de aliento (en lugar de un ataque): cono de 15 pies o línea de 5 × 30, salvación de DES con CD 8 + CON + competencia; mitad si la supera. 2d10 a nivel 5, 3d10 a 11 y 4d10 a 17. Usos: tu bonificador por competencia'),
      nota(nivel5[linaje]),
      ...(linaje === 'Gem' ? [nota('Mente psiónica: telepatía a 30 pies')] : []),
    ],
  };
}

export const RAZAS_CURADAS: Record<string, CuradaRaza> = {
  'Dwarf*@2014': { modificadores: [vent('salvaciones contra veneno'), nota('Afinidad con la piedra: competencia doble en Historia sobre el origen de obras de piedra')], parcial: true },
  'Dwarf (Hill)@2014': { modificadores: [{ objetivo: 'pvNivel', valor: 1 }, vent('salvaciones contra veneno'), nota('Afinidad con la piedra: competencia doble en Historia sobre el origen de obras de piedra')], parcial: true },
  'Dwarf@2024': { modificadores: [{ objetivo: 'pvNivel', valor: 1 }, vent('salvaciones contra quedar envenenado'), nota('Sentido de la piedra: como acción adicional, sentido de la vibración de 60 pies durante 10 minutos (usos: tu bonificador por competencia)')], parcial: true },
  'Elf*@2014': { modificadores: FEERICO, parcial: true },
  'Elf*@2024': { modificadores: [...FEERICO, nota('Competencia en Perspicacia, Percepción o Supervivencia, a elegir')], parcial: true },
  'Gnome*@2014': { modificadores: [ASTUCIA_2014], parcial: true },
  'Gnome*@2024': { modificadores: [vent('salvaciones de INT, SAB y CAR', ['salv:int', 'salv:sab', 'salv:car'])], parcial: true },
  'Halfling*@2014': { modificadores: MEDIANO_2014, parcial: true },
  'Halfling@2024': { modificadores: [...MEDIANO_2014, nota('Sigilo natural: puede esconderse tras una criatura al menos una talla mayor')], parcial: true },
  'Half-Orc@2014': { usosMax: 1, recarga: 'Descanso largo', modificadores: [nota('Aguante incansable: a 0 PV, se queda con 1 en su lugar (una vez por descanso largo)'), nota('Ataques salvajes: en un crítico cuerpo a cuerpo, un dado de arma más')], parcial: true },
  'Orc@2024': {
    usosMax: 1, recarga: 'Descanso largo', parcial: true,
    modificadores: [nota('Aguante incansable: a 0 PV, se queda con 1 en su lugar (una vez por descanso largo)'), nota('Arranque de adrenalina: Correr como acción adicional y PV temporales iguales a su competencia (usos: su bonificador por competencia por descanso corto)')],
  },
  'Half-Elf@2014': { modificadores: [vent('salvaciones contra quedar hechizado'), nota('La magia no puede dormirle')], parcial: true },
  // La dote del humano y los conjuros de raza (tiefling, aasimar…) van estructurados: el creador los pide y los pone en la ficha
  'Human@2024': { modificadores: [nota('Ingenioso: gana Inspiración heroica al terminar un descanso largo')], parcial: true },
  'Aasimar@2024': {
    usosMax: 1, recarga: 'Descanso largo', mecanica: 'tirada', tiradas: [{ tipo: 'curacion', formula: '2d4' }], parcial: true,
    modificadores: [
      nota('Manos sanadoras (acción mágica): cura tantos d4 como su bonificador por competencia, una vez por descanso largo'),
      nota('Revelación celestial (nivel 3): como acción adicional, 1 minuto de alas, aura de luz o mirada aterradora, con daño extra igual a su competencia'),
    ],
  },

  // Minotauro (Monstruos del Multiverso): los cuernos ya salen solos como ataque desarmado (desarmado.ts, por la raza)
  'Minotaur@2014': { modificadores: [nota('Cuernos: golpe sin armas de 1d6 + FUE perforante'), nota('Embestida: tras Correr 20 pies o más, ataque con los cuernos como acción adicional'), nota('Cuernos martilleantes: tras impactar cuerpo a cuerpo al Atacar, acción adicional para empujar 10 pies (salvación de FUE, CD 8 + competencia + FUE)'), vent('pruebas de Supervivencia para orientarse o rastrear'), nota('Siempre sabe dónde está el norte')], parcial: true },
};

/** La ficha curada de una raza: la suya, o la de su raza para esa edición. */
export function curadaRaza(nombre: string, padre: string | undefined, edicion: string): CuradaRaza | undefined {
  return RAZAS_CURADAS[`${nombre}@${edicion}`] ?? RAZAS_CURADAS[nombre] ?? (padre ? RAZAS_CURADAS[`${padre}*@${edicion}`] : undefined)
    ?? RAZAS_CURADAS[`${nombre.replace(/\s*\(.*$/, '')}*@${edicion}`] ?? curadaGoliat(nombre);
}
