// Lo que hacen siempre los objetos mágicos oficiales y su copia de la mochila no trae, porque el importador solo encuentra lo
// que 5etools da ya separado: la ventaja de unas botas élficas de 2014, el 20 de una espada de filo, el derribo de una
// matagigantes… Va por su nombre en inglés, así que vale para los que ya tienen los personajes. Lo que el objeto ya lleve
// puesto (o el Máster haya escrito a mano) manda: aquí solo se añade lo que falta. Puro.

import { competenteConArma, type CompetenciasEquipo } from './competenciasEquipo';
import type { Edicion } from './ediciones';
import type { DanoExtra, EfectoAtaque, Modificador, Objeto } from './tipos';

interface Pasiva {
  mods?: Modificador[];
  extras?: DanoExtra[];
  /** Lo que acompaña a sus ataques: sale en la tarjeta (efectosAtaque.ts). */
  efectos?: EfectoAtaque[];
}
type ObjetoLeido = Partial<Pick<Objeto, 'nombre' | 'edicion' | 'modificadores' | 'danosExtra' | 'efectosAtaque' | 'tipoDano'>>;

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const ventaja = (texto: string, ...aplicaA: NonNullable<Modificador['aplicaA']>): Modificador => ({ objetivo: 'ventaja', texto, ...(aplicaA.length ? { aplicaA } : {}) });
const resiste = (...tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'resistencia', texto }));
const noPuede = (...condiciones: string[]): Modificador[] => condiciones.map((texto) => ({ objetivo: 'inmuneCondicion', texto }));
/** Un artefacto de Exandria o de los Vestigios: lo mismo dormido, despierto y exaltado. */
const vestigio = (nombre: string, mods: Modificador[], estados = ['dormant', 'awakened', 'exalted']): Record<string, Entrada> => Object.fromEntries(estados.map((x) => [`${nombre} (${x})`, { mods }]));
const INTIMIDA = ventaja('Intimidación', 'hab:intimidacion');
const FISICO = ['contundente', 'perforante', 'cortante'];
const SIGILO = ventaja('Sigilo', 'hab:sigilo');
const VISTA = ventaja('Percepción que dependa de la vista');
const MAGIA = ventaja('Salvaciones contra conjuros');
const SOLO_ESTA = nota('Maldición: desventaja en los ataques con otras armas');

/** Al sacar un 20: daño fijo de más. `tipo` vacío: el del arma. */
const al20 = (n: string, tipo: string, descripcion?: string): EfectoAtaque => ({ id: 'magico-20', nombre: 'Al sacar un 20', disparo: 'critico', tipo: 'dano', formula: n, etiqueta: tipo, ...(descripcion ? { descripcion } : {}) });
const aviso = (id: string, nombre: string, disparo: EfectoAtaque['disparo'], descripcion: string): EfectoAtaque => ({ id: `magico-${id}`, nombre, disparo, tipo: 'otro', descripcion });
const salva = (id: string, nombre: string, disparo: EfectoAtaque['disparo'], car: 'fue' | 'con' | 'sab' | 'car', cd: number, alFallar: string, mas: Partial<EfectoAtaque> = {}): EfectoAtaque =>
  ({ id: `magico-${id}`, nombre, disparo, tipo: 'salvacion', salvacion: { car, cd, alFallar }, ...mas });

const deja = (nombre: string, car: 'fue' | 'con' | 'sab', cd: number, condicion: string, mas: Partial<EfectoAtaque> = {}): EfectoAtaque =>
  ({ id: `magico-${condicion.toLowerCase()}`, nombre, disparo: 'impacto', tipo: 'condicion', condicion, salvacion: { car, cd }, ...mas });
const MAZA_DISRUPTIVA = salva('destruye', 'Destruir (infernal o muerto viviente con 25 PV o menos)', 'dano', 'sab', 15, 'destruido', { salvacion: { car: 'sab', cd: 15, alFallar: 'destruido', exito: 'asustado hasta el final de tu próximo turno' } });

/** El daño que se paga con una carga del arma: se resta al tirarlo (TirarArma.tsx, habilidadesObjeto.ts). */
export const CONDICION_CARGA = 'gastando 1 carga';
/** «You can expend up to 3 of its charges. For each charge you expend, the target takes an extra 1d6 force damage». */
const CARGAS_FUERZA: Pasiva = { extras: [1, 2, 3].map(() => ({ dado: '1d6', tipo: 'fuerza', condicion: CONDICION_CARGA })) };
const CONTRA_KAS: DanoExtra = { dado: '2d10', tipo: 'cortante', condicion: 'contra muertos vivientes' };
/** Cortar cabezas con un 20 (vorpal de 2014): el daño es para quien no la pierde. */
const SIN_CABEZA: EfectoAtaque = { id: 'magico-20', nombre: 'Si no pierde la cabeza', disparo: 'critico', tipo: 'dano', formula: '6d8', etiqueta: 'cortante', descripcion: 'Con un 20 le corta la cabeza. Este daño es para quien no la tiene, es inmune o tiene acciones legendarias' };
const UNA_SALVACION = { chronolometer: 'int', 'dimensional loop': 'fue', 'far gear': 'car', 'rotor of return': 'con', 'timepiece of travel': 'des' } as const;
const MENTIRA = ventaja('Perspicacia para notar una mentira');
/** «…must make a DC 17 Constitution saving throw, taking an extra 6d10 … damage on a failed save, or half as much». */
const matadora = (tipo: string): Pasiva => ({ efectos: [salva('mata', 'Matadora (solo su tipo de criatura)', 'dano', 'con', 17, '', { formula: '6d10', etiqueta: tipo, salvacion: { car: 'con', cd: 17, mitad: true } })] });
const MATADORA = { 2014: matadora('perforante'), 2024: matadora('fuerza') };
/** Grovelthrash: «you can deal an extra 2d6 bludgeoning damage to the target. If you do, you take 1d6 psychic damage». */
const GROVELTHRASH: DanoExtra = { dado: '2d6', tipo: 'contundente', condicion: 'y tú recibes 1d6 psíquico' };
/** «When you throw it, its normal and long ranges both increase by 30 feet, and it deals one extra die of damage on a hit». */
const POR_LA_ESPALDA: Pasiva = {
  mods: [SOLO_ESTA, nota('Al lanzarla llega 30 pies más y vuelve a tu mano'), nota('Maldición: con un 1 al atacar, se vuelve contra ti: otro ataque con ventaja contra tu CA')],
  extras: [{ dado: '1d6', condicion: 'al lanzarla' }],
};

type Entrada = Pasiva | Partial<Record<Edicion, Pasiva>>;

/** La nota que apuntar.ts convierte en desventaja contra quien lleva el anillo. */
export const ELEMENTALES = 'Los elementales te atacan con desventaja';
const TABLA: Record<string, Entrada> = {
  // Lo que se lleva puesto
  'boots of elvenkind': { mods: [SIGILO] },
  'cloak of elvenkind': { mods: [SIGILO] },
  'piwafwi (cloak of elvenkind)': { mods: [SIGILO] },
  'piwafwi of fire resistance': { mods: [SIGILO, ...resiste('fuego')] },
  'eyes of the eagle': { mods: [VISTA] },
  'robe of eyes': { mods: [VISTA] },
  'eyes of minute seeing': { mods: [ventaja('Investigación de algo a 1 pie o menos')] },
  'gloves of thievery': {
    mods: [{ objetivo: 'hab:juegoDeManos', valor: 5 }],
  },
  'gloves of swimming and climbing': { mods: [{ objetivo: 'vel:trepar', texto: 'caminar' }, { objetivo: 'vel:nadar', texto: 'caminar' }, nota('+5 en Atletismo para trepar o nadar')] },
  'cloak of displacement': { mods: [nota('Le atacan con desventaja, hasta que reciba daño (vuelve al empezar su turno)')] },
  'belt of dwarvenkind': { 2014: { mods: [ventaja('Salvaciones contra veneno'), ventaja('Persuasión con enanos')] }, 2024: { mods: [ventaja('Salvaciones contra envenenado'), ventaja('Persuasión con enanos y duergar')] } },
  'necklace of adaptation': { 2014: { mods: [nota('Respira en cualquier sitio, con ventaja en las salvaciones contra gases y vapores')] }, 2024: { mods: [ventaja('Salvaciones contra envenenado'), nota('Respira en cualquier sitio')] } },
  'periapt of wound closure': { 2014: { mods: [nota('Te estabilizas al empezar tu turno si estás muriendo'), nota('Tus dados de golpe curan el doble')] }, 2024: { mods: [nota('En una salvación de muerte, un 9 o menos cuenta como un 10'), nota('Tus dados de golpe curan el doble')] } },
  'amulet of protection from turning': { mods: [ventaja('Salvaciones contra lo que expulsa a los muertos vivientes')] },
  'bracers of celerity': { mods: [ventaja('Salvaciones para no quedar paralizado o apresado, o para librarte')] },
  'robe of the archmagi': { mods: [MAGIA] },
  'ring of spell turning': { 2014: { mods: [nota('Ventaja en la salvación contra un conjuro que solo vaya a ti; con un 20, si es de nivel 7 o menos, vuelve contra quien lo lanzó')] } },
  'ring of regeneration': { mods: [nota('Recuperas 1d6 PV cada 10 minutos si tienes al menos 1')] },
  'periapt of health': { 2014: { mods: [nota('Inmune a las enfermedades')] }, 2024: { mods: [ventaja('Salvaciones contra envenenado')] } },
  'slumbering scaled ornament': { mods: [ventaja('Salvaciones contra hechizado y asustado')] },
  // «you gain a +2 bonus to AC if you aren't using a shield»
  'badge of the watch': { mods: [{ objetivo: 'ca', valor: 2, sinEscudo: true }] },
  // «+1 bonus to spell attack rolls and to your spell save DC»
  ...Object.fromEntries([1, 2, 3].map((n): [string, Entrada] => [`+${n} fate dealer's deck`, { mods: [{ objetivo: 'ataque:conjuro', valor: n }, { objetivo: 'cdConjuros', valor: n }] }])),
  'talisman of pure good': { 2014: { mods: [nota('Clérigo o paladín bueno: +2 a tus ataques de conjuro')] } },
  'talisman of ultimate evil': { 2014: { mods: [nota('Clérigo o paladín malvado: +2 a tus ataques de conjuro')] } },
  'boots of striding and springing': { 2014: { mods: [{ objetivo: 'vel:caminar', valor: 30, fijar: true }] } },
  'calimemnon crystal': { 2024: { mods: [{ objetivo: 'vel:volar', valor: 30, fijar: true }] } },
  'brooch of shielding': { mods: [nota('Magic Missile no te hace daño')] },
  'crown of horns': { 2024: { mods: [{ objetivo: 'inmunidad', texto: 'necrótico' }] } },
  'book of exalted deeds': { 2024: { mods: [...noPuede('hechizado', 'asustado'), ...resiste('psíquico')] } },
  'book of vile darkness': { 2024: { mods: noPuede('agotamiento') } },
  "goggles of object reading": { mods: [ventaja('Arcanos sobre una criatura u objeto que veas')] },
  'helm of perfect potential': { mods: [ventaja('Engaño', 'hab:engano'), ventaja('Perspicacia', 'hab:perspicacia')] },
  'kagonesti forest shroud': { mods: [SIGILO] },
  "knave's eye patch": { mods: [VISTA, nota('No pueden leerte la mente ni saber con magia si mientes')] },
  'lost crown of besilmer': { mods: [ventaja('Salvaciones contra hechizado')] },
  'mindguard crown': { mods: [ventaja('Salvaciones de INT, SAB y CAR', 'salv:int', 'salv:sab', 'salv:car')] },
  'orb of the veil': { mods: [ventaja('Sabiduría para encontrar puertas y caminos ocultos')] },
  'ring of truth telling': { mods: [ventaja('Perspicacia para saber si te mienten')] },
  'orb of damara': { mods: [{ objetivo: 'vel:volar', valor: 60, fijar: true }] },
  'shrieking greaves': { mods: [{ objetivo: 'desventaja', texto: 'Salvaciones contra asustado' }] },
  ...Object.fromEntries(['air', 'earth', 'fire', 'water'].map((x): [string, Entrada] => [`ring of elemental command (${x})`, { 2024: { mods: [
    ventaja('Al atacar a elementales'), nota(ELEMENTALES), ...(x === 'water' ? [{ objetivo: 'vel:nadar', valor: 60, fijar: true } as Modificador] : []),
  ] } }])),
  'shard of the ise rune': { mods: [ventaja('Sigilo en la nieve')] },
  'claw of the wyrm rune': { mods: [nota('Resistencia al aliento de los dragones')] },
  'ventilating lungs': { mods: [nota('Respiras en cualquier sitio'), ventaja('Salvaciones contra gases y venenos inhalados')] },
  'watchful helm': { mods: [VISTA] },
  ...vestigio("danoth's visor", [VISTA, ventaja('Investigación que dependa de la vista')]),
  ...vestigio("infiltrator's key", [ventaja('Sigilo para moverte sin ruido'), ventaja('Abrir cerraduras')]),
  ...vestigio('verminshroud', [ventaja('Percepción que dependa del olfato'), nota('Inmune a las enfermedades')]),
  // Lo que se empuña
  'rod of alertness': { mods: [ventaja('Percepción', 'hab:percepcion'), ventaja('Iniciativa', 'iniciativa'), nota('Plantada y encendida: tú y tus aliados, +1 a la CA y a las salvaciones dentro de su luz brillante')] },
  'dragonstaff of ahghairon': { mods: [ventaja('Salvaciones contra los conjuros y el aliento de los dragones')] },
  ...Object.fromEntries(['chattering', 'ominous', 'pulverizing'].map((x): [string, Entrada] => [`${x} staff of skulls`, { mods: [INTIMIDA] }])),
  ...vestigio('will of the talon', resiste('ácido', 'frío', 'fuego', 'relámpago', 'veneno'), ['awakened', 'exalted']),
  // Armaduras y escudos
  "mariner's armor": { 2024: { mods: [{ objetivo: 'vel:nadar', texto: 'caminar' }] } },
  // «advantage on saving throws against the Frightful Presence and breath weapons of dragons»; en 2024, solo el aliento
  ...Object.fromEntries(['black', 'blue', 'brass', 'bronze', 'copper', 'gold', 'green', 'red', 'silver', 'white'].map((x): [string, Entrada] => [`${x} dragon scale mail`, {
    2014: { mods: [ventaja('Salvaciones contra el aliento y la Presencia aterradora de los dragones')] }, 2024: { mods: [ventaja('Salvaciones contra el aliento de los dragones')] },
  }])),
  'feywrought armor': { mods: [ventaja('Salvaciones contra hechizado')] },
  'gloomwrought armor': { mods: [ventaja('Salvaciones contra asustado')] },
  'zephyr armor': { mods: [ventaja('Acrobacias', 'hab:acrobacias'), ventaja('Salvaciones de DES', 'salv:des')] },
  'armor of invulnerability': { 2014: { mods: resiste(...FISICO.map((t) => `${t} de ataques no mágicos`)) }, 2024: { mods: resiste(...FISICO) } },
  'demon armor': { mods: [{ objetivo: 'ataque:desarmado', valor: 1 }, { objetivo: 'dano:desarmado', valor: 1 }, nota('Maldición: desventaja al atacar a demonios y en las salvaciones contra ellos')] },
  'shield of missile attraction': { mods: [nota('Resistencia al daño de las armas a distancia'), nota('Maldición: los ataques a distancia contra alguien a 10 pies van a ti')] },
  dragonguard: { mods: [ventaja('Salvaciones contra el aliento de los dragones')] },
  'mind carapace armor': { mods: [ventaja('Salvaciones de INT, SAB y CAR', 'salv:int', 'salv:sab', 'salv:car'), { objetivo: 'inmuneCondicion', texto: 'asustado' }] },
  'obsidian flint dragon plate': { mods: [...resiste('veneno'), ventaja('No quedar agarrado, o librarte')] },
  'scorpion armor': { mods: [{ objetivo: 'iniciativa', valor: 5 }, nota('Maldición: al ponértela o quitártela, salvación de Constitución CD 15 o 10d10 + 45 de veneno')] },
  // Armas
  blackrazor: { 2024: { mods: noPuede('hechizado', 'asustado') } },
  'greater silver sword': { mods: [ventaja('Salvaciones de INT, SAB y CAR', 'salv:int', 'salv:sab', 'salv:car')] },
  'sword of kas': { 2014: { extras: [CONTRA_KAS] }, 2024: { mods: resiste('necrótico'), extras: [CONTRA_KAS] } },
  'staff of striking': CARGAS_FUERZA,
  "devlin's staff of striking": CARGAS_FUERZA,
  'weapon of warning': { 2024: { mods: [ventaja('Iniciativa', 'iniciativa'), nota('Tus aliados a 30 pies también tienen ventaja en iniciativa')] } },
  'mage breaker': { efectos: [aviso('concentracion', 'Romper la concentración', 'dano', 'Si se estaba concentrando, tiene desventaja en esa salvación')] },
  bloodaxe: { mods: [nota('Al dejar a 0 PV a quien no sea constructo ni muerto viviente: 10 PV temporales')], extras: [{ dado: '1d6', tipo: 'necrótico', condicion: 'salvo a constructos y muertos vivientes' }] },
  'corpse slayer': { mods: [nota('El muerto viviente al que golpeas tiene desventaja contra la expulsión hasta tu próximo turno')], extras: [{ dado: '1d8', condicion: 'contra muertos vivientes' }] },
  lightbringer: { extras: [{ dado: '1d6', tipo: 'radiante', condicion: 'contra muertos vivientes, si brilla' }] },
  "woodcutter's axe": { extras: [{ dado: '2d6', tipo: 'cortante', condicion: 'contra plantas' }] },
  waythe: {
    extras: [{ dado: '2d6', tipo: 'cortante', condicion: 'contra gigantes' }],
    efectos: [{ id: 'magico-derriba', nombre: 'Derribar (solo gigantes)', disparo: 'impacto', tipo: 'condicion', condicion: 'Derribado', salvacion: { car: 'fue', cd: 15 } }],
  },
  'fane-eater': { efectos: [al20('2d8', 'necrótico', 'Te curas tanto como el daño necrótico que reciba')] },
  'vicious +1 weapon': { efectos: [al20('7', '')] },
  'javelin of backbiting': POR_LA_ESPALDA,
  'spear of backbiting': POR_LA_ESPALDA,
  'frost brand': { mods: resiste('fuego') },
  'berserker axe': { mods: [{ objetivo: 'pvNivel', valor: 1 }, SOLO_ESTA] },
  'sword of vengeance': { mods: [SOLO_ESTA, nota('Al recibir daño en combate: salvación de Sabiduría CD 15 o atacas a quien te lo hizo')] },
  'holy avenger': { mods: [MAGIA, nota('Tus aliados a 10 pies (30 con nivel 17 de paladín) también tienen esa ventaja')] },
  'giant slayer': {
    extras: [{ dado: '2d6', condicion: 'contra gigantes' }],
    efectos: [{ id: 'magico-derriba', nombre: 'Derribar (solo gigantes)', disparo: 'impacto', tipo: 'condicion', condicion: 'Derribado', salvacion: { car: 'fue', cd: 15 } }],
  },
  dragonlance: { extras: [{ dado: '3d6', tipo: 'fuerza', condicion: 'contra dragones' }] },
  'dwarven thrower': { 2014: { extras: [{ dado: '1d8', condicion: 'al lanzarlo' }] }, 2024: { extras: [{ dado: '1d8', tipo: 'fuerza', condicion: 'al lanzarlo' }] } },
  oathbow: { mods: [nota('Contra tu enemigo jurado: ventaja y sin cobertura parcial ni desventaja por distancia. Mientras viva, desventaja con otras armas')], extras: [{ dado: '3d6', tipo: 'perforante', condicion: 'contra tu enemigo jurado' }] },
  'mace of disruption': { efectos: [MAZA_DISRUPTIVA] },
  "saint markovia's thighbone": { efectos: [MAZA_DISRUPTIVA] },
  'sling of giant felling': { efectos: [deja('Derribar (solo gigantes)', 'con', 18, 'Derribado')] },
  'staff of the rooted hills': { efectos: [deja('Enredaderas espectrales', 'fue', 12, 'Apresado', { dura: 'inicioTuyo', descripcion: 'Solo la primera vez que aciertas con él en tu turno' })] },
  'ruinous flail': { mods: [nota('Hace el doble de daño a objetos y estructuras')], efectos: [deja('Ruina', 'con', 15, 'Envenenado', { dura: 60, repite: true, porTurno: { momento: 'inicio', formula: '2d4', tipoDano: 'necrotico' }, descripcion: 'Una vez hasta el amanecer. Mientras siga envenenado, 2d4 necrótico al empezar cada uno de sus turnos' })] },
  'baleful talon': { efectos: [salva('fulgor', 'Fulgor enfermizo (solo con un 19 o un 20)', 'impacto', 'con', 15, '', { formula: '6d6', etiqueta: 'necrótico', salvacion: { car: 'con', cd: 15, mitad: true }, descripcion: 'Si lo deja a 0 PV, se deshace en polvo' })] },
  'storm boomerang': { extras: [{ dado: '3d4', tipo: 'trueno', condicion: 'si está cargado' }], efectos: [deja('Aturdir (si está cargado)', 'con', 10, 'Aturdido', { dura: 'finSuyo' })] },
  'sword of zariel': {
    mods: [nota('Los infernales tienen desventaja al atacar dentro de su luz brillante')],
    extras: [{ dado: '2d8', tipo: 'radiante', condicion: 'con una mano' }, { dado: '3d10', tipo: 'radiante', condicion: 'con las dos manos' }],
    efectos: [deja('Resplandor abrasador (solo malvados)', 'con', 17, 'Cegado', { dura: 'finSuyo' })],
  },
  'mind lash': { efectos: [salva('mente', 'Azote mental (solo en manos de un azotamentes)', 'dano', 'sab', 15, 'desventaja en salvaciones de INT, SAB y CAR durante 1 minuto; repite al acabar cada turno')] },
  orcsplitter: { efectos: [salva('orcos', 'Partir orcos (solo orcos)', 'critico', 'con', 17, 'cae a 0 PV')] },
  'stonemaker war pick': { efectos: [deja('Petrificar (menos de 100 PV)', 'con', 15, 'Petrificado', { disparo: 'critico', dura: 8 * 3600, descripcion: 'Gasta una de sus 1d6 + 1 cargas' })] },
  'adze of annam': { mods: [nota('Hace el doble de daño a objetos y estructuras')], extras: [{ dado: '3d12', tipo: 'fuerza' }] },
  'blade of avernus': { efectos: [SIN_CABEZA] },
  'snicker-snack': { efectos: [SIN_CABEZA] },
  tearulai: { efectos: [al20('14', 'cortante', 'Tira otro d20: con un 20, le cortas un miembro')] },
  'flail of tiamat': { extras: ['ácido', 'frío', 'fuego', 'relámpago', 'veneno'].map((tipo) => ({ dado: '5d4', tipo, condicion: 'elige uno de los cinco' })) },
  'grovelthrash (dormant)': { mods: [MENTIRA], extras: [GROVELTHRASH] },
  'grovelthrash (awakened)': { mods: [MENTIRA], extras: [GROVELTHRASH] },
  'grovelthrash (exalted)': { mods: [MENTIRA], extras: [GROVELTHRASH, { dado: '2d6', tipo: 'contundente', condicion: 'con menos de la mitad de tus PV' }] },
  "gurt's greataxe": { extras: [{ dado: '2d12', tipo: 'cortante', condicion: 'contra humanos' }] },
  'rakdos riteknife': { extras: [1, 2, 3, 4, 5].map(() => ({ dado: '1d4', tipo: 'necrótico', condicion: 'por un alma encerrada' })) },
  'staff of the forgotten one': { extras: [{ dado: '3d6', tipo: 'necrótico' }] },
  'thunderous greatclub': { mods: [nota('A los objetos que nadie lleva les hace 3d8 de trueno más')], extras: [{ dado: '1d8', tipo: 'trueno' }] },
  // Los cinco de Acquisitions Incorporated dan su bono a UNA salvación; el importador lo leyó como a todas (LEIDO_DE_MAS)
  ...Object.fromEntries(Object.entries(UNA_SALVACION).map(([n, k]): [string, Entrada] => [n, { mods: [{ objetivo: `salv:${k}`, valor: 1 }] }])),
  'armor of safeguarding': { mods: [{ objetivo: 'pvMax', valor: 10 }, { objetivo: 'pvNivel', valor: 1 }] },
  "tloques' berserker battleaxe": { mods: [{ objetivo: 'pvNivel', valor: 1 }] },
  'eyes of deceit': { mods: [{ objetivo: 'hab:engano', valor: 5 }] },
  'ring of candor': { mods: [{ objetivo: 'hab:perspicacia', valor: 5 }] },
  "wayfarer's boots": { mods: [{ objetivo: 'vel:caminar', valor: 10 }] },
  'orb of skoraeus': { mods: [{ objetivo: 'salv:concentracion', valor: 2 }] },
  'shield of the tortoise': { mods: [{ objetivo: 'velocidadMitad', valor: 1 }, nota('Maldición: en la iniciativa tu d20 cuenta como un 1')] },
  'staff of the lost': { mods: [{ objetivo: 'desventaja', texto: 'Supervivencia para orientarte' }] },
  ...Object.fromEntries([1, 2, 3].map((n): [string, Entrada] => [`+${n} dragonhide belt`, { mods: [nota(`+${n} a la CD de tus rasgos de ki`)] }])),
  // Munición (municion.ts): se carga y cada disparo gasta una
  'walloping ammunition': { efectos: [deja('Derribar', 'fue', 10, 'Derribado')] },
  'goading ammunition': { efectos: [salva('provoca', 'Provocar', 'dano', 'car', 13, 'sin reacciones hasta el inicio de su próximo turno')] },
  'dispelling ammunition': { efectos: [aviso('disipa', 'Disipar', 'dano', 'Acaba en él todo conjuro en curso de nivel 3 o menos')] },
  'dried leech': { efectos: [aviso('sanguijuela', 'Sanguijuela', 'impacto', '1d4 perforante al empezar cada turno suyo, hasta hacerle 10 o que alguien se la quite con una acción')] },
  'bloodseeker ammunition': { mods: [nota('Ventaja contra quien no tenga todos sus PV')] },
  'winged ammunition': { mods: [nota('Ignora la cobertura media y de tres cuartos, y sin desventaja a distancia larga')] },
  'ammunition of slaying': MATADORA,
  'arrow of slaying': MATADORA,
  // Defensas y sentidos que el importador no separó
  'shield of the hidden lord': { mods: resiste('fuego') },
  "stonebreaker's breastplate": { mods: noPuede('derribado') },
  'periapt of proof against poison': { mods: noPuede('envenenado') },
  "harkon's bite": { mods: [{ objetivo: 'pruebas:todas', valor: 1 }] },
  ironfang: { mods: [{ objetivo: 'sentido:temblor', valor: 60 }] },
  'eye of vecna': { 2014: { mods: [nota('Visión verdadera (el manual no dice hasta dónde)')] } },
  ...Object.fromEntries(['black', 'blue', 'green', 'red', 'white'].map((x): [string, Entrada] => [`${x} dragon mask`, { mods: [ventaja(`Carisma con los dragones ${{ black: 'negros', blue: 'azules', green: 'verdes', red: 'rojos', white: 'blancos' }[x]}`)] }])),
  ...Object.fromEntries(['air', 'earth', 'fire', 'water'].map((x): [string, Entrada] => [`ring of ${x} elemental command`, { mods: [ventaja('Al atacar a los elementales de su plano'), nota('Los elementales de su plano te atacan con desventaja')] }])),
  hazirawn: { efectos: [aviso('herida', 'No puede recuperar PV', 'impacto', 'Durante 1 minuto. Al final de cada turno suyo salva Constitución CD 15 para acabarlo')] },
  'mace of smiting': { mods: [nota('Contra constructos, su bono es +3')], efectos: [al20('7', 'contundente', '14 si es un constructo; si le quedan 25 PV o menos, queda destruido')] },
  'nine lives stealer': { efectos: [salva('vidas', 'Robar la vida (menos de 100 PV)', 'critico', 'con', 15, 'muere, y la espada gasta una carga', { descripcion: 'No afecta a constructos ni a muertos vivientes' })] },
  'sword of life stealing': {
    2014: { efectos: [al20('10', 'necrótico', 'Ganas 10 PV temporales. No afecta a constructos ni a muertos vivientes')] },
    2024: { efectos: [al20('15', 'necrótico', 'Ganas otros tantos PV temporales. No afecta a constructos ni a muertos vivientes')] },
  },
  'sword of sharpness': {
    2014: { efectos: [al20('14', 'cortante', 'Tira otro d20: con un 20, le cortas un miembro')] },
    2024: { efectos: [al20('14', 'cortante', 'Y gana un nivel de agotamiento')] },
  },
  'sword of wounding': {
    2014: { efectos: [aviso('herida', 'Herir', 'impacto', 'Una vez por turno: 1d4 necrótico al empezar cada turno suyo; después salva Constitución CD 15 para acabarlo. Lo que pierde solo se recupera descansando')] },
    2024: { extras: [{ dado: '2d6', tipo: 'necrótico' }], efectos: [salva('herida', 'Herida que no cierra', 'impacto', 'con', 15, 'no puede recuperar PV durante 1 hora; repite al acabar cada turno')] },
  },
  'vicious weapon': { 2014: { efectos: [al20('7', '')] } },
  'vorpal sword': {
    2014: { mods: [nota('Ignora la resistencia al daño cortante')], efectos: [SIN_CABEZA] },
    2024: { mods: [nota('Ignora la resistencia al daño cortante')], efectos: [{ ...al20('30', 'cortante', 'Con un 20 le corta la cabeza. Este daño es para quien no la tiene o es inmune'), nombre: 'Si no pierde la cabeza' }] },
  },
  ...Object.fromEntries(['slumbering', 'stirring', 'wakened', 'ascendant'].map((x) => [`${x} dragon's wrath weapon`, { efectos: [aviso('20', 'Al sacar un 20', 'critico', 'Quien elijas a 5 pies del objetivo recibe 5 de daño del tipo del aliento')] }])),
};

const clave = (s: string) => s.trim().toLowerCase().replace(/[’`]/g, "'");

/**
 * Los que se hacen sobre un arma o armadura cualquiera y cambian de nombre al elegirla (objetosMagicos.ts, `forma` del
 * compendio): «Berserker Battleaxe», «Greatsword of Sharpness», «Elven Chain Shirt». [antes, después, nombre original].
 * Va por el nombre y no por un campo nuevo para que valga también con los que ya tienen los personajes.
 */
const SOBRE_BASE: readonly (readonly [string, string, string])[] = ([
  ["ascendant dragon's wrath ", '', "ascendant dragon's wrath weapon"], ['berserker ', '', 'berserker axe'], ['corpse slayer ', '', 'corpse slayer'],
  ['demon ', '', 'demon armor'], ['dragonlance ', '', 'dragonlance'], ['elven ', '', 'elven chain'], ['feywrought ', '', 'feywrought armor'],
  ['frost brand ', '', 'frost brand'], ['giant slayer ', '', 'giant slayer'], ['gloomwrought ', '', 'gloomwrought armor'],
  ['holy avenger ', '', 'holy avenger'], ["mariner's ", '', "mariner's armor"], ['mind carapace ', '', 'mind carapace armor'],
  ['walloping ', '', 'walloping ammunition'], ['goading ', '', 'goading ammunition'], ['dispelling ', '', 'dispelling ammunition'], ['dried leech ', '', 'dried leech'],
  ['bloodseeker ', '', 'bloodseeker ammunition'], ['winged ', '', 'winged ammunition'], ['', ' of slaying', 'ammunition of slaying'], ['', ' of safeguarding', 'armor of safeguarding'],
  ['nine lives stealer ', '', 'nine lives stealer'], ['oath ', '', 'oathbow'], ["slumbering dragon's wrath ", '', "slumbering dragon's wrath weapon"],
  ["stirring dragon's wrath ", '', "stirring dragon's wrath weapon"], ['', ' of life stealing', 'sword of life stealing'],
  ['', ' of sharpness', 'sword of sharpness'], ['', ' of vengeance', 'sword of vengeance'], ['', ' of wounding', 'sword of wounding'],
  ['vicious +1 ', '', 'vicious +1 weapon'], ['vicious ', '', 'vicious weapon'], ['vorpal ', '', 'vorpal sword'],
  ["wakened dragon's wrath ", '', "wakened dragon's wrath weapon"], ['', ' of warning', 'weapon of warning'], ['zephyr ', '', 'zephyr armor'],
] as const).slice().sort((a, b) => b[0].length + b[1].length - a[0].length - a[1].length);

/** Las armas y armaduras sobre las que se hacen (las `bases` del compendio): así «Oil of Sharpness» no pasa por una espada. */
const BASES = new Set(('battleaxe|blowgun|breastplate|chain mail|chain shirt|club|dagger|dart|flail|glaive|greataxe|greatclub|greatsword|halberd|'
  + 'half plate armor|hand crossbow|handaxe|heavy crossbow|hide armor|javelin|lance|leather armor|light crossbow|light hammer|longbow|longsword|'
  + 'mace|maul|morningstar|musket|net|padded armor|pike|pistol|plate armor|quarterstaff|rapier|ring mail|scale mail|scimitar|shortbow|shortsword|'
  + 'arrow|arrows|bolt|crossbow bolt|needle|blowgun needle|sling bullet|sickle|sling|spear|splint armor|staff|studded leather armor|trident|war pick|warhammer|whip|wooden staff').split('|'));

/** Su nombre del compendio, en minúsculas: «Berserker Battleaxe» → «berserker axe». El suyo si no se hizo sobre una base. */
export function nombreOriginal(nombre: string): string {
  const n = clave(nombre);
  if (Object.hasOwn(TABLA, n)) return n;
  const f = SOBRE_BASE.find(([a, d]) => n.startsWith(a) && n.endsWith(d) && BASES.has(n.slice(a.length, n.length - d.length)));
  return f ? f[2] : n;
}

const de = (o: ObjetoLeido): Pasiva | null => {
  const n = nombreOriginal(o.nombre ?? ''), x = Object.hasOwn(TABLA, n) ? TABLA[n] : null;
  return !x ? null : '2014' in x || '2024' in x ? (x as Partial<Record<Edicion, Pasiva>>)[o.edicion ?? '2014'] ?? null : (x as Pasiva);
};
export const NOMBRES = Object.keys(TABLA);

/** «Velocidad de volar igual a la de caminar»: hasta el 2026-12-25 el importador lo dejaba como una nota que no hacía nada. */
const VELOCIDAD = /^velocidad de (volar|vuelo|trepar|nadar|nado|excavar) igual a la de caminar$/i;
const alDia = (m: Modificador): Modificador => {
  const v = m.objetivo === 'nota' ? VELOCIDAD.exec(m.texto ?? '')?.[1].toLowerCase() : undefined;
  return v ? { objetivo: `vel:${v === 'vuelo' ? 'volar' : v === 'nado' ? 'nadar' : v}` as Modificador['objetivo'], texto: 'caminar' } : m;
};
/** Lo que el importador leyó de más: las salvaciones de UNA_SALVACION, Orcsplitter («can't be frightened while you're not incapacitated») y el fuego de la maza antes de exaltarse. */
const LEIDO_DE_MAS: Record<string, [Modificador['objetivo'], string]> = { orcsplitter: ['inmuneCondicion', 'incapacitado'], 'mace of the black crown (awakened)': ['resistencia', 'fuego'],
  ...Object.fromEntries(Object.keys(UNA_SALVACION).map((n): [string, [Modificador['objetivo'], string]] => [n, ['salv:todas', '']])) };
const sobra = (o: ObjetoLeido, m: Modificador) => { const k = clave(o.nombre ?? ''), x = Object.hasOwn(LEIDO_DE_MAS, k) ? LEIDO_DE_MAS[k] : null; return !!x && m.objetivo === x[0] && (m.texto ?? '') === x[1]; };
const esLoMismo = (a: Modificador, b: Modificador) => a.objetivo === b.objetivo && (!['nota', 'ventaja', 'resistencia', 'inmunidad', 'inmuneCondicion'].includes(a.objetivo) || (a.texto ?? '').toLowerCase() === (b.texto ?? '').toLowerCase());

/** Sus modificadores, con los que le faltan. */
export function modsDeObjeto(o: ObjetoLeido): Modificador[] {
  const suyos = (o.modificadores ?? []).filter((m) => !sobra(o, m)).map(alDia);
  return [...suyos, ...(de(o)?.mods ?? []).filter((m) => !suyos.some((x) => esLoMismo(x, m)))];
}

/** El objeto con todo lo que hace siempre: lo suyo y lo que dice su nombre. El mismo si no hay nada que añadir. */
export function conPasivas<T extends ObjetoLeido>(o: T): T {
  const x = de(o), mods = modsDeObjeto(o);
  if (!x && mods.length === (o.modificadores?.length ?? 0) && mods.every((m, i) => m === o.modificadores?.[i])) return o;
  const extras = (x?.extras ?? []).filter((d) => !o.danosExtra?.some((y) => y.dado === d.dado && y.condicion === d.condicion));
  const efectos = o.efectosAtaque?.length ? [] : (x?.efectos ?? []).map((ef) => (ef.etiqueta === '' ? { ...ef, etiqueta: o.tipoDano ?? '' } : ef));
  return {
    ...o, ...(mods.length ? { modificadores: mods } : {}),
    ...(extras.length ? { danosExtra: [...(o.danosExtra ?? []), ...extras] } : {}), ...(efectos.length ? { efectosAtaque: efectos } : {}),
  };
}

/** Con esta arma encima, los ataques con cualquier otra van con desventaja (las dos hachas y espadas malditas). */
export const pideSoloEsta = (o: Pick<Objeto, 'nombre'>) => /^(?:berserker axe|sword of vengeance|(?:javelin|spear) of backbiting)$/.test(nombreOriginal(o.nombre));

/** Las armas que enseña llevar un objeto puesto: «you have proficiency with the longbow and shortbow», «…with greatswords». */
const ENSENA: Record<string, string[]> = { 'bracers of archery': ['longbow', 'shortbow'], 'snicker-snack': ['greatsword'] };
export function conArmasDeObjeto(c: CompetenciasEquipo, activos: readonly Objeto[]): CompetenciasEquipo {
  const mas = activos.flatMap((o) => ENSENA[nombreOriginal(o.nombre)] ?? []);
  return c.armas && mas.length ? { ...c, armas: [...new Set([...c.armas, ...mas])] } : c;
}
/** «If you are proficient with shortswords or longswords, you are proficient with the sun blade»; el Storm Boomerang, con la jabalina. */
const VALE_OTRA: Record<string, string[]> = {
  ...Object.fromEntries(['sun blade', 'dawnbringer', 'sunsword'].map((x) => [x, ['Shortsword', 'Longsword']])), 'storm boomerang': ['Javelin'],
};
export const competentePorObjeto = (c: CompetenciasEquipo, o: Objeto): boolean =>
  !!VALE_OTRA[nombreOriginal(o.nombre)]?.some((armaBase) => competenteConArma(c, { nombre: armaBase, armaBase }));
/** Snicker-Snack ataca y hace daño con Carisma. */
export const usaCarisma = (o: Pick<Objeto, 'nombre'>) => nombreOriginal(o.nombre) === 'snicker-snack';
/** Demon Armor: sus guanteletes hacen 1d8 cortante al golpear desarmado (desarmado.ts). */
export const esArmaduraDemonio = (o: Pick<Objeto, 'nombre'>) => nombreOriginal(o.nombre) === 'demon armor';
/** Gloves of Thievery: +5 también al forzar cerraduras (pedidas.ts). */
export const esGuantesLadron = (o: Pick<Objeto, 'nombre'>) => nombreOriginal(o.nombre) === 'gloves of thievery';

/** «Any critical hit against you becomes a normal hit»: la armadura de adamantina. */
export const quitaCriticos = (o: Pick<Objeto, 'nombre' | 'tipo'>) => o.tipo === 'armadura' && /^(?:adamantine |armadura de adamantina|.* de adamantina$)/.test(clave(o.nombre));

/**
 * «If the armor normally imposes disadvantage on Dexterity (Stealth) checks or has a Strength requirement, the mithral version of
 * the armor doesn't»: los datos de la armadura, ya sin eso si es de mithral.
 */
export const datosArmadura = (o: Partial<Pick<Objeto, 'nombre' | 'armadura'>> | undefined): Objeto['armadura'] =>
  (o?.armadura && /\bmith?r[ai]l\b/.test(clave(o.nombre ?? '')) ? { ...o.armadura, fueMin: undefined, sigiloDesventaja: undefined } : o?.armadura);

/** [5e] Arrow-Catching Shield: su bono mágico es «+2 bonus to AC against ranged attacks», no a la CA de siempre. */
export const soloADistancia = (o: Pick<Objeto, 'nombre'>) => clave(o.nombre) === 'arrow-catching shield';

/** «You are considered proficient with this armor even if you lack proficiency with medium armor». */
export const vaSinCompetencia = (o: Pick<Objeto, 'nombre'> | undefined) => !!o && nombreOriginal(o.nombre) === 'elven chain';

/** «Whenever you roll a Hit Die to regain hit points, double the number of hit points it restores». */
export const esCierraHeridas = (o: Pick<Objeto, 'nombre'>) => clave(o.nombre) === 'periapt of wound closure';

export const DESPLAZAMIENTO = 'Cloak of Displacement';
export const esDesplazamiento = (o: Pick<Objeto, 'nombre'>) => clave(o.nombre) === 'cloak of displacement';
/** El efecto que la apaga cuando quien la lleva recibe daño, hasta el principio de su próximo turno. */
export const idApagada = (pjId: string) => `ef-desplazamiento-${pjId}`;
