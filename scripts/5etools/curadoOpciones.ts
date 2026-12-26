// Lo que los datos de 5etools no dicen de las opciones de clase y la hoja sí sabe aplicar o recordar. Se suma a lo
// automático (scripts/5etools/opciones.ts). La clave es el nombre del manual; con «@2014» o «@2024», solo para esa
// edición. `parcial` dice que algo queda para la mesa. Los estilos de combate de 2024 son dotes (curadoDotes.ts).

import type { Modificador } from '../../src/domain/tipos';
import type { CuradaDote } from './dotes';
import { UNA_MANIOBRA } from './maniobras';
import { EXPLOSION_AGONIZANTE, EXPLOSION_REPULSIVA, EXPLOSION_REPULSIVA_2024, GARRA_HADAR, LANZA_LETARGO } from '../../src/domain/mecanicasRasgo';

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const vent = (texto: string): Modificador => ({ objetivo: 'ventaja', texto });
const recuerda = (texto: string): CuradaDote => ({ modificadores: [nota(texto)], parcial: true });
/** Lo que la hoja ya aplica sola (estilosCombate.ts): la nota solo lo explica. */
const solo = (texto: string): CuradaDote => ({ modificadores: [nota(`${texto} (la hoja lo suma sola)`)] });
const ventEn = (texto: string, aplicaA: Modificador['aplicaA']): Modificador => ({ objetivo: 'ventaja', texto, aplicaA });
/** Una runa del Caballero rúnico: su pasiva y una invocación por descanso corto o largo (TCE). */
const runa = (pasiva: Modificador[], invocar: string): CuradaDote => ({ usosMax: 1, recarga: 'Descanso corto', modificadores: [...pasiva, nota(`Al invocarla: ${invocar}`)], parcial: true });
/** Una infusión del artífice: se aplica al objeto que infunde, no a él. */
const infusion = (texto: string): CuradaDote => recuerda(`En el objeto infundido (ponlo en el editor del objeto): ${texto}`);

export const OPCIONES_CURADAS: Record<string, CuradaDote> = {
  // ── Estilos de combate de 2014 ──
  Archery: { modificadores: [{ objetivo: 'ataque:dist', valor: 2 }] },
  Defense: solo('+1 a la CA mientras lleve armadura'),
  Dueling: solo('+2 al daño con un arma cuerpo a cuerpo en una mano y ninguna otra arma'),
  'Great Weapon Fighting': solo('Con un arma a dos manos o versátil, repite los 1 y 2 de los dados de daño'),
  Protection: recuerda('Con escudo, como reacción da desventaja a un ataque contra un aliado a 5 pies'),
  'Two-Weapon Fighting': solo('Suma su modificador al daño del ataque extra con dos armas'),
  'Blind Fighting': { modificadores: [{ objetivo: 'sentido:ciega', valor: 10, fijar: true }] },
  Interception: recuerda('Como reacción, reduce 1d10 + competencia el daño que recibe un aliado a 5 pies'),
  'Thrown Weapon Fighting': solo('+2 al daño con armas arrojadizas; saca el arma al lanzarla'),
  'Unarmed Fighting': recuerda('Golpe sin armas de 1d6 (1d8 sin armas ni escudo) + FUE; 1d4 a quien tenga agarrado al empezar su turno'),
  'Superior Technique': { eligeOpcion: UNA_MANIOBRA, usosMax: 1, recarga: 'Descanso corto', modificadores: [nota('Dado de superioridad d6; aprende una maniobra de Maestro de batalla')], parcial: true },

  // ── Invocaciones sobrenaturales ──
  "Devil's Sight": { modificadores: [{ objetivo: 'sentido:oscuridad', valor: 120, fijar: true }, nota('Ve con normalidad en la oscuridad mágica')] },
  'Eldritch Mind': { modificadores: [ventEn('salvaciones de CON para mantener la concentración', ['salv:concentracion'])] },
  'Agonizing Blast@2014': { modificadores: [nota('Suma su CAR al daño de cada rayo de Eldritch Blast (automático al lanzarlo)')], mecanicas: [EXPLOSION_AGONIZANTE] },
  'Agonizing Blast@2024': { modificadores: [nota('Suma su CAR al daño del truco elegido (automático con Eldritch Blast)')], mecanicas: [EXPLOSION_AGONIZANTE], parcial: true },
  'Repelling Blast@2014': { modificadores: [nota('Al impactar con Eldritch Blast, la tarjeta del ataque enseña adónde lo empujaría (10 pies) y el Máster lo aplica')], mecanicas: [EXPLOSION_REPULSIVA] },
  'Repelling Blast@2024': { modificadores: [nota('Al impactar con el truco elegido (Eldritch Blast si no eliges otro), la tarjeta enseña adónde lo empujaría (10 pies)')], mecanicas: [EXPLOSION_REPULSIVA_2024], parcial: true },
  'Grasp of Hadar': { modificadores: [nota('Una vez por turno, al impactar con Eldritch Blast, la tarjeta enseña adónde lo acercaría (10 pies)')], mecanicas: [GARRA_HADAR] },
  'Lance of Lethargy': { modificadores: [nota('Una vez por turno, al impactar con Eldritch Blast: −10 pies de velocidad hasta el final de tu siguiente turno')], mecanicas: [LANZA_LETARGO], parcial: true },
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
  // ── Huecos de combate (A2.12, 2026-11-30) ──
  // Runas del Caballero rúnico (2014): la pasiva va en la hoja; la invocación, una vez por descanso corto o largo
  'Cloud Rune': runa([ventEn('pruebas de Juego de manos y Engaño', ['hab:juegoDeManos', 'hab:engano'])], 'reacción cuando impactan a ti o a alguien a 30 pies: el ataque pasa a otra criatura a 30 pies, con la misma tirada'),
  'Fire Rune': runa([nota('Duplica su competencia en las pruebas con herramientas')], 'al impactar con un arma, 2d6 de fuego extra y salvación de FUE o queda apresado 1 minuto'),
  'Frost Rune': runa([ventEn('pruebas de Trato con animales e Intimidación', ['hab:tratoConAnimales', 'hab:intimidacion'])], 'acción adicional: +2 a las pruebas y salvaciones de FUE y CON durante 10 minutos'),
  'Hill Rune': runa([{ objetivo: 'ventaja', texto: 'salvaciones contra quedar envenenado' }, { objetivo: 'resistencia', texto: 'veneno' }], 'acción adicional: resistencia a contundente, perforante y cortante durante 1 minuto'),
  'Storm Rune': runa([ventEn('pruebas de Arcanos', ['hab:arcanos']), nota('No puede ser sorprendido mientras no esté incapacitado')], 'acción adicional, 1 minuto: como reacción da ventaja o desventaja a un ataque, una salvación o una prueba a 60 pies'),
  // Invocaciones
  'Cloak of Flies': { usosMax: 1, recarga: 'Descanso corto', modificadores: [nota('Aura de 5 pies (acción adicional): ventaja en Intimidación y desventaja en otras pruebas de CAR; quien empiece su turno en ella recibe su CAR de daño de veneno')], parcial: true },
  'Tomb of Levistus': { usosMax: 1, recarga: 'Descanso corto', modificadores: [nota('Reacción al recibir daño: 10 PV temporales por nivel de brujo; después, vulnerable al fuego, velocidad 0 e incapacitado hasta el final de su siguiente turno')], parcial: true },
  'Gift of the Protectors@2024': { usosMax: 1, recarga: 'Descanso largo', modificadores: [nota('Quien escriba su nombre en el libro y caiga a 0 PV sin morir se queda a 1 PV (una vez para todos)')], parcial: true },
  'Gift of the Protectors@2014': { usosMax: 1, recarga: 'Descanso largo', modificadores: [nota('Quien escriba su nombre en el libro y caiga a 0 PV sin morir se queda a 1 PV (una vez para todos)')], parcial: true },
  'Investment of the Chain Master@2014': recuerda('Su familiar: vuela o nada 40 pies, ataca con su acción adicional, sus ataques cuentan como mágicos, usa su CD y, como reacción, le da resistencia a un daño'),
  'Pact of the Blade@2014': recuerda('Acción: crea su arma del pacto cuerpo a cuerpo, con competencia; cuenta como mágica contra resistencias'),
  'Gift of the Ever-Living Ones': recuerda('Con su familiar a 100 pies, los dados de curación que recibe dan el máximo'),
  'Improved Pact Weapon': recuerda('Su arma del pacto: +1 al ataque y al daño (si no es mágica con bonificador), sirve de canalizador y puede ser un arco o una ballesta'),
  'Investment of the Chain Master@2024': recuerda('Su familiar: vuela o nada 40 pies, ataca con su acción adicional, hace daño necrótico o radiante y usa su CD'),
  'Maddening Hex': recuerda('Acción adicional: su CAR de daño psíquico (mín. 1) al objetivo maldito y a quien elija a 5 pies de él'),
  // Una dote de origen de 2024, con lo que pida ella (doteDeOpcion); repetible con otra dote
  'Lessons of the First Ones@2024': {
    eligeOpcion: {
      titulo: 'Tu dote de origen', deDote: true,
      opciones: [
        'Alert', 'Crafter', 'Healer', 'Lucky', 'Magic Initiate', 'Musician', 'Savage Attacker', 'Skilled', 'Tavern Brawler', 'Tough',
        'Arcane Artist', 'Arcane Eloquence', 'Arcane Infiltrator', 'Arcane Omens', 'Arcane Overload', 'Arcane Safeguard', 'Arcane Undertaker',
        'Child of the Sun', 'Cult of the Dragon Initiate', 'Emerald Enclave Fledgling', 'Familiar Friend', 'Harper Agent', "Lords' Alliance Agent",
        'Portal Jumper', 'Purple Dragon Rook', 'Shadowmoor Hexer', 'Sharp Eye', 'Spellfire Spark', 'Survivor', 'Tireless Reveler',
        'Transmuted Anatomy', 'Tyro of the Gauntlet', 'Vampire Hunter', "Vampire's Plaything", 'Zhentarim Ruffian',
      ],
    },
    modificadores: [],
  },
  'Relentless Hex': recuerda('Acción adicional: se teletransporta 30 pies a un espacio a 5 pies del objetivo que tenga maldito (Hex, Hexblade\'s Curse, Sign of Ill Omen) y pueda ver'),
  'Gaze of Two Minds@2014': recuerda('Acción: toca a un humanoide voluntario y percibe con sus sentidos hasta el final de su siguiente turno (mantenerlo cuesta su acción); mientras, está cegado y ensordecido para lo suyo'),
  'Gaze of Two Minds@2024': recuerda('Acción adicional: toca a una criatura voluntaria y percibe con sus sentidos hasta el final de su siguiente turno (mantenerlo cuesta su acción adicional); a 60 pies, lanza conjuros desde su espacio'),
  'Voice of the Chain Master@2014': recuerda('Habla por telepatía con su familiar, percibe con sus sentidos en el mismo plano y puede hablar con su voz a través de él'),
  'Pact of the Blade@2024': recuerda('Acción adicional: invoca su arma del pacto; tiene competencia con ella y usa CAR para atacar y dañar'),
  // Usos por competencia (los cuenta la ficha sola: usosRaza.ts, usosPorCompetenciaDe)
  'Pact of the Talisman@2014': recuerda('Quien lleva su talismán suma 1d4 a una prueba de característica fallida; los usos son los del talismán'),
  'Bond of the Talisman@2014': recuerda('Con su acción, se teletransporta junto a quien lleve su talismán (o al revés); los usos se comparten'),
  'Ghostly Gaze@2014': { usosMax: 1, recarga: 'Descanso corto', modificadores: [nota('Con su acción y concentración (1 minuto): ve a través de objetos sólidos a 30 pies y tiene visión en la oscuridad en ese alcance')], parcial: true },
  'Protection of the Talisman': recuerda('Quien lleva su talismán suma 1d4 a una salvación fallida; tantas veces como su competencia por descanso largo'),
  'Rebuke of the Talisman': recuerda('Reacción cuando impactan a quien lleva su talismán (a 30 pies): su competencia de daño psíquico al atacante, que se aleja 10 pies'),
  // Disciplinas elementales del monje de los Cuatro Elementos (2014)
  'Fangs of the Fire Snake': recuerda('1 ki al Atacar: alcance +10 pies y golpes sin armas de fuego; 1 ki más al impactar: +1d10 de fuego'),
  'Unbroken Air': recuerda('2 ki (acción): salvación de FUE a 30 pies; 3d10 contundente +1d10 por ki extra, lo empuja 20 pies y lo derriba; mitad si salva'),
  'Water Whip': recuerda('2 ki (acción): salvación de DES a 30 pies; 3d10 contundente +1d10 por ki extra, lo derriba o lo atrae 25 pies; mitad si salva'),
  'Elemental Attunement': recuerda('Acción: efecto elemental menor a 30 pies (chispas, soplo de aire, niebla o temblor; encender o apagar una antorcha; enfriar o calentar 1 libra 1 hora; moldear un cubo de 1 pie durante 1 minuto)'),
  'Shape the Flowing River': recuerda('1 ki (acción): a 120 pies, convierte agua en hielo o al revés en un área de hasta 30 pies de lado y la moldea (zanjas, muros, pilares de hasta la mitad del lado); no puede atrapar ni herir'),
  // Infusiones del artífice (2014): van en el objeto, no en quien las conoce
  'Enhanced Defense': infusion('+1 a la CA con esa armadura o escudo (+2 a nivel 10 de artífice)'),
  'Enhanced Weapon': infusion('+1 al ataque y al daño con esa arma (+2 a nivel 10 de artífice)'),
  'Enhanced Arcane Focus': infusion('+1 a los ataques de conjuro (+2 a nivel 10 de artífice) e ignora la cobertura media'),
  'Returning Weapon': infusion('+1 al ataque y al daño, y vuelve a la mano al lanzarla'),
  'Repeating Shot': infusion('+1 al ataque y al daño a distancia, ignora «recarga» y crea su munición'),
  'Boots of the Winding Path': infusion('acción adicional: se teletransporta hasta 15 pies a un espacio que haya ocupado este turno y pueda ver'),
  'Helm of Awareness': infusion('ventaja en la iniciativa; no puede ser sorprendido salvo incapacitado'),
  'Spell-Refueling Ring': infusion('una vez al día, como acción, recupera un espacio de conjuro de nivel 3 o menos'),
  'Radiant Weapon': infusion('+1 al ataque y al daño; da luz; 4 cargas para cegar como reacción a quien le impacte (salvación de CON)'),
  'Repulsion Shield': infusion('+1 a la CA; 4 cargas para empujar 15 pies como reacción a quien le impacte cuerpo a cuerpo'),
  'Resistant Armor': infusion('resistencia a un tipo de daño elegido al infundirla'),
  'Arcane Propulsion Armor': infusion('+5 pies de velocidad y guanteletes de 1d8 de fuerza arrojadizos (20/60 pies)'),
  'Armor of Magical Strength': infusion('6 cargas: suma INT a una prueba o salvación de FUE, o evita quedar derribado como reacción'),
  'Mind Sharpener': infusion('4 cargas: como reacción, convierte en éxito una salvación de concentración fallida'),
  'Homunculus Servant': infusion('crea un homúnculo servidor con su propio bloque de estadísticas'),
};
