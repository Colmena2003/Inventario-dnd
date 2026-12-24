// Lo que los datos de 5etools no dicen de las dotes y la hoja sí sabe aplicar: +5 a la iniciativa, +10 de
// velocidad, PV por nivel, usos por descanso… Se suma a lo automático (scripts/5etools/dotes.ts). La clave es el
// nombre del manual; con «@2014» o «@2024», solo para esa edición. `parcial` dice que algo queda para la mesa.

import type { Modificador } from '../../src/domain/tipos';
import type { CuradaDote } from './dotes';

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const vent = (texto: string, aplicaA?: Modificador['aplicaA']): Modificador => ({ objetivo: 'ventaja', texto, ...(aplicaA ? { aplicaA } : {}) });

export const DOTES_CURADAS: Record<string, CuradaDote> = {
  'Alert@2014': { modificadores: [{ objetivo: 'iniciativa', valor: 5 }, nota('No puede ser sorprendido mientras esté consciente; quien esté oculto no tiene ventaja al atacarle')] },
  'Alert@2024': { modificadores: [nota('Suma su bonificador por competencia a la iniciativa y puede cambiarla con la de un aliado')], parcial: true },
  'Mobile@2014': { modificadores: [{ objetivo: 'vel:caminar', valor: 10 }, nota('Al correr ignora el terreno difícil; quien ataca cuerpo a cuerpo no provoca ataques de oportunidad de ese objetivo')], parcial: true },
  'Speedy@2024': { modificadores: [{ objetivo: 'vel:caminar', valor: 10 }, nota('Al correr ignora el terreno difícil; los ataques de oportunidad contra él tienen desventaja')], parcial: true },
  Tough: { modificadores: [{ objetivo: 'pvNivel', valor: 2 }] },
  'Observant@2014': { modificadores: [{ objetivo: 'pasiva:percepcion', valor: 5 }, { objetivo: 'pasiva:investigacion', valor: 5 }, nota('Lee los labios en un idioma que entienda')] },
  'Observant@2024': { modificadores: [nota('Puede hacer la acción Buscar como acción adicional')], parcial: true },
  'Lucky@2014': { usosMax: 3, recarga: 'Descanso largo', modificadores: [nota('Gasta un punto de suerte: tira otro d20 en un ataque, una prueba o una salvación, o en un ataque contra él')], parcial: true },
  'Lucky@2024': { modificadores: [nota('Tantos puntos de suerte como su bonificador por competencia por descanso largo: ventaja en una tirada d20 o desventaja a un ataque contra él')], parcial: true },
  'Martial Adept@2014': {
    eligeOpcion: {
      titulo: 'Tus maniobras', deClase: true, cuantas: 2,
      opciones: ['Ambush', 'Bait and Switch', 'Brace', "Commander's Strike", 'Commanding Presence', 'Disarming Attack', 'Distracting Strike', 'Evasive Footwork', 'Feinting Attack', 'Goading Attack', 'Grappling Strike', 'Lunging Attack', 'Maneuvering Attack', 'Menacing Attack', 'Parry', 'Precision Attack', 'Pushing Attack', 'Quick Toss', 'Rally', 'Riposte', 'Sweeping Attack', 'Tactical Assessment', 'Trip Attack'],
    },
    usosMax: 1, recarga: 'Descanso corto', modificadores: [nota('Un dado de superioridad d6, aparte de los que tenga de otra fuente')], parcial: true,
  },
  'Durable@2024': { modificadores: [vent('salvaciones de muerte', ['salv:muerte']), nota('Como acción adicional, gasta un dado de golpe para curarse')], parcial: true },
  'War Caster': { modificadores: [vent('salvaciones de CON para mantener la concentración'), nota('Lanza con las manos ocupadas; como reacción, lanza un conjuro en vez de un ataque de oportunidad')], parcial: true },
  Archery: { modificadores: [{ objetivo: 'ataque:dist', valor: 2 }] },
  'Blind Fighting': { modificadores: [{ objetivo: 'sentido:ciega', valor: 10, fijar: true }] },
  Defense: { modificadores: [nota('+1 a la CA mientras lleve armadura (la hoja lo suma sola)')] },
  'Boon of Fortitude': { modificadores: [{ objetivo: 'pvMax', valor: 40 }, nota('Una vez por turno, al curarse, suma su modificador de CON')], parcial: true },
  'Boon of Speed': { modificadores: [{ objetivo: 'vel:caminar', valor: 30 }, nota('Como acción adicional, Destrabarse y terminar la condición de agarrado')], parcial: true },

  // Dotes de combate que solo cuentan reglas: un recordatorio en la hoja, que la mesa aplica
  'Charger@2014': { modificadores: [nota('Tras Correr, como acción adicional: un ataque cuerpo a cuerpo con +5 al daño o empujar 10 pies')], parcial: true },
  'Crossbow Expert@2014': { modificadores: [nota('Ignora la recarga de las ballestas; sin desventaja a distancia con enemigos cerca; con arma de una mano, ataque con ballesta de mano como acción adicional')], parcial: true },
  'Defensive Duelist@2014': { modificadores: [nota('Con un arma sutil, como reacción suma su competencia a la CA contra un ataque cuerpo a cuerpo')], parcial: true },
  'Dual Wielder@2014': { modificadores: [nota('+1 a la CA con un arma cuerpo a cuerpo en cada mano; dos armas aunque no sean ligeras; saca o guarda dos a la vez')], parcial: true },
  'Dueling@2024': { modificadores: [nota('+2 al daño con un arma cuerpo a cuerpo en una mano y ninguna otra arma (la hoja lo suma sola)')] },
  'Dungeon Delver@2014': { modificadores: [vent('Percepción e Investigación para encontrar puertas secretas y salvaciones contra trampas'), nota('Resistencia al daño de trampas; busca trampas a ritmo normal')], parcial: true },
  'Elemental Adept': { eligeOpcion: { titulo: 'Tu tipo de daño', opciones: ['Ácido', 'Frío', 'Fuego', 'Relámpago', 'Trueno'] }, modificadores: [nota('Sus conjuros del tipo de daño elegido ignoran la resistencia y los 1 de sus dados cuentan como 2 (la mesa lo hace sola)')] },
  // «You have proficiency in two skills of your choice»: 5etools solo trae una
  'Echoing Soul@2024': { eligeHabilidades: 2, parcial: true },
  'Grappler@2014': { modificadores: [nota('Ventaja al atacar a quien tiene agarrado; puede intentar apresarlo')], parcial: true },
  'Great Weapon Fighting@2024': { modificadores: [nota('Con un arma a dos manos o versátil, los 1 y 2 de los dados de daño cuentan como 3 (la hoja lo hace sola)')] },
  'Great Weapon Master@2014': { modificadores: [nota('Con un crítico o al dejar a alguien a 0 PV, ataque cuerpo a cuerpo como acción adicional; con arma pesada, −5 al ataque y +10 al daño')], parcial: true },
  'Healer@2014': { modificadores: [nota('Estabilizar con un botiquín deja a 1 PV; como acción, un uso cura 1d6 + 4 + niveles (una vez por descanso corto o largo por criatura)')], parcial: true },
  'Healer@2024': { modificadores: [nota('Como acción adicional y con un botiquín, gasta un dado de golpe de un aliado: recupera el dado + su competencia; repite los 1 al curar')], parcial: true },
  'Inspiring Leader@2014': { modificadores: [nota('Discurso de 10 minutos: hasta 6 criaturas ganan PV temporales iguales a su nivel + CAR (una vez por descanso)')], parcial: true },
  'Interception@2024': { modificadores: [nota('Como reacción, reduce 1d10 + competencia el daño que recibe un aliado a 5 pies')], parcial: true },
  'Mage Slayer@2014': { modificadores: [nota('Reacción: ataca a quien lance un conjuro a 5 pies; su daño da desventaja a la concentración; ventaja en salvaciones contra conjuros lanzados a 5 pies')], parcial: true },
  'Medium Armor Master@2014': { modificadores: [nota('La armadura media no da desventaja en Sigilo y suma hasta +3 de DES a la CA')], parcial: true },
  'Mounted Combatant@2014': { modificadores: [nota('Ventaja contra criaturas más pequeñas que su montura sin montura; redirige ataques a la montura; la montura evita daño con DES')], parcial: true },
  'Polearm Master@2014': { modificadores: [nota('Con guja, alabarda, bastón o lanza: ataque con el otro extremo (1d4) como acción adicional y ataque de oportunidad al entrar en su alcance')], parcial: true },
  'Protection@2024': { modificadores: [nota('Con escudo, como reacción da desventaja a un ataque contra un aliado a 5 pies')], parcial: true },
  'Savage Attacker@2014': { modificadores: [nota('Una vez por turno, repite los dados de daño de un arma cuerpo a cuerpo y usa el mejor')], parcial: true },
  'Savage Attacker@2024': { modificadores: [nota('Una vez por turno, al impactar con un arma tira dos veces los dados de daño y usa el mejor')], parcial: true },
  'Sentinel@2014': { modificadores: [nota('Su ataque de oportunidad deja la velocidad a 0; Destrabarse no le evita; reacción contra quien ataque a otro a 5 pies')], parcial: true },
  'Sharpshooter@2014': { modificadores: [nota('Sin desventaja a larga distancia; ignora la cobertura media y tres cuartos; −5 al ataque y +10 al daño a distancia')], parcial: true },
  'Shield Master@2014': { modificadores: [nota('Empuja con el escudo como acción adicional tras atacar; suma el escudo a las salvaciones de DES; sin daño si supera una de DES de mitad')], parcial: true },
  'Skulker@2014': { modificadores: [nota('Se esconde con poca cobertura; fallar un ataque a distancia no le delata; la luz tenue no le da desventaja en Percepción')], parcial: true },
  'Thrown Weapon Fighting@2024': { modificadores: [nota('+2 al daño con armas arrojadizas; saca el arma al lanzarla (la hoja lo suma sola)')] },
  'Two-Weapon Fighting@2024': { modificadores: [nota('Suma su modificador al daño del ataque extra con dos armas ligeras (la hoja lo suma sola)')] },
  'Unarmed Fighting@2024': { modificadores: [nota('Golpe sin armas de 1d6 (1d8 sin armas ni escudo) + FUE; 1d4 a quien tenga agarrado al empezar su turno')], parcial: true },

  // ── Huecos de combate (A2.12, 2026-11-30): lo que la hoja sabe aplicar y, lo demás, como recordatorio ──
  'Bountiful Luck@2014': { modificadores: [nota('Reacción: un aliado a 30 pies que saque un 1 en el d20 de un ataque, una prueba o una salvación repite la tirada (y él no puede usar Suerte hasta el final de su siguiente turno)')], parcial: true },
  'Gift of the Chromatic Dragon@2014': { usosMax: 1, recarga: 'Descanso largo', modificadores: [nota('Los usos son los de la infusión cromática (acción adicional: un arma hace 1d4 extra de ácido, frío, fuego, relámpago o veneno durante 1 minuto)'), nota('Resistencia reactiva: como reacción, resistencia a un daño de ácido, frío, fuego, relámpago o veneno; tantas veces como su competencia por descanso largo')], parcial: true },
  "Lords' Alliance Agent@2024": { modificadores: [nota('Al sacar un crítico (una vez por turno), un aliado a 30 pies sin Inspiración heroica la gana'), nota('Si un enemigo daña a un aliado a 5 pies de él, ventaja en su siguiente ataque contra ese enemigo')], parcial: true },
  'Mist Walker@2024': { modificadores: [nota('Reacción al recibir daño o fallar una salvación contra Agarrado o Apresado: se teletransporta hasta 15 pies; tantas veces como su competencia por descanso largo'), nota('Tras un descanso largo, si descansa poco en esa zona salva CON (CD 13 + competencia) o no saca nada del descanso corto')], parcial: true },
  // El golpe se elige al cogerla; cada uso, su efecto con sus dados y su salvación («Al usarlo», opcionesUso.ts)
  'Strike of the Giants@2014': {
    eligeOpcion: { titulo: 'Tu golpe de gigante', opciones: ['Cloud Strike', 'Fire Strike', 'Frost Strike', 'Hill Strike', 'Stone Strike', 'Storm Strike'] },
    modificadores: [nota('Una vez por turno, al impactar con un ataque cuerpo a cuerpo o con un arma arrojadiza: el efecto del golpe elegido. Tantos usos como su competencia por descanso largo')], parcial: true,
  },
  'Planar Wanderer@2014': { resistenciaVariable: { de: ['ácido', 'frío', 'fuego'], cambia: 'descanso-largo' }, modificadores: [nota('Abre portales sin llave con una prueba de Arcanos CD 20 (si falla, 3d8 de daño psíquico)')], parcial: true },
  'Squire of Solamnia@2014': { modificadores: [nota('Montar o desmontar le cuesta 5 pies'), nota('Golpe preciso (una vez por turno): ventaja en un ataque con arma y, si impacta, +1d8 al daño; tantos usos como su competencia por descanso largo, solo se gastan si impacta')], parcial: true },
  'Survivor@2024': { usosMax: 1, recarga: 'Descanso largo', modificadores: [nota('Hipervigilancia: repite el d20 de la iniciativa si saca 9 o menos'), nota('El uso es el de Templarse: como reacción, suma su competencia a una salvación fallida contra Hechizado o Asustado')], parcial: true },
  'Transmuted Anatomy@2024': { modificadores: [{ objetivo: 'vel:caminar', valor: 5 }, vent('salvaciones contra cambiar de forma a la fuerza'), nota('Reacción al fallar una salvación de CON: suma 1d4; tantas veces como su competencia por descanso largo')], parcial: true },
  'Tyro of the Gauntlet@2024': { modificadores: [nota('Reacción: impide que empujen o arrastren a un aliado a 5 pies que no esté incapacitado'), nota('Al Preparar una acción, el siguiente ataque contra él tiene desventaja')], parcial: true },
  'Vampire Hunter@2024': { usosMax: 1, recarga: 'Descanso corto', modificadores: [vent('pruebas para escapar de ataduras no mágicas o de un agarre'), nota('Reacción al recibir daño necrótico: tira tantos d6 como su competencia y resta el total')], parcial: true },
  // Usos por competencia: el contador lo pone la ficha sola y sube con el nivel (usosRaza.ts, usosPorCompetenciaDe)
  'Sharp Eye@2024': { modificadores: [nota('Al Buscar o Estudiar, gasta un uso para tener ventaja en la prueba; si falla, no lo gasta')], parcial: true },
  'Tireless Reveler@2024': { modificadores: [nota('Cuando un aliado a 60 pies gasta su Inspiración heroica, gasta un uso para ganarla si no la tiene')], parcial: true },
  "Vampire's Plaything@2024": { modificadores: [nota('Retirada a tiempo: gasta un uso para Correr o Retirarse con su acción adicional'), nota('Al acabar un descanso largo, crea una poción de curación o un antitoxina (se evapora al siguiente)')], parcial: true },
  'Zhentarim Ruffian@2024': { modificadores: [nota('En un ataque de oportunidad, tira dos veces los dados de daño y se queda con la tirada que quiera'), nota('Con Inspiración heroica al tirar iniciativa, la gasta para darse ventaja a sí y a sus aliados')], parcial: true },
  // Dotes que dan opciones de clase (Tasha): se eligen en un menú y cada una llega a la ficha como su propio rasgo
  'Fighting Initiate@2014': {
    eligeOpcion: {
      titulo: 'Tu estilo de combate', deClase: true,
      opciones: ['Archery', 'Blind Fighting', 'Defense', 'Dueling', 'Great Weapon Fighting', 'Interception', 'Protection', 'Superior Technique', 'Thrown Weapon Fighting', 'Two-Weapon Fighting', 'Unarmed Fighting'],
    },
    modificadores: [nota('Al llegar a un nivel con mejora de característica, puede cambiar el estilo por otro del guerrero que no tenga')],
  },
  'Metamagic Adept@2014': {
    eligeOpcion: {
      titulo: 'Tus opciones de metamagia', deClase: true, cuantas: 2,
      opciones: ['Careful Spell', 'Distant Spell', 'Empowered Spell', 'Extended Spell', 'Heightened Spell', 'Quickened Spell', 'Seeking Spell', 'Subtle Spell', 'Transmuted Spell', 'Twinned Spell'],
    },
    usosMax: 2, recarga: 'Descanso largo',
    modificadores: [nota('2 puntos de hechicería que solo sirven para metamagia (los usos de esta dote); solo una metamagia por conjuro')],
    parcial: true,
  },
  'Eldritch Adept@2014': {
    eligeOpcion: {
      titulo: 'Tu invocación sobrenatural', deClase: true, car: ['int', 'sab', 'car'],
      opciones: ['Armor of Shadows', 'Beast Speech', 'Beguiling Influence', "Devil's Sight", 'Eldritch Mind', 'Eldritch Sight', 'Eyes of the Rune Keeper', 'Fiendish Vigor', 'Gaze of Two Minds', 'Mask of Many Faces', 'Misty Visions', 'Thief of Five Fates'],
    },
    modificadores: [nota('Las invocaciones con requisito solo las puede coger un brujo que lo cumpla'), nota('Al subir de nivel, puede cambiar la invocación por otra del brujo')],
    parcial: true,
  },
};
