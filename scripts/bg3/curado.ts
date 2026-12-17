// Lo que no se puede sacar de una frase de la wiki: los rasgos de cada raza y unos pocos conjuros y dotes con
// dados o elecciones. Revisado a mano contra bg3.wiki (páginas Races, Feats y las de cada raza).

import type { EleccionCaracteristica } from '../../src/domain/compendio';
import type { Automatizacion } from '../../src/domain/compendioEfectos';
import type { Caracteristica, Modificador, SalvacionHab, TiradaHab } from '../../src/domain/tipos';

const res = (texto: string): Modificador => ({ objetivo: 'resistencia', texto });
const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const vent = (texto: string, aplicaA?: Modificador['aplicaA']): Modificador => ({ objetivo: 'ventaja', texto, ...(aplicaA ? { aplicaA } : {}) });
const hab = (texto: string): Modificador => ({ objetivo: 'compHab', texto });
const oscuridad = (valor: number): Modificador => ({ objetivo: 'sentido:oscuridad', valor, fijar: true });

const FEY = [vent('salvaciones contra hechizado'), nota('El sueño mágico no le afecta')];

export interface RazaCurada {
  modificadores: Modificador[];
  /** Algo que la app no aplica sola (elegir un truco o una habilidad): la ficha queda como parcial. */
  parcial?: boolean;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
  usosMax?: number;
  recarga?: string;
  eligeHabilidades?: number;
}

const dragon = (tipo: string): RazaCurada => ({
  modificadores: [res(tipo), nota(`Arma de aliento de ${tipo}`)],
  tiradas: [{ tipo: 'dano', formula: '2d6', etiqueta: tipo }],
  // [BG3] La CD es 8 + CON + competencia, que cambia con el personaje: aquí va fija y se ajusta en el editor del rasgo
  salvacion: { car: 'des', cd: 13, exito: 'mitad de daño' },
  usosMax: 1,
  recarga: 'Descanso corto',
  parcial: true,
});

/** Por nombre tal como sale en la tabla de razas. */
export const RAZAS: Record<string, RazaCurada> = {
  Human: { modificadores: [nota('Capacidad de carga +25 %')], eligeHabilidades: 1 },
  'High Elf': { modificadores: [...FEY, oscuridad(40), hab('percepcion'), nota('Un truco de mago a elegir')], parcial: true },
  'Wood Elf': { modificadores: [...FEY, oscuridad(40), hab('percepcion'), hab('sigilo')] },
  'Lolth-Sworn Drow': { modificadores: [...FEY, oscuridad(80), hab('percepcion'), nota('Magia drow: Luces danzantes, Fuego feérico y Oscuridad a niveles 1, 3 y 5')], parcial: true },
  'Seldarine Drow': { modificadores: [...FEY, oscuridad(80), hab('percepcion'), nota('Magia drow: Luces danzantes, Fuego feérico y Oscuridad a niveles 1, 3 y 5')], parcial: true },
  'High Half-Elf': { modificadores: [...FEY, oscuridad(40), nota('Un truco de mago a elegir')], parcial: true },
  'Wood Half-Elf': { modificadores: [...FEY, oscuridad(40), hab('sigilo')] },
  'Drow Half-Elf': { modificadores: [...FEY, oscuridad(40), nota('Magia drow: Luces danzantes, Fuego feérico y Oscuridad a niveles 1, 3 y 5')], parcial: true },
  'Half-Orc': { modificadores: [oscuridad(40), hab('intimidacion'), nota('Ataques salvajes: un dado de daño más en los críticos'), nota('Aguante incansable: una vez por descanso largo, a 0 PV se queda con 1')], parcial: true },
  'Lightfoot Halfling': { modificadores: [vent('salvaciones contra asustado'), nota('Suerte: repite los 1 en ataques, pruebas y salvaciones'), vent('Sigilo', ['hab:sigilo'])] },
  'Strongheart Halfling': { modificadores: [vent('salvaciones contra asustado'), nota('Suerte: repite los 1 en ataques, pruebas y salvaciones'), vent('salvaciones contra envenenado'), res('veneno')] },
  'Gold Dwarf': { modificadores: [oscuridad(40), vent('salvaciones contra envenenado'), res('veneno'), { objetivo: 'pvNivel', valor: 1 }] },
  'Shield Dwarf': { modificadores: [oscuridad(40), vent('salvaciones contra envenenado'), res('veneno'), nota('Competencia con armadura ligera y media')] },
  Duergar: { modificadores: [oscuridad(80), vent('salvaciones contra envenenado'), res('veneno'), vent('salvaciones contra hechizado, ilusiones y paralizado'), nota('Magia duergar: Agrandar e Invisibilidad')], parcial: true },
  'Forest Gnome': { modificadores: [oscuridad(40), vent('salvaciones de INT, SAB y CAR', ['salv:int', 'salv:sab', 'salv:car']), nota('Hablar con animales a voluntad')], parcial: true },
  'Deep Gnome': { modificadores: [oscuridad(80), vent('salvaciones de INT, SAB y CAR', ['salv:int', 'salv:sab', 'salv:car']), vent('Sigilo', ['hab:sigilo'])] },
  'Rock Gnome': { modificadores: [oscuridad(40), vent('salvaciones de INT, SAB y CAR', ['salv:int', 'salv:sab', 'salv:car']), { objetivo: 'pericia', texto: 'historia' }] },
  'Asmodeus Tiefling': { modificadores: [res('fuego'), oscuridad(40), nota('Legado infernal: Producir llama, Reprensión infernal y Oscuridad a niveles 1, 3 y 5')], parcial: true },
  'Mephistopheles Tiefling': { modificadores: [res('fuego'), oscuridad(40), nota('Legado de Cania: Mano de mago, Manos ardientes y Hoja de fuego a niveles 1, 3 y 5')], parcial: true },
  'Zariel Tiefling': { modificadores: [res('fuego'), oscuridad(40), nota('Legado de Avernus: Taumaturgia, Golpe abrasador y Golpe marcador a niveles 1, 3 y 5')], parcial: true },
  Githyanki: { modificadores: [nota('Saber astral: competencia en todas las habilidades de una característica tras un descanso largo'), nota('Psiónica githyanki: Mano de mago, Salto y Paso brumoso a niveles 1, 3 y 5')], parcial: true },
  'Black Dragonborn': dragon('ácido'),
  'Blue Dragonborn': dragon('relámpago'),
  'Brass Dragonborn': dragon('fuego'),
  'Bronze Dragonborn': dragon('relámpago'),
  'Copper Dragonborn': dragon('ácido'),
  'Gold Dragonborn': dragon('fuego'),
  'Green Dragonborn': dragon('veneno'),
  'Red Dragonborn': dragon('fuego'),
  'Silver Dragonborn': dragon('frío'),
  'White Dragonborn': dragon('frío'),
};

const FISICO = ['contundente', 'perforante', 'cortante'];

/**
 * Conjuros que alguien se pone a sí mismo o a un aliado, con lo que le cambia en la hoja. Es una lista cerrada
 * porque la wiki no distingue un beneficio de un efecto de zona: Moonbeam o Wall of Fire también tienen «estado», y
 * dárselo a quien lanza sería un error. El resto de conjuros se lanza con su tarjeta y lo aplica la mesa.
 */
export const EFECTOS_CONJURO: Record<string, Modificador[]> = {
  'Blade Ward': FISICO.map(res),
  Guidance: [nota('+1d4 a pruebas de característica')],
  'Resistance (Cantrip)': [nota('+1d4 a salvaciones')],
  Shillelagh: [nota('Bastón o clava: daño 1d8 y usa la característica de lanzamiento')],
  Bless: [nota('+1d4 a tiradas de ataque y salvaciones')],
  'Divine Favour': [{ objetivo: 'danoExtra', texto: '1d4 radiante' }],
  Heroism: [{ objetivo: 'inmuneCondicion', texto: 'asustado' }, nota('5 PV temporales cada turno')],
  'Protection from Evil and Good': [nota('Aberraciones, celestiales, elementales, feéricos, infernales y muertos vivientes le atacan con desventaja y no pueden hechizarlo, asustarlo ni poseerlo')],
  'Shield (spell)': [{ objetivo: 'ca', valor: 5 }, nota('Inmune a Proyectil mágico')],
  'Shield of Faith': [{ objetivo: 'ca', valor: 2 }],
  'Mage Armour': [nota('Sin armadura, la CA pasa a ser 13 + DES')],
  Longstrider: [{ objetivo: 'vel:caminar', valor: 10 }],
  'False Life': [nota('Da 7 PV temporales (+5 por nivel extra): ponlos en la ficha')],
  Aid: [{ objetivo: 'pvMax', valor: 5 }],
  Barkskin: [nota('La CA no baja de 16')],
  Blur: [nota('Le atacan con desventaja si dependen de la vista')],
  'Darkvision (spell)': [oscuridad(40)],
  'Enhance Ability': [nota('Ventaja en las pruebas de la característica elegida')],
  'Invisibility (spell)': [nota('Invisible: ataca con ventaja y le atacan con desventaja; se rompe al atacar o lanzar')],
  'Warding Bond': [{ objetivo: 'ca', valor: 1 }, { objetivo: 'salv:todas', valor: 1 }, nota('Resistencia a todo el daño; quien lanza recibe lo mismo')],
  'Protection from Poison': [res('veneno'), vent('salvaciones contra envenenado')],
  'Beacon of Hope': [vent('salvaciones de Sabiduría', ['salv:sab']), nota('Ventaja en salvaciones de muerte; la curación recibida es la máxima')],
  "Crusader's Mantle": [{ objetivo: 'danoExtra', texto: '1d4 radiante' }],
  'Gaseous Form': [vent('salvaciones de FUE, DES y CON', ['salv:fue', 'salv:des', 'salv:con']), nota('Resistencia al daño no mágico; no puede atacar ni lanzar')],
  Haste: [{ objetivo: 'ca', valor: 2 }, vent('salvaciones de Destreza', ['salv:des']), { objetivo: 'velocidadDoble', valor: 1 }, { objetivo: 'acciones', valor: 1 }, nota('La acción de más solo sirve para un ataque, correr, retirarse, esconderse o usar un objeto; al acabar, un turno aturdido')],
  'Freedom of Movement': [nota('Su velocidad no baja por terreno difícil; la magia no puede paralizarlo ni apresarlo')],
  'Greater Invisibility': [vent('tiradas de ataque', ['ataque']), nota('Invisible: le atacan con desventaja; atacar no la rompe')],
  Stoneskin: FISICO.map((t) => res(`${t} no mágico`)),
  "Heroes' Feast": [{ objetivo: 'inmuneCondicion', texto: 'envenenado' }, { objetivo: 'inmuneCondicion', texto: 'asustado' }, { objetivo: 'pvMax', valor: 12 }, vent('salvaciones de Sabiduría', ['salv:sab']), nota('Inmune también a la enfermedad')],
};

/** Lo que no son conjuros de jugador aunque la lista de la wiki los enlace. */
export const NO_SON_CONJUROS = new Set(["Bhaal's Power Word Kill Ritual", "Karsus' Compulsion"]);

/**
 * Lo único de equipo que entra como ficha del compendio: las armas, armaduras y escudos base de D&D, sin magia.
 * Los objetos mágicos y únicos del juego no se añaden; de ellos solo se aprovecha el dibujo para el selector de iconos.
 */
export const ARMAS_BASE = new Set([
  'Club', 'Dagger', 'Greatclub', 'Handaxe', 'Javelin', 'Light Hammer', 'Mace', 'Quarterstaff', 'Sickle', 'Spear', 'Light Crossbow', 'Shortbow',
  'Battleaxe', 'Flail', 'Glaive', 'Greataxe', 'Greatsword', 'Halberd', 'Longsword', 'Maul', 'Morningstar', 'Pike', 'Rapier', 'Scimitar', 'Shortsword', 'Trident',
  'War Pick', 'Warhammer', 'Hand Crossbow', 'Heavy Crossbow', 'Longbow',
]);

/** Con su nombre en español, para el selector de iconos. */
export const ARMADURAS_BASE: Record<string, string> = {
  'Padded Armour': 'Acolchada', 'Leather Armour': 'Cuero', 'Studded Leather Armour': 'Cuero tachonado', 'Hide Armour': 'Pieles', 'Chain Shirt': 'Camisa de mallas', 'Scale Mail': 'Cota de escamas',
  Breastplate: 'Coraza', 'Half Plate Armour': 'Semiplacas', 'Ring Mail Armour': 'Cota de anillas', 'Chain Mail': 'Cota de mallas', 'Splint Armour': 'Bandas', 'Plate Armour': 'Placas',
};

export const ESCUDOS_BASE: Record<string, string> = { 'Metal Shield': 'Escudo de metal', 'Wooden Shield': 'Escudo de madera' };

/** Dados por nivel que la wiki no da en una sola cifra: un dardo más de Proyectil mágico es 1d4+1. */
export const POR_NIVEL: Record<string, string> = { 'Magic Missile': '1d4+1' };

const TODAS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
const FUE_DES: Caracteristica[] = ['fue', 'des'];
const sube = (c: Caracteristica): Modificador => ({ objetivo: `car:${c}`, valor: 1, hasta: 20 });

export interface DoteCurada {
  modificadores: Modificador[];
  eleccion?: EleccionCaracteristica;
  eligeHabilidades?: number;
  usosMax?: number;
  recarga?: string;
  /** «Requires…» de las notas de la tabla de dotes de la wiki. */
  prerrequisito?: string;
  /** Si queda algo que resolver en la mesa. Las que solo tienen texto salen como «texto». */
  nivel: Automatizacion;
}

/**
 * Las dotes, revisadas a mano contra la página Feats de la wiki. Lo condicional («con un escudo», «al atacar con
 * dos armas») no se puede sumar siempre: va como nota, a la vista en la hoja, y la ficha sale «parcial».
 */
export const DOTES: Record<string, DoteCurada> = {
  'Ability Improvement': { modificadores: [], eleccion: { opciones: TODAS, puntos: 2 }, nivel: 'completa' },
  Actor: { modificadores: [sube('car'), { objetivo: 'pericia', texto: 'engano' }, { objetivo: 'pericia', texto: 'interpretacion' }], nivel: 'completa' },
  Alert: { modificadores: [{ objetivo: 'iniciativa', valor: 5 }, nota('No puede ser sorprendido')], nivel: 'completa' },
  Athlete: { modificadores: [nota('Levantarse cuesta menos movimiento; salta un 50 % más')], eleccion: { opciones: FUE_DES, puntos: 1 }, nivel: 'parcial' },
  Charger: { modificadores: [], nivel: 'texto' },
  'Crossbow Expert': { modificadores: [nota('Con ballesta cuerpo a cuerpo, sin desventaja al atacar')], nivel: 'parcial' },
  'Defensive Duellist': { prerrequisito: 'DES 13', modificadores: [nota('Reacción con arma sutil: suma la competencia a la CA contra un ataque')], nivel: 'parcial' },
  'Dual Wielder': { modificadores: [nota('+1 a la CA con un arma cuerpo a cuerpo en cada mano; dos armas aunque no sean ligeras')], nivel: 'parcial' },
  'Dungeon Delver': { modificadores: [vent('Percepción para detectar objetos ocultos y salvaciones contra trampas'), nota('Resistencia al daño de trampas')], nivel: 'parcial' },
  Durable: { modificadores: [sube('con'), nota('Recupera todos los PV en un descanso corto')], nivel: 'parcial' },
  'Elemental Adept': { modificadores: [nota('Ignora la resistencia al tipo de daño elegido; no saca 1 en sus dados')], nivel: 'parcial' },
  'Great Weapon Master': { modificadores: [nota('A dos manos, opción de −5 al ataque y +10 al daño'), nota('Crítico o baja: otro ataque como acción adicional')], nivel: 'parcial' },
  'Heavily Armoured': { prerrequisito: 'Competencia con armadura media', modificadores: [sube('fue'), nota('Competencia con armadura pesada')], nivel: 'completa' },
  'Heavy Armour Master': { prerrequisito: 'Competencia con armadura pesada', modificadores: [sube('fue'), nota('Con armadura pesada, −3 al daño no mágico recibido')], nivel: 'parcial' },
  'Lightly Armoured': { modificadores: [nota('Competencia con armadura ligera')], eleccion: { opciones: FUE_DES, puntos: 1 }, nivel: 'completa' },
  Lucky: { modificadores: [nota('Gasta un punto de suerte: ventaja en una prueba, ataque o salvación, o el enemigo repite su ataque')], usosMax: 3, recarga: 'Descanso largo', nivel: 'parcial' },
  'Mage Slayer': { modificadores: [nota('Ventaja en salvaciones contra conjuros lanzados cuerpo a cuerpo'), nota('Reacción: ataca a quien lance cuerpo a cuerpo')], nivel: 'parcial' },
  'Magic Initiate: Bard': { modificadores: [nota('Elige 2 trucos y 1 conjuro de nivel 1 de bardo (CAR)')], usosMax: 1, recarga: 'Descanso largo', nivel: 'parcial' },
  'Magic Initiate: Cleric': { modificadores: [nota('Elige 2 trucos y 1 conjuro de nivel 1 de clérigo (SAB)')], usosMax: 1, recarga: 'Descanso largo', nivel: 'parcial' },
  'Magic Initiate: Druid': { modificadores: [nota('Elige 2 trucos y 1 conjuro de nivel 1 de druida (SAB)')], usosMax: 1, recarga: 'Descanso largo', nivel: 'parcial' },
  'Magic Initiate: Sorcerer': { modificadores: [nota('Elige 2 trucos y 1 conjuro de nivel 1 de hechicero (CAR)')], usosMax: 1, recarga: 'Descanso largo', nivel: 'parcial' },
  'Magic Initiate: Warlock': { modificadores: [nota('Elige 2 trucos y 1 conjuro de nivel 1 de brujo (CAR)')], usosMax: 1, recarga: 'Descanso largo', nivel: 'parcial' },
  'Magic Initiate: Wizard': { modificadores: [nota('Elige 2 trucos y 1 conjuro de nivel 1 de mago (INT)')], usosMax: 1, recarga: 'Descanso largo', nivel: 'parcial' },
  'Martial Adept': { modificadores: [nota('Elige 2 maniobras de Maestro de batalla')], usosMax: 1, recarga: 'Descanso corto', nivel: 'parcial' },
  'Medium Armour Master': { prerrequisito: 'Competencia con armadura media', modificadores: [nota('La armadura media no da desventaja en Sigilo y suma hasta +3 de DES')], nivel: 'parcial' },
  Mobile: { modificadores: [{ objetivo: 'vel:caminar', valor: 10 }, nota('Al correr ignora el terreno difícil; tras atacar cuerpo a cuerpo no provoca ataque de oportunidad de ese objetivo')], nivel: 'parcial' },
  'Moderately Armoured': { prerrequisito: 'Competencia con armadura ligera', modificadores: [nota('Competencia con armadura media y escudos')], eleccion: { opciones: FUE_DES, puntos: 1 }, nivel: 'completa' },
  Performer: { modificadores: [sube('car'), nota('Competencia con instrumentos')], nivel: 'completa' },
  'Polearm Master': { modificadores: [nota('Con guja, alabarda, pica, bastón o lanza: ataque extra como acción adicional y ataque de oportunidad al entrar en alcance')], nivel: 'parcial' },
  Resilient: { modificadores: [], eleccion: { opciones: TODAS, puntos: 1, competenciaSalv: true }, nivel: 'completa' },
  'Ritual Caster': { modificadores: [nota('Aprende 2 conjuros de ritual a elegir')], nivel: 'parcial' },
  'Savage Attacker': { modificadores: [nota('Cuerpo a cuerpo tira dos veces los dados de daño y usa el mejor resultado')], nivel: 'parcial' },
  Sentinel: { modificadores: [nota('Ventaja en ataques de oportunidad; al impactar, el objetivo no se mueve'), nota('Reacción: ataca a quien ataque a un aliado cuerpo a cuerpo')], nivel: 'parcial' },
  Sharpshooter: { modificadores: [nota('A distancia, opción de −5 al ataque y +10 al daño; sin penalización por altura')], nivel: 'parcial' },
  'Shield Master': { modificadores: [nota('Con escudo, +2 a salvaciones de DES y reacción para reducir el daño de conjuros')], nivel: 'parcial' },
  Skilled: { modificadores: [], eligeHabilidades: 3, nivel: 'completa' },
  'Spell Sniper': { modificadores: [nota('Aprende un truco; sus conjuros son crítico con 1 menos')], nivel: 'parcial' },
  'Tavern Brawler': { modificadores: [nota('Desarmado, improvisado o lanzado: suma FUE dos veces al ataque y al daño')], eleccion: { opciones: ['fue', 'con'], puntos: 1 }, nivel: 'parcial' },
  Tough: { modificadores: [{ objetivo: 'pvNivel', valor: 2 }], nivel: 'completa' },
  'War Caster': { modificadores: [vent('salvaciones para mantener la concentración'), nota('Reacción: lanza Toque electrizante a quien salga de tu alcance')], nivel: 'parcial' },
  'Weapon Master': { modificadores: [nota('Competencia con 4 tipos de arma a elegir')], eleccion: { opciones: FUE_DES, puntos: 1 }, nivel: 'completa' },
};
