// Decisiones encadenadas de clase y subclase: lo que el compendio solo trae como texto de un rasgo y, sin embargo,
// obliga a elegir (el espíritu totémico, el entorno de la tormenta, la presa del cazador) y el Experto, que depende
// de las competencias que ya se tengan. Cada decisión recuerda qué rasgo la origina (`origen`) y a la ficha solo
// llega la opción elegida, nunca el menú entero. Las que continúan una anterior («Alma de la tormenta» sigue al
// entorno elegido) se resuelven solas. Puro.
//
// Lo que NO está aquí, porque los datos no lo estructuran y habría que inventarlo: elecciones que se hacen en cada
// descanso o en cada uso (Rage of the Wilds, Power of the Wilds) y los
// idiomas/herramientas elegibles (la ficha no los modela).

import { ARMAS, NOMBRE_HAB } from './catalogo';
import type { EleccionClase, EntradaClase, OpcionClase, SubclaseCompendio } from './compendio';
import type { Edicion } from './ediciones';
import { slug } from './subclases';
import type { ArmaRasgo, EfectoAtaque, Habilidad, HabilidadPj, MecanicaRasgo, Modificador, Personaje } from './tipos';

/** Una elección que el compendio esconde en el texto de un rasgo de subclase. */
export interface ReglaTexto {
  version: Edicion;
  /** Id de la subclase. */
  sub: string;
  /** Nombre del rasgo (en inglés, como el compendio) y nivel de clase en que se gana. */
  rasgo: string;
  nivel: number;
  /** Cómo se llama la decisión para el jugador. */
  titulo: string;
  /** Los nombres de las opciones tal y como abren su párrafo («Bear.»). */
  opciones: string[];
  /** Si la opción no se elige sino que continúa la de otro rasgo: «Raging Storm» sigue al entorno del nivel 3. */
  sigue?: { rasgo: string; nivel: number };
  /**
   * El rasgo en el que venía la elección antes de que el compendio separase los rasgos de dentro (el espíritu
   * totémico iba en «Path of the Totem Warrior»): las fichas de entonces la tienen con ese origen.
   */
  antes?: string;
  /**
   * Opciones escritas aquí, cuando el texto del rasgo no las trae en párrafos («Black. …») sino en una tabla o una
   * frase («Choose one of those types: Acid, Cold…»): su texto, lo que cambian en la hoja y un color para la carta.
   * Con ellas, `opciones` son sus nombres.
   */
  fijas?: OpcionFija[];
  /** Decide qué conjuros se tienen o se pueden elegir (eleccionConjuros.ts): el creador la pide en Conjuros, no en Clase. */
  enConjuros?: true;
  /** Se puede cambiar por otra tras un descanso largo, desde la ficha. */
  cambia?: 'descanso-largo';
  /** Una regla opcional del manual (Tasha): se ofrece, pero el nivel se puede cerrar sin ella. */
  opcional?: true;
  /** El nivel en que el compendio pone el rasgo, si la elección se repite después («at 3rd level and again at 10th level»). */
  nivelRasgo?: number;
}

export interface OpcionFija {
  nombre: string;
  /** Su texto; sin él, el del compendio: su párrafo en el rasgo o el rasgo del mismo nombre y nivel (Armorer 2024). */
  descripcion?: string;
  modificadores?: Modificador[];
  /** Color de la carta (el del dragón). */
  color?: string;
  /** Lo que hace sola la opción elegida (la Afinidad elemental suma CAR al daño de su tipo): mecanicasRasgo.ts. */
  mecanicas?: MecanicaRasgo[];
  /**
   * Lo que hace la opción no va en la ficha del personaje sino en la de su compañero, al añadirlo al bestiario (las
   * modificaciones del compañero reanimado: companeroReanimado.ts).
   */
  enCompanero?: boolean;
  /** Es de Tasha, aunque la clase sea del manual básico: su libro en la carta. */
  deTasha?: true;
  /** Rasgos de este nivel que no se ganan al elegirla: la variante de Tasha y el rasgo al que sustituye se excluyen. */
  sinRasgos?: string[];
  /** A la ficha no va una opción aparte: basta con su rasgo, que ya llega con el nivel (Favored Foe). */
  soloRasgo?: true;
}

/** Afinidad elemental: CAR a una tirada de daño de ese tipo al lanzar un conjuro. */
const afinidad = (dano: string): MecanicaRasgo[] => [{ tipo: 'disparador', evento: 'dano-conjuro', si: { tiposDano: [dano] }, efecto: 'sumar', cantidad: { mod: 'car' } }];

/** Los cinco daños de los dragones cromáticos con su color de carta. */
const DANOS_DRAGON: [string, string, string][] = [['Ácido', 'ácido', '#5f8a3a'], ['Frío', 'frío', '#8fb8d8'], ['Fuego', 'fuego', '#c4532d'], ['Relámpago', 'relámpago', '#4a6fc4'], ['Veneno', 'veneno', '#4f9a5b']];

/** Los diez dragones del linaje dracónico de 2014: nombre, daño y color. */
const DRAGONES: [string, string, string][] = [
  ['Negro', 'ácido', '#2b2b2b'], ['Azul', 'relámpago', '#3c64b4'], ['Latón', 'fuego', '#c9a34a'], ['Bronce', 'relámpago', '#a8743a'], ['Cobre', 'ácido', '#b8673c'],
  ['Oro', 'fuego', '#e2b53b'], ['Verde', 'veneno', '#3f8a4a'], ['Rojo', 'fuego', '#b8322a'], ['Plata', 'frío', '#b8bec6'], ['Blanco', 'frío', '#e8edf0'],
];

const ANTEPASADO: OpcionFija[] = DRAGONES.map(([n, d, color]) => ({
  nombre: `Dragón ${n.toLowerCase()} (${d})`, color,
  descripcion: `Tu antepasado es un dragón ${n.toLowerCase()}: tu daño dracónico es de ${d}. Hablas, lees y escribes dracónico, y en las pruebas de Carisma para tratar con dragones duplicas tu bonificador por competencia.`,
}));
const AFINIDAD_2014: OpcionFija[] = DRAGONES.map(([n, d, color]) => ({
  nombre: `Dragón ${n.toLowerCase()} (${d})`, color, mecanicas: afinidad(d),
  descripcion: `Al lanzar un conjuro que hace daño de ${d}, sumas tu modificador de Carisma a una tirada de daño. Además, puedes gastar 1 punto de hechicería para tener resistencia al ${d} durante 1 hora.`,
}));


// Armorer: el modelo de la armadura arcana trae su arma especial, que puede usar INT en lugar de FUE o DES. En 2014
// las opciones son párrafos del rasgo; en 2024, rasgos aparte del mismo nivel (su texto sale de ahí)
const EN_ARMADURA = 'Con la armadura arcana puesta';
const PULSO: EfectoAtaque = { id: 'pulso', nombre: 'Pulso de distracción', disparo: 'impacto', tipo: 'otro', descripcion: 'El objetivo tiene desventaja en los ataques contra quien no seas tú hasta el inicio de tu próximo turno' };
const DESCARGA: EfectoAtaque = { id: 'descarga', nombre: 'Descarga extra (una vez por turno)', disparo: 'impacto', tipo: 'dano', formula: '1d6', etiqueta: 'relámpago' };
const SIGILOSO: Modificador[] = [{ objetivo: 'vel:caminar', valor: 5 }, { objetivo: 'ventaja', texto: 'pruebas de Sigilo', aplicaA: ['hab:sigilo'] }];
const lanzador = (dadoDesde?: ArmaRasgo['dadoDesde']): MecanicaRasgo[] => [{
  tipo: 'arma', id: 'lanzador', nombre: 'Lanzador de relámpagos', dado: '1d6', ...(dadoDesde ? { dadoDesde } : {}), dano: 'relámpago', cars: ['des', 'int'], distancia: true, rango: '90/300 pies', requisito: EN_ARMADURA, efectos: [DESCARGA],
}];
const ARMORER_2014: OpcionFija[] = [
  { nombre: 'Guardian', mecanicas: [{ tipo: 'arma', id: 'guanteletes', nombre: 'Guanteletes de trueno', dado: '1d8', dano: 'trueno', cars: ['fue', 'int'], requisito: `${EN_ARMADURA}, con la mano vacía`, efectos: [PULSO] }] },
  { nombre: 'Infiltrator', modificadores: SIGILOSO, mecanicas: lanzador() },
];
const ARMORER_2024: OpcionFija[] = [
  { nombre: 'Dreadnaught', mecanicas: [{ tipo: 'arma', id: 'demoledor', nombre: 'Demoledor de fuerza', dado: '1d10', dadoDesde: [{ nivel: 15, dado: '2d6' }], dano: 'fuerza', cars: ['fue', 'int'], alcance: 10, requisito: EN_ARMADURA, efectos: [{ id: 'empuje', nombre: 'Empujar 10 pies', disparo: 'impacto', tipo: 'otro', descripcion: 'Si el objetivo es al menos un tamaño menor que tú, puedes empujarlo hasta 10 pies (o atraerlo: muévelo a mano)', empuje: { pies: 10 } }] }] },
  { nombre: 'Guardian', mecanicas: [{ tipo: 'arma', id: 'pulso', nombre: 'Pulso de trueno', dado: '1d8', dadoDesde: [{ nivel: 15, dado: '1d10' }], dano: 'trueno', cars: ['fue', 'int'], requisito: EN_ARMADURA, efectos: [PULSO] }] },
  { nombre: 'Infiltrator', modificadores: SIGILOSO, mecanicas: lanzador([{ nivel: 15, dado: '2d6' }]) },
];

// Rasgos de CLASE de 2024 que se eligen una vez (A2.12): la regla va con el id de la clase en `sub` (`subDeClase`).
// Lanzamiento potente suma SAB al daño de los trucos de la clase, como el de las subclases de 2014; lo demás va en texto
// (la app no distingue armas por competencia: Protector y Guardián solo lo dicen)
const POTENTE: MecanicaRasgo[] = [{ tipo: 'disparador', evento: 'dano-conjuro', si: { soloTrucos: true }, efecto: 'sumar', cantidad: { mod: 'sab' } }];
const conPotente = (otra: string): OpcionFija[] => [{ nombre: otra }, { nombre: 'Potent Spellcasting', mecanicas: POTENTE }];

// C-3.2: competencias con armas y herramientas que se eligen. Cada opción lleva su nota «Competencia con …», que es lo
// que lee la hoja (competenciasEquipo.ts)
type Arma = (typeof ARMAS)[number];
const compCon = (nombre: string): Modificador => ({ objetivo: 'nota', texto: `Competencia con ${nombre.toLowerCase()}` });
const opcionArma = (texto: (a: Arma) => string, extra: Modificador[] = []) => (a: Arma): OpcionFija =>
  ({ nombre: a.nombre, descripcion: texto(a), modificadores: [compCon(a.nombre), ...extra] });
const props = (a: Arma) => new Set<string>(a.propiedades);

// Kensei (XGE): armas sencillas o marciales sin las propiedades pesada ni especial (y el arco largo); a nivel 3, una
// cuerpo a cuerpo y otra a distancia; a 6, 11 y 17, otra de cualquiera de los dos tipos
const valeKensei = (a: Arma) => !props(a).has('especial') && (!props(a).has('pesada') || a.ingles === 'Longbow');
const textoKensei = (a: Arma) => `${a.nombre} (${a.ingles}) es un arma kensei: tienes competencia con ella y para ti es un arma de monje.`;
const KENSEI_CAC = ARMAS.filter((a) => !a.distancia && valeKensei(a)).map(opcionArma(textoKensei));
const KENSEI_DIST = ARMAS.filter((a) => a.distancia && valeKensei(a)).map(opcionArma(textoKensei));
// Su prefijo de `compendioId` (ORIGEN_KENSEI) lo leen las armas de monje (armasMonje.ts)
const KENSEI_ID = 'subclase:monk-kensei-xge';

// Bladesinging (2014): un tipo de arma cuerpo a cuerpo a una mano; con él, también Interpretación
const HOJA_2014 = ARMAS.filter((a) => !a.distancia && !props(a).has('dosManos'))
  .map(opcionArma((a) => `Tienes competencia con ${a.nombre.toLowerCase()} (${a.ingles}), armadura ligera e Interpretación.`, [{ objetivo: 'compHab', texto: 'interpretacion' }]));
// Bladesinger (2024): una habilidad de cuatro
const HOJA_2024: OpcionFija[] = (['acrobacias', 'atletismo', 'interpretacion', 'persuasion'] as Habilidad[])
  .map((h) => ({ nombre: NOMBRE_HAB[h], descripcion: `Ganas competencia en ${NOMBRE_HAB[h]}.`, modificadores: [{ objetivo: 'compHab', texto: h }] }));

/** [5e] Las 17 herramientas de artesano del manual, en inglés y en español. */
export const HERRAMIENTAS_ARTESANO: [string, string][] = [
  ["Alchemist's Supplies", 'Útiles de alquimista'], ["Brewer's Supplies", 'Útiles de cervecero'], ["Calligrapher's Supplies", 'Útiles de calígrafo'],
  ["Carpenter's Tools", 'Herramientas de carpintero'], ["Cartographer's Tools", 'Herramientas de cartógrafo'], ["Cobbler's Tools", 'Herramientas de zapatero'],
  ["Cook's Utensils", 'Utensilios de cocinero'], ["Glassblower's Tools", 'Herramientas de soplador de vidrio'], ["Jeweler's Tools", 'Herramientas de joyero'],
  ["Leatherworker's Tools", 'Herramientas de peletero'], ["Mason's Tools", 'Herramientas de albañil'], ["Painter's Supplies", 'Útiles de pintor'],
  ["Potter's Tools", 'Herramientas de alfarero'], ["Smith's Tools", 'Herramientas de herrero'], ["Tinker's Tools", 'Herramientas de manitas'],
  ["Weaver's Tools", 'Herramientas de tejedor'], ["Woodcarver's Tools", 'Herramientas de tallador'],
];
/** Opción de los artífices para cuando no tenían ya la herramienta que da la subclase: no ganan otra. */
export const SIN_OTRA = 'No la tenía';
/**
 * Artífices: dan unas herramientas fijas y, solo si ya se tenían, otras de artesano a elegir. La primera carta es para
 * cuando no se tenían. (Alquimista y Cartógrafo de 2024 dan dos si ya se tenían las dos: se elige una y la otra, a mano.)
 */
const artesano = (fijas: string): OpcionFija[] => [
  { nombre: SIN_OTRA, descripcion: `No tenías ya competencia con ${fijas}: no ganas ninguna otra.` },
  ...HERRAMIENTAS_ARTESANO.map(([en, es]) => ({ nombre: es, descripcion: `Ya tenías competencia con ${fijas}: en su lugar ganas competencia con ${es.toLowerCase()} (${en}).`, modificadores: [compCon(es)] })),
];
const TITULO_ARTESANO = 'Herramientas de artesano extra';
// Way of the Brush (Kensei): útiles de calígrafo o de pintor
const PINCEL: OpcionFija[] = [["Calligrapher's Supplies", 'Útiles de calígrafo'], ["Painter's Supplies", 'Útiles de pintor']]
  .map(([en, es]) => ({ nombre: es, descripcion: `Ganas competencia con ${es.toLowerCase()} (${en}).`, modificadores: [compCon(es)] }));

// Reanimador (2024): las modificaciones del compañero reanimado se eligen al crearlo (una a nivel 5, dos a nivel 9 con
// tres opciones más). Arcane Conduit da INT al daño de los conjuros de evocación o nigromancia; lo demás cambia la
// ficha del compañero al añadirlo al bestiario (companeroReanimado.ts)
const CONDUCTO: OpcionFija = {
  nombre: 'Arcane Conduit',
  descripcion: 'Puedes lanzar conjuros como si estuvieras en el espacio del compañero, con tus propios sentidos. Una vez por turno, al lanzar un conjuro de artífice de evocación o nigromancia que haga daño con el compañero a 120 pies, sumas tu INT a una tirada de daño.',
  mecanicas: [{ tipo: 'disparador', evento: 'dano-conjuro', si: { escuelas: ['Evocación', 'Nigromancia'] }, efecto: 'sumar', cantidad: { mod: 'int' } }],
};
const FEROCIDAD: OpcionFija = { nombre: 'Ferocity', descripcion: 'El dado de daño del Dreadful Swipe del compañero pasa a 1d6.', enCompanero: true };
const REANIMADOR = 'subclase:artificer-reanimator-2024-rhw';
// Las tres de Macabre Modifications, con su texto: en Refined Reanimation (15) no vienen en párrafos
const HINCHADO: OpcionFija = { nombre: 'Bloated', enCompanero: true, descripcion: 'El compañero pasa a ser Grande. Cuando impacta a una criatura Grande o menor con su Dreadful Swipe, la empuja hasta 10 pies. Además, sumas tu INT al daño de su Death Burst.' };
const DESCARNADO: OpcionFija = { nombre: 'Gaunt', enCompanero: true, descripcion: 'Su velocidad pasa a 45 pies y gana velocidad de trepar igual, incluso por techos sin pruebas. Quien elijas que empiece su turno a 10 pies de él hace una salvación de SAB contra tu CD de conjuros o queda Asustado hasta el inicio de su siguiente turno.' };
const HUMEDO: OpcionFija = { nombre: 'Moist', enCompanero: true, descripcion: 'Gana velocidad de nadar igual a su velocidad y pasa por huecos de 1 pulgada sin gastar movimiento de más. Quien lo impacte con una tirada de ataque a 10 pies recibe daño de ácido igual a tu INT.' };


// Explorador de 2014: enemigo predilecto (y un idioma suyo) y terreno predilecto; se repiten en el 6, el 10 y el 14
const ENEMIGOS: [string, string][] = [['Aberrations', 'aberraciones'], ['Beasts', 'bestias'], ['Celestials', 'celestiales'], ['Constructs', 'constructos'], ['Dragons', 'dragones'],
  ['Elementals', 'elementales'], ['Fey', 'feéricos'], ['Fiends', 'infernales'], ['Giants', 'gigantes'], ['Monstrosities', 'monstruosidades'], ['Oozes', 'cienos'], ['Plants', 'plantas'],
  ['Undead', 'muertos vivientes'], ['Two humanoid races', 'dos razas de humanoides']];
const ENEMIGO: OpcionFija[] = ENEMIGOS.map(([en, es]) => ({
  nombre: en, descripcion: `Tu enemigo predilecto: ${es}. Ventaja en las pruebas de Sabiduría (Supervivencia) para rastrearlos y en las de Inteligencia para recordar información sobre ellos. Aprendes un idioma que hablen, si hablan alguno.`,
  modificadores: [{ objetivo: 'nota', texto: `Enemigo predilecto: ${es} (ventaja en Supervivencia para rastrearlos y en INT para recordar sobre ellos)` }, { objetivo: 'nota', texto: 'Aprende 1 idioma a elegir' }],
}));
const TERRENOS: [string, string][] = [['Arctic', 'ártico'], ['Coast', 'costa'], ['Desert', 'desierto'], ['Forest', 'bosque'], ['Grassland', 'pradera'], ['Mountain', 'montaña'], ['Swamp', 'pantano'], ['Underdark', 'Infraoscuridad']];
const TERRENO: OpcionFija[] = TERRENOS.map(([en, es]) => ({
  nombre: en, descripcion: `Tu terreno predilecto: ${es}. En las pruebas de INT o SAB relacionadas con él, con una habilidad en la que eres competente, duplicas tu bonificador por competencia; y viajando por él tu grupo no se pierde ni le frena el terreno difícil.`,
  modificadores: [{ objetivo: 'nota', texto: `Terreno predilecto: ${es} (competencia doble en sus pruebas de INT y SAB; viajando por él, ni terreno difícil ni perderse)` }],
}));

// ── C-6: habilidades, pericias, herramientas y trucos de clase y subclase que se eligen sin menú ──
/** Una competencia en una habilidad (y, con `pericia`, también Experto en ella). */
const habOpc = (pericia = false, extra = '') => (h: Habilidad): OpcionFija => ({
  nombre: NOMBRE_HAB[h],
  descripcion: pericia ? `Ganas competencia en ${NOMBRE_HAB[h]} y tienes Experto en ella.${extra}` : `Ganas competencia en ${NOMBRE_HAB[h]}.${extra}`,
  modificadores: [{ objetivo: 'compHab', texto: h }, ...(pericia ? [{ objetivo: 'pericia' as const, texto: h }] : [])],
});
/** Experto en una habilidad (que ya debería tener: el texto lo recuerda). */
const pericOpc = (h: Habilidad): OpcionFija => ({
  nombre: NOMBRE_HAB[h], descripcion: `Tu bonificador de competencia se duplica en ${NOMBRE_HAB[h]} (debe ser una de tus competencias).`,
  modificadores: [{ objetivo: 'pericia', texto: h }],
});
const TODAS_HAB = Object.keys(NOMBRE_HAB) as Habilidad[];

// Explorador de 2014 con las variantes de Tasha: cada una «replaces» un rasgo del manual, así que se tiene uno u otro. Se
// eligen en el mismo menú que el rasgo al que sustituyen; lo que cambia en los niveles siguientes, en variantesTasha.ts
const sinEl = (rasgo: string, l: OpcionFija[]): OpcionFija[] => l.map((o) => ({ ...o, sinRasgos: [rasgo] }));
const ENEMIGO_O_FOE: OpcionFija[] = [...sinEl('Favored Foe', ENEMIGO), {
  nombre: 'Favored Foe', sinRasgos: ['Favored Enemy'], soloRasgo: true, deTasha: true,
  descripcion: 'Regla opcional de Tasha, en lugar del enemigo predilecto: al impactar a una criatura puedes marcarla durante 1 minuto (con concentración) y, una vez en cada uno de tus turnos, le haces 1d4 de daño más (1d6 desde el nivel 6 y 1d8 desde el 14). Tantas veces como tu bonificador por competencia entre descansos largos. No elegirás más enemigos predilectos.',
}];
const TERRENO_O_DEFT: OpcionFija[] = [...sinEl('Deft Explorer', TERRENO), ...TODAS_HAB.map((h): OpcionFija => ({
  nombre: `Deft Explorer (${NOMBRE_HAB[h]})`, sinRasgos: ['Natural Explorer'], deTasha: true,
  descripcion: `Regla opcional de Tasha, en lugar del terreno predilecto: tu bonificador por competencia se duplica en ${NOMBRE_HAB[h]} (debe ser una de tus competencias) y aprendes dos idiomas. En el nivel 6 ganas 5 pies de velocidad y puedes trepar y nadar a esa velocidad; en el 10, PV temporales como acción. No elegirás más terrenos.`,
  modificadores: [{ objetivo: 'pericia', texto: h }, { objetivo: 'nota', texto: 'Aprende 2 idiomas a elegir' }],
}))];
const unaUOtra = (del: OpcionFija, variante: OpcionFija): OpcionFija[] => [{ ...del, sinRasgos: [variante.nombre], soloRasgo: true }, { ...variante, sinRasgos: [del.nombre], soloRasgo: true, deTasha: true }];
const PERCEPCION_PRIMIGENIA = unaUOtra(
  { nombre: 'Primeval Awareness', descripcion: 'La del manual: como acción, gastas un espacio de conjuro y durante 1 minuto por nivel del espacio sientes si hay aberraciones, celestiales, dragones, elementales, feéricos, infernales o muertos vivientes a 1 milla (6 en tu terreno predilecto), sin saber dónde ni cuántos.' },
  { nombre: 'Primal Awareness', descripcion: 'La opcional de Tasha: aprendes Speak with Animals y, en los niveles 5, 9, 13 y 17, Beast Sense, Speak with Plants, Locate Creature y Commune with Nature. No cuentan entre los que conoces y cada uno se lanza una vez sin gastar espacio entre descansos largos.' },
);
const OCULTARSE = unaUOtra(
  { nombre: 'Hide in Plain Sight', descripcion: 'La del manual: tras 1 minuto preparando camuflaje, +10 a las pruebas de Destreza (Sigilo) mientras sigas pegado a una superficie sin moverte ni actuar.' },
  { nombre: "Nature's Veil", descripcion: 'La opcional de Tasha: como acción adicional te vuelves invisible hasta el inicio de tu próximo turno, tantas veces como tu bonificador por competencia entre descansos largos.' },
);
const HAB_BARBARO: Habilidad[] = ['tratoConAnimales', 'atletismo', 'intimidacion', 'naturaleza', 'percepcion', 'supervivencia'];
const HAB_GUERRERO_2024: Habilidad[] = ['acrobacias', 'tratoConAnimales', 'atletismo', 'historia', 'perspicacia', 'intimidacion', 'persuasion', 'percepcion', 'supervivencia'];
/** Cuando el rasgo da una competencia fija y, solo si ya se tenía, otra a elegir. */
const siYaLaTenia = (fija: string, opciones: OpcionFija[]): OpcionFija[] => [
  { nombre: SIN_OTRA, descripcion: `No tenías ya ${fija}: no ganas ninguna otra.` },
  ...opciones.map((o) => ({ ...o, descripcion: `Ya tenías ${fija}: en su lugar, ${o.descripcion?.charAt(0).toLowerCase()}${o.descripcion?.slice(1)}` })),
];
/** Un idioma a elegir en vez de la habilidad (Caballero y Samurái de Xanathar): lo cuenta idiomas.ts por su nota. */
const UN_IDIOMA: OpcionFija = { nombre: 'Un idioma', descripcion: 'En lugar de la habilidad, aprendes un idioma a elegir (se elige en la ficha).', modificadores: [{ objetivo: 'nota', texto: 'Aprende 1 idioma a elegir' }] };
const artesanoOpc = (extra = ''): OpcionFija[] => HERRAMIENTAS_ARTESANO.map(([en, es]) => ({ nombre: es, descripcion: `Ganas competencia con ${es.toLowerCase()} (${en}).${extra}`, modificadores: [compCon(es)] }));
const JUEGOS: OpcionFija[] = [['Dice Set', 'Dados'], ['Dragonchess Set', 'Ajedrez de dragones'], ['Playing Card Set', 'Naipes'], ['Three-Dragon Ante Set', 'Tres dragones']]
  .map(([en, es]) => ({ nombre: es, descripcion: `Ganas competencia con el juego de ${es.toLowerCase()} (${en}).`, modificadores: [compCon(`juego de ${es}`)] }));

// Lo que decide los conjuros de la subclase: qué conjuros son sale de la tabla del rasgo (eleccionConjuros.ts)
const deConjuros = (l: [string, string, string?][], texto: (es: string) => string): OpcionFija[] => l.map(([nombre, es, color]) => ({ nombre, descripcion: texto(es), ...(color ? { color } : {}) }));
const AFINIDADES: [string, string, string][] = [['Good', 'el bien', '#d8b65a'], ['Evil', 'el mal', '#8c3a3a'], ['Law', 'la ley', '#5d7fb3'], ['Chaos', 'el caos', '#8c6bc4'], ['Neutrality', 'la neutralidad', '#7d8a6a']];
/** Los genios nobles: nombre, elemento, el daño de su ira y de su don, y color. */
const GENIOS: [string, string, string, string][] = [['Dao', 'tierra', 'contundente', '#9a7345'], ['Djinni', 'aire', 'trueno', '#8fb8d8'], ['Efreeti', 'fuego', 'fuego', '#c4532d'], ['Marid', 'agua', 'frío', '#3f8a9a']];
const TIERRAS_2014: [string, string, string][] = [['Arctic', 'el ártico', '#b8d0dc'], ['Coast', 'la costa', '#4f93a8'], ['Desert', 'el desierto', '#d0a55a'], ['Forest', 'el bosque', '#4f7f45'],
  ['Grassland', 'la pradera', '#9aa653'], ['Mountain', 'la montaña', '#8a8078'], ['Swamp', 'el pantano', '#66733f'], ['Underdark', 'la Infraoscuridad', '#6a5590']];
/** Las tierras de 2024, con la resistencia que da cada una en Nature's Ward (nivel 10). */
const TIERRAS_2024: [string, string, string, string][] = [['Arid', 'árida', 'fuego', '#d0a55a'], ['Polar', 'polar', 'frío', '#b8d0dc'], ['Temperate', 'templada', 'relámpago', '#4f7f45'], ['Tropical', 'tropical', 'veneno', '#3f8a5a']];
const FASES: [string, string, string][] = [['Full Moon', 'luna llena', '#e6dcb8'], ['New Moon', 'luna nueva', '#4a4660'], ['Crescent Moon', 'luna creciente', '#9fb0cc']];
const daResistencia = (nombre: string, dano: string, color: string, cuando = ''): OpcionFija =>
  ({ nombre, color, descripcion: `Tienes resistencia al daño de ${dano}${cuando}.`, modificadores: [{ objetivo: 'resistencia', texto: dano }] });

const TOTEM = ['Bear', 'Eagle', 'Elk', 'Tiger', 'Wolf'];
const STORM = ['Desert', 'Sea', 'Tundra'];
// Hechicería lunar 14: lo que da la fase elegida en Lunar Embodiment
const PODER_LUNAR: OpcionFija[] = [
  { nombre: 'Full Moon', color: '#e6dcb8', descripcion: 'Con una acción adicional das luz brillante en 10 pies y tenue en 10 más, o la apagas. En la brillante, tú y quienes elijas tenéis ventaja en Investigación y Percepción.', modificadores: [{ objetivo: 'nota', texto: 'Acción adicional: luz brillante en 10 pies; dentro, tú y quienes elijas tenéis ventaja en Investigación y Percepción' }] },
  { nombre: 'New Moon', color: '#4a4660', descripcion: 'Tienes ventaja en Sigilo y, mientras estés del todo a oscuras, se te ataca con desventaja.', modificadores: [{ objetivo: 'ventaja', texto: 'pruebas de Sigilo', aplicaA: ['hab:sigilo'] }, { objetivo: 'nota', texto: 'Del todo a oscuras, se le ataca con desventaja' }] },
  { nombre: 'Crescent Moon', color: '#9fb0cc', descripcion: 'Tienes resistencia al daño necrótico y radiante.', modificadores: ['necrótico', 'radiante'].map((texto) => ({ objetivo: 'resistencia', texto })) },
];
const STORM_ID = 'subclase:barbarian-storm-herald-xge';

export const REGLAS_TEXTO: ReglaTexto[] = [
  conFijas({ version: '2014', sub: 'subclase:artificer-armorer-tce', rasgo: 'Armor Model', nivel: 3, titulo: 'Modelo de armadura' }, ARMORER_2014),
  conFijas({ version: '2024', sub: 'subclase:artificer-armorer-2024-efa', rasgo: 'Armor Model', nivel: 3, titulo: 'Modelo de armadura' }, ARMORER_2024),
  { version: '2014', sub: 'subclase:barbarian-totem-warrior', rasgo: 'Totem Spirit', antes: 'Path of the Totem Warrior', nivel: 3, titulo: 'Espíritu totémico', opciones: TOTEM },
  { version: '2014', sub: 'subclase:barbarian-totem-warrior', rasgo: 'Aspect of the Beast', nivel: 6, titulo: 'Aspecto de la bestia', opciones: TOTEM },
  { version: '2014', sub: 'subclase:barbarian-totem-warrior', rasgo: 'Totemic Attunement', nivel: 14, titulo: 'Vínculo totémico', opciones: TOTEM },
  { version: '2014', sub: STORM_ID, rasgo: 'Storm Aura', antes: 'Path of the Storm Herald', nivel: 3, titulo: 'Entorno de la tormenta', opciones: STORM },
  { version: '2014', sub: STORM_ID, rasgo: 'Storm Soul', nivel: 6, titulo: 'Alma de la tormenta', opciones: STORM, sigue: { rasgo: 'Storm Aura', nivel: 3 } },
  { version: '2014', sub: STORM_ID, rasgo: 'Raging Storm', nivel: 14, titulo: 'Tormenta furiosa', opciones: STORM, sigue: { rasgo: 'Storm Aura', nivel: 3 } },
  { version: '2014', sub: 'subclase:ranger-hunter', rasgo: "Hunter's Prey", antes: 'Hunter', nivel: 3, titulo: 'Presa del cazador', opciones: ['Colossus Slayer', 'Giant Killer', 'Horde Breaker'] },
  { version: '2014', sub: 'subclase:ranger-hunter', rasgo: 'Defensive Tactics', nivel: 7, titulo: 'Tácticas defensivas', opciones: ['Escape the Horde', 'Multiattack Defense', 'Steel Will'] },
  { version: '2014', sub: 'subclase:ranger-hunter', rasgo: 'Multiattack', nivel: 11, titulo: 'Ataque múltiple', opciones: ['Volley', 'Whirlwind Attack'] },
  { version: '2014', sub: 'subclase:ranger-hunter', rasgo: "Superior Hunter's Defense", nivel: 15, titulo: 'Defensa superior del cazador', opciones: ['Evasion', 'Stand Against the Tide', 'Uncanny Dodge'] },
  { version: '2024', sub: 'subclase:barbarian-wild-heart-2024', rasgo: 'Aspect of the Wilds', nivel: 6, titulo: 'Aspecto de lo salvaje', opciones: ['Owl', 'Panther', 'Salmon'] },
  { version: '2024', sub: 'subclase:ranger-hunter-2024', rasgo: "Hunter's Prey", antes: 'Hunter', nivel: 3, titulo: 'Presa del cazador', opciones: ['Colossus Slayer', 'Horde Breaker'] },
  { version: '2024', sub: 'subclase:ranger-hunter-2024', rasgo: 'Defensive Tactics', nivel: 7, titulo: 'Tácticas defensivas', opciones: ['Escape the Horde', 'Multiattack Defense'] },
  // C-3.2: armas kensei, el arma del Hojacantante y las herramientas de los artífices
  conFijas({ version: '2014', sub: KENSEI_ID, rasgo: 'Path of the Kensei', nivel: 3, titulo: 'Arma kensei cuerpo a cuerpo' }, KENSEI_CAC),
  conFijas({ version: '2014', sub: KENSEI_ID, rasgo: 'Path of the Kensei', nivel: 3, titulo: 'Arma kensei a distancia' }, KENSEI_DIST),
  conFijas({ version: '2014', sub: KENSEI_ID, rasgo: 'Path of the Kensei', nivel: 3, titulo: 'Camino del pincel' }, PINCEL),
  conFijas({ version: '2014', sub: KENSEI_ID, rasgo: 'One with the Blade', nivel: 6, titulo: 'Otra arma kensei (nivel 6)' }, [...KENSEI_CAC, ...KENSEI_DIST]),
  conFijas({ version: '2014', sub: KENSEI_ID, rasgo: 'Sharpen the Blade', nivel: 11, titulo: 'Otra arma kensei (nivel 11)' }, [...KENSEI_CAC, ...KENSEI_DIST]),
  conFijas({ version: '2014', sub: KENSEI_ID, rasgo: 'Unerring Accuracy', nivel: 17, titulo: 'Otra arma kensei (nivel 17)' }, [...KENSEI_CAC, ...KENSEI_DIST]),
  conFijas({ version: '2014', sub: 'subclase:wizard-bladesinging-tce', rasgo: 'Training in War and Song (Bladesinging)', nivel: 2, titulo: 'Arma del Hojacantante' }, HOJA_2014),
  conFijas({ version: '2024', sub: 'subclase:wizard-bladesinger-2024-frhof', rasgo: 'Training in War and Song', nivel: 3, titulo: 'Habilidad del Hojacantante' }, HOJA_2024),
  conFijas({ version: '2014', sub: 'subclase:artificer-alchemist-tce', rasgo: 'Tool Proficiency', nivel: 3, titulo: TITULO_ARTESANO }, artesano('útiles de alquimista')),
  conFijas({ version: '2014', sub: 'subclase:artificer-armorer-tce', rasgo: 'Tools of the Trade', nivel: 3, titulo: TITULO_ARTESANO }, artesano('herramientas de herrero')),
  conFijas({ version: '2014', sub: 'subclase:artificer-artillerist-tce', rasgo: 'Tool Proficiency', nivel: 3, titulo: TITULO_ARTESANO }, artesano('herramientas de tallador')),
  conFijas({ version: '2014', sub: 'subclase:artificer-battle-smith-tce', rasgo: 'Tool Proficiency', nivel: 3, titulo: TITULO_ARTESANO }, artesano('herramientas de herrero')),
  conFijas({ version: '2024', sub: 'subclase:artificer-alchemist-2024-efa', rasgo: 'Tools of the Trade', nivel: 3, titulo: TITULO_ARTESANO }, artesano('útiles de alquimista y útiles de herborista')),
  conFijas({ version: '2024', sub: 'subclase:artificer-armorer-2024-efa', rasgo: 'Tools of the Trade', nivel: 3, titulo: TITULO_ARTESANO }, artesano('herramientas de herrero')),
  conFijas({ version: '2024', sub: 'subclase:artificer-artillerist-2024-efa', rasgo: 'Tools of the Trade', nivel: 3, titulo: TITULO_ARTESANO }, artesano('herramientas de tallador')),
  conFijas({ version: '2024', sub: 'subclase:artificer-battle-smith-2024-efa', rasgo: 'Tools of the Trade', nivel: 3, titulo: TITULO_ARTESANO }, artesano('herramientas de herrero')),
  conFijas({ version: '2024', sub: 'subclase:artificer-reanimator-2024-rhw', rasgo: "Reanimator's Skill Set", nivel: 3, titulo: TITULO_ARTESANO }, artesano('útiles de alquimista')),
  conFijas({ version: '2024', sub: 'subclase:artificer-cartographer-2024-efa', rasgo: 'Tools of the Trade', nivel: 3, titulo: TITULO_ARTESANO }, artesano('útiles de calígrafo y herramientas de cartógrafo')),
  conFijas({ version: '2024', sub: REANIMADOR, rasgo: 'Strange Modifications', nivel: 5, titulo: 'Modificación del compañero' }, [CONDUCTO, FEROCIDAD]),
  conFijas({ version: '2024', sub: REANIMADOR, rasgo: 'Macabre Modifications', nivel: 9, titulo: 'Segunda modificación del compañero' },
    [CONDUCTO, FEROCIDAD, { nombre: 'Bloated', enCompanero: true }, { nombre: 'Gaunt', enCompanero: true }, { nombre: 'Moist', enCompanero: true }]),
  // Conjuros del vestigio (brujo 2024): un dominio de clérigo; sus conjuros llegan siempre preparados por nivel de brujo
  // (conjurosSubclase.ts, DOMINIO_VESTIGIO)
  conFijas({ version: '2024', sub: 'subclase:warlock-vestige-2024-au', rasgo: 'Vestige Spells', nivel: 3, titulo: 'Dominio del vestigio', enConjuros: true },
    [['Life', 'la Vida'], ['Light', 'la Luz'], ['Trickery', 'el Engaño'], ['War', 'la Guerra']].map(([en, es]) => ({
      nombre: en, descripcion: `Los conjuros del Dominio de ${es} (${en} Domain) son de brujo para ti: los tienes siempre preparados al llegar al nivel de brujo que marca su tabla.`,
    }))),
  // Los conjuros que dependen de una elección: se piden en Conjuros
  conFijas({ version: '2014', sub: 'subclase:sorcerer-divine-soul-xge', rasgo: 'Divine Magic', nivel: 1, titulo: 'Afinidad divina', enConjuros: true },
    deConjuros(AFINIDADES, (es) => `Tu poder divino viene ${`de ${es}`.replace('de el ', 'del ')}. Sabes el conjuro de esta afinidad: es de hechicero para ti y no cuenta entre tus conjuros conocidos.`)),
  conFijas({ version: '2014', sub: 'subclase:warlock-genie-tce', rasgo: 'The Genie', nivel: 1, titulo: 'Tipo de genio', enConjuros: true }, GENIOS.map(([nombre, elemento, dano, color]) => ({
    nombre, color, descripcion: `Tu patrón es un ${nombre.toLowerCase()}, genio noble del elemento ${elemento}. Sus conjuros se suman a los que puedes elegir como brujo, y el daño de tu Genie's Wrath es de ${dano}.`,
  }))),
  conFijas({ version: '2014', sub: 'subclase:warlock-genie-tce', rasgo: 'Elemental Gift', nivel: 6, titulo: 'Don elemental', sigue: { rasgo: 'The Genie', nivel: 1 } }, GENIOS.map(([n, , dano, color]) => daResistencia(n, dano, color))),
  conFijas({ version: '2014', sub: 'subclase:druid-land', rasgo: 'Circle Spells', nivel: 2, titulo: 'Tierra del círculo', enConjuros: true },
    deConjuros(TIERRAS_2014, (es) => `Te hiciste druida en ${es}. Tienes siempre preparados los conjuros de esa tierra al llegar al nivel de druida que marca su tabla, y no cuentan entre los que preparas.`)),
  conFijas({ version: '2024', sub: 'subclase:druid-land-2024', rasgo: 'Circle of the Land Spells', nivel: 3, titulo: 'Tierra del círculo', enConjuros: true, cambia: 'descanso-largo' }, TIERRAS_2024.map(([nombre, es, , color]) => ({
    nombre, color, descripcion: `Tienes preparados los conjuros de la tierra ${es} de tu nivel de druida o menos. Al acabar un descanso largo puedes elegir otra tierra.`,
  }))),
  conFijas({ version: '2024', sub: 'subclase:druid-land-2024', rasgo: "Nature's Ward", nivel: 10, titulo: 'Resistencia de la tierra', sigue: { rasgo: 'Circle of the Land Spells', nivel: 3 } },
    TIERRAS_2024.map(([n, , dano, color]) => daResistencia(n, dano, color, ' mientras esta sea la tierra elegida'))),
  conFijas({ version: '2014', sub: 'subclase:sorcerer-lunar-dsotdq', rasgo: 'Lunar Embodiment', nivel: 1, titulo: 'Fase lunar', enConjuros: true, cambia: 'descanso-largo' },
    deConjuros(FASES, (es) => `Manifiestas la ${es}. Sabes los conjuros de las tres fases; de esta, puedes lanzar el de nivel 1 una vez sin gastar espacio hasta tu próximo descanso largo, y entonces puedes elegir otra fase.`)),
  conFijas({ version: '2014', sub: 'subclase:sorcerer-lunar-dsotdq', rasgo: 'Lunar Empowerment', nivel: 14, titulo: 'Poder de la fase lunar', sigue: { rasgo: 'Lunar Embodiment', nivel: 1 } }, PODER_LUNAR),
  // Superior Modifications (15): una tercera, de las mismas cinco
  conFijas({ version: '2024', sub: REANIMADOR, rasgo: 'Refined Reanimation', nivel: 15, titulo: 'Tercera modificación del compañero' }, [CONDUCTO, FEROCIDAD, HINCHADO, DESCARNADO, HUMEDO]),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Favored Enemy', nivel: 1, titulo: 'Enemigo predilecto' }, ENEMIGO_O_FOE),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Natural Explorer', nivel: 1, titulo: 'Terreno predilecto' }, TERRENO_O_DEFT),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Primeval Awareness', nivel: 3, titulo: 'Percepción primigenia' }, PERCEPCION_PRIMIGENIA),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Hide in Plain Sight', nivel: 10, titulo: 'Ocultarse a la vista' }, OCULTARSE),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Favored Enemy and Natural Explorer improvements', nivel: 6, titulo: 'Segundo enemigo predilecto' }, ENEMIGO),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Favored Enemy and Natural Explorer improvements', nivel: 6, titulo: 'Segundo terreno predilecto' }, TERRENO),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Natural Explorer improvement', nivel: 10, titulo: 'Tercer terreno predilecto' }, TERRENO),
  conFijas({ version: '2014', sub: 'clase:ranger', rasgo: 'Favored Enemy improvement', nivel: 14, titulo: 'Tercer enemigo predilecto' }, ENEMIGO),
  // ── C-6: lo que se elige sin menú en clases y subclases (habilidades, pericias, herramientas, juegos, trucos) ──
  conFijas({ version: '2024', sub: 'clase:barbarian-2024', rasgo: 'Primal Knowledge', nivel: 3, titulo: 'Conocimiento primigenio' }, HAB_BARBARO.map(habOpc())),
  // En 2014 es una regla opcional de Tasha: se ofrece en los niveles 3 y 10 sin imponerla
  conFijas({ version: '2014', sub: 'clase:barbarian', rasgo: 'Primal Knowledge', nivel: 3, titulo: 'Conocimiento primigenio', opcional: true }, HAB_BARBARO.map(habOpc())),
  conFijas({ version: '2014', sub: 'clase:barbarian', rasgo: 'Primal Knowledge', nivel: 10, nivelRasgo: 3, titulo: 'Segundo conocimiento primigenio', opcional: true }, HAB_BARBARO.map(habOpc())),
  conFijas({ version: '2024', sub: 'clase:ranger-2024', rasgo: 'Deft Explorer', nivel: 2, titulo: 'Explorador hábil: Experto' }, TODAS_HAB.map(pericOpc)),
  conFijas({ version: '2024', sub: 'clase:wizard-2024', rasgo: 'Scholar', nivel: 2, titulo: 'Erudito' }, (['arcanos', 'historia', 'investigacion', 'medicina', 'naturaleza', 'religion'] as Habilidad[]).map(pericOpc)),
  ...[1, 2, 3].map((n) => conFijas({ version: '2014', sub: 'subclase:bard-lore', rasgo: 'Bonus Proficiencies', nivel: 3, titulo: `Competencia extra ${n} de 3` }, TODAS_HAB.map(habOpc()))),
  ...[1, 2, 3].map((n) => conFijas({ version: '2024', sub: 'subclase:bard-lore-2024', rasgo: 'Bonus Proficiencies', nivel: 3, titulo: `Competencia extra ${n} de 3` }, TODAS_HAB.map(habOpc()))),
  ...[1, 2].map((n) => conFijas({ version: '2014', sub: 'subclase:cleric-knowledge', rasgo: 'Blessings of Knowledge', nivel: 1, titulo: `Habilidad del conocimiento ${n} de 2` },
    (['arcanos', 'historia', 'naturaleza', 'religion'] as Habilidad[]).map(habOpc(true)))),
  conFijas({ version: '2024', sub: 'subclase:cleric-knowledge-2024-frhof', rasgo: 'Blessings of Knowledge', nivel: 3, titulo: 'Herramientas de artesano' }, artesanoOpc()),
  ...[1, 2].map((n) => conFijas({ version: '2024', sub: 'subclase:cleric-knowledge-2024-frhof', rasgo: 'Blessings of Knowledge', nivel: 3, titulo: `Habilidad del conocimiento ${n} de 2` },
    (['arcanos', 'historia', 'naturaleza', 'religion'] as Habilidad[]).map(habOpc(true)))),
  conFijas({ version: '2014', sub: 'subclase:fighter-arcane-archer-xge', rasgo: 'Arcane Archer Lore', nivel: 3, titulo: 'Saber del arquero arcano: habilidad' }, (['arcanos', 'naturaleza'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2024', sub: 'subclase:fighter-arcane-archer-2024-au', rasgo: 'Arcane Archer Lore', nivel: 3, titulo: 'Saber del arquero arcano: otra habilidad' }, siYaLaTenia('Arcanos o Naturaleza', HAB_GUERRERO_2024.map(habOpc()))),
  conFijas({ version: '2024', sub: 'subclase:fighter-banneret-2024-frhof', rasgo: 'Knightly Envoy', nivel: 3, titulo: 'Enviado caballeresco' }, (['perspicacia', 'intimidacion', 'persuasion', 'interpretacion'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2014', sub: 'subclase:fighter-battle-master', rasgo: 'Student of War', nivel: 3, titulo: 'Estudiante de la guerra' }, artesanoOpc()),
  conFijas({ version: '2024', sub: 'subclase:fighter-battle-master-2024', rasgo: 'Student of War', nivel: 3, titulo: 'Estudiante de la guerra: herramientas' }, artesanoOpc()),
  conFijas({ version: '2024', sub: 'subclase:fighter-battle-master-2024', rasgo: 'Student of War', nivel: 3, titulo: 'Estudiante de la guerra: habilidad' }, HAB_GUERRERO_2024.map(habOpc())),
  conFijas({ version: '2014', sub: 'subclase:fighter-cavalier-xge', rasgo: 'Bonus Proficiency', nivel: 3, titulo: 'Competencia del caballero' },
    [...(['tratoConAnimales', 'historia', 'perspicacia', 'interpretacion', 'persuasion'] as Habilidad[]).map(habOpc()), UN_IDIOMA]),
  conFijas({ version: '2014', sub: 'subclase:fighter-samurai-xge', rasgo: 'Bonus Proficiency', nivel: 3, titulo: 'Competencia del samurái' },
    [...(['historia', 'perspicacia', 'interpretacion', 'persuasion'] as Habilidad[]).map(habOpc()), UN_IDIOMA]),
  conFijas({ version: '2014', sub: 'subclase:fighter-purple-dragon-knight-banneret-scag', rasgo: 'Royal Envoy', nivel: 7, titulo: 'Enviado real' },
    siYaLaTenia('Persuasión', (['tratoConAnimales', 'perspicacia', 'intimidacion', 'interpretacion'] as Habilidad[]).map(habOpc()))),
  conFijas({ version: '2024', sub: 'subclase:paladin-noble-genies-2024-frhof', rasgo: "Genie's Splendor", nivel: 3, titulo: 'Esplendor del genio' }, (['acrobacias', 'intimidacion', 'interpretacion', 'persuasion'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2014', sub: 'subclase:ranger-fey-wanderer-tce', rasgo: 'Otherworldly Glamour', nivel: 3, titulo: 'Encanto de otro mundo' }, (['engano', 'interpretacion', 'persuasion'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2024', sub: 'subclase:ranger-fey-wanderer-2024', rasgo: 'Otherworldly Glamour', nivel: 3, titulo: 'Encanto de otro mundo' }, (['engano', 'interpretacion', 'persuasion'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2024', sub: 'subclase:wizard-enchanter-2024-au', rasgo: 'Enchanting Conversationalist', nivel: 3, titulo: 'Conversador encantador' },
    (['engano', 'intimidacion', 'persuasion'] as Habilidad[]).map(habOpc(false, ' En sus pruebas sumas además tu modificador de Inteligencia (mínimo +1).'))),
  conFijas({ version: '2014', sub: 'subclase:rogue-mastermind-xge', rasgo: 'Master of Intrigue', nivel: 3, titulo: 'Juego del cerebro' }, JUEGOS),
  conFijas({ version: '2024', sub: 'subclase:bard-moon-2024-frhof', rasgo: 'Primal Lore', nivel: 3, titulo: 'Saber primigenio: habilidad' },
    (['tratoConAnimales', 'perspicacia', 'medicina', 'naturaleza', 'percepcion', 'supervivencia'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2014', sub: 'subclase:cleric-nature', rasgo: 'Acolyte of Nature', nivel: 1, titulo: 'Acólito de la naturaleza: habilidad' },
    (['tratoConAnimales', 'naturaleza', 'supervivencia'] as Habilidad[]).map(habOpc())),
  conFijas({ version: '2024', sub: 'subclase:cleric-arcana-2024-au', rasgo: 'Student of Arcana', nivel: 3, titulo: 'Estudiante de lo arcano: habilidad' },
    (['arcanos', 'historia', 'perspicacia', 'medicina', 'persuasion', 'religion'] as Habilidad[]).map(habOpc())),
  // Linaje dracónico (2014): el color del antepasado decide el daño de la Afinidad elemental del nivel 6
  conFijas({ version: '2014', sub: 'subclase:sorcerer-draconic', rasgo: 'Dragon Ancestor', antes: 'Draconic Bloodline', nivel: 1, titulo: 'Antepasado dracónico' }, ANTEPASADO),
  conFijas({ version: '2014', sub: 'subclase:sorcerer-draconic', rasgo: 'Elemental Affinity', nivel: 6, titulo: 'Afinidad elemental', sigue: { rasgo: 'Dragon Ancestor', nivel: 1 } }, AFINIDAD_2014),
  // Hechicería dracónica (2024): se elige el daño a nivel 6 y da su resistencia
  conFijas({ version: '2024', sub: 'subclase:sorcerer-draconic-2024', rasgo: 'Elemental Affinity', nivel: 6, titulo: 'Afinidad elemental' }, DANOS_DRAGON.map(([n, d, color]) => ({
    nombre: n, color, modificadores: [{ objetivo: 'resistencia', texto: d }], mecanicas: afinidad(d),
    descripcion: `Tienes resistencia al ${d}. Al lanzar un conjuro que hace daño de ${d}, sumas tu modificador de Carisma a una tirada de daño.`,
  }))),
  // Guardián dracónico (explorador de Fizban): la esencia del draco
  conFijas({ version: '2014', sub: 'subclase:ranger-drakewarden-ftd', rasgo: 'Drake Companion', antes: 'Drakewarden', nivel: 3, titulo: 'Esencia dracónica' }, DANOS_DRAGON.map(([n, d, color]) => ({
    nombre: n, color, descripcion: `Tu draco es inmune al ${d} y su mordisco hace 1d6 de ${d} adicional (2d6 a partir de nivel 15).`,
  }))),
  // De clase (2024): orden divina y primigenia a nivel 1; golpes benditos y furia elemental a nivel 7, que mejoran a nivel 14 o 15
  { version: '2024', sub: 'clase:cleric-2024', rasgo: 'Divine Order', nivel: 1, titulo: 'Orden divina', opciones: ['Protector', 'Thaumaturge'] },
  conFijas({ version: '2024', sub: 'clase:cleric-2024', rasgo: 'Blessed Strikes', nivel: 7, titulo: 'Golpes benditos' }, conPotente('Divine Strike')),
  { version: '2024', sub: 'clase:cleric-2024', rasgo: 'Improved Blessed Strikes', nivel: 14, titulo: 'Golpes benditos mejorados', opciones: ['Divine Strike', 'Potent Spellcasting'], sigue: { rasgo: 'Blessed Strikes', nivel: 7 } },
  { version: '2024', sub: 'clase:druid-2024', rasgo: 'Primal Order', nivel: 1, titulo: 'Orden primigenia', opciones: ['Magician', 'Warden'] },
  conFijas({ version: '2024', sub: 'clase:druid-2024', rasgo: 'Elemental Fury', nivel: 7, titulo: 'Furia elemental' }, conPotente('Primal Strike')),
  { version: '2024', sub: 'clase:druid-2024', rasgo: 'Improved Elemental Fury', nivel: 15, titulo: 'Furia elemental mejorada', opciones: ['Potent Spellcasting', 'Primal Strike'], sigue: { rasgo: 'Elemental Fury', nivel: 7 } },
];

/**
 * Los rasgos de una clase vistos como una subclase, para usar con ellos las mismas reglas de texto (las que llevan el
 * id de la clase en `sub`): solo los propios de la clase, no los que anuncian la subclase.
 */
export const subDeClase = (c: EntradaClase): SubclaseCompendio => ({
  id: c.reglasDe ?? c.id, nombre: c.nombre, corto: c.nombre, version: c.version, fuente: c.fuente ?? '', libro: c.libro ?? '',
  rasgos: (c.rasgos ?? []).filter((r) => !r.deSubclase && !r.mejora),
});

/** Una regla con sus opciones escritas aquí. */
function conFijas(r: Omit<ReglaTexto, 'opciones' | 'fijas'>, fijas: OpcionFija[]): ReglaTexto {
  return { ...r, opciones: fijas.map((f) => f.nombre), fijas };
}

/** El rasgo aparte que es una de las opciones (los modelos del Armorer de 2024 vienen como rasgos del mismo nivel). */
const rasgoOpcion = (sub: SubclaseCompendio, regla: ReglaTexto, opcion: string) => sub.rasgos.find((r) => r.nombre === opcion && r.nivel === regla.nivel && r.nombre !== regla.rasgo);

/** Si un rasgo de la subclase es solo una opción de un menú: no va a la ficha, va la opción elegida con su texto. */
export const esRasgoDeOpcion = (sub: SubclaseCompendio, r: { nombre: string; nivel: number }) =>
  reglasDe(sub).some((g) => g.nivel === r.nivel && g.rasgo !== r.nombre && g.opciones.includes(r.nombre));

/** El texto de una opción de la regla: el escrito aquí, el de su rasgo aparte o su párrafo en el rasgo. */
function textoDe(sub: SubclaseCompendio, regla: ReglaTexto, descripcion: string | undefined, opcion: string): string | null {
  const f = regla.fijas?.find((x) => x.nombre === opcion);
  if (regla.fijas && !f) return null;
  if (f?.descripcion) return f.descripcion;
  return rasgoOpcion(sub, regla, opcion)?.descripcion || (descripcion ? textoDeOpcion(descripcion, opcion) : null);
}

/** Las reglas de texto de una subclase, de menor a mayor nivel. */
export const reglasDe = (sub: SubclaseCompendio | null | undefined): ReglaTexto[] =>
  sub ? REGLAS_TEXTO.filter((r) => r.sub === sub.id && r.version === sub.version).sort((a, b) => a.nivel - b.nivel) : [];

const parrafos = (texto: string) => texto.split(/\n\n+/);
const abre = (p: string, nombre: string) => p.startsWith(`${nombre}. `);

/** El texto de una opción: su párrafo, sin el nombre del principio. */
export function textoDeOpcion(descripcion: string, nombre: string): string | null {
  const p = parrafos(descripcion).find((x) => abre(x, nombre));
  return p ? p.slice(nombre.length + 2).trim() : null;
}

/** El rasgo sin el menú de opciones: la introducción y lo que valga para todas. */
export function textoSinOpciones(descripcion: string, regla: ReglaTexto): string {
  return parrafos(descripcion).filter((p) => !regla.opciones.some((o) => abre(p, o))).join('\n\n').trim();
}

const rasgoDe = (sub: SubclaseCompendio, regla: ReglaTexto) => sub.rasgos.find((r) => r.nombre === regla.rasgo && r.nivel === (regla.nivelRasgo ?? regla.nivel));

/** El id con el que las opciones elegidas de un rasgo recuerdan su origen. */
export const origenDeRegla = (sub: SubclaseCompendio, regla: ReglaTexto) => `${sub.id}:${slug(regla.rasgo)}`;

/** Los orígenes con que una ficha puede tener ya esa elección: el de ahora y, si cambió, el de antes. */
export const origenesDeRegla = (sub: SubclaseCompendio, regla: ReglaTexto) => [origenDeRegla(sub, regla), ...(regla.antes ? [`${sub.id}:${slug(regla.antes)}`] : [])];

const TASHA = { fuente: 'TCE', libro: "Tasha's Cauldron of Everything" };

/**
 * Las elecciones de texto que toca decidir de esa subclase. Con `desde` (la subclase se acaba de elegir) entran todas
 * las de niveles anteriores que aún no se tomaron; si no, solo las de ese nivel. Las que continúan otra no se eligen.
 */
export function eleccionesTexto(sub: SubclaseCompendio | null, nivel: number, desde = nivel): EleccionClase[] {
  return reglasDe(sub).filter((r) => !r.sigue && r.nivel >= desde && r.nivel <= nivel).flatMap((r): EleccionClase[] => {
    const rasgo = rasgoDe(sub!, r);
    if (!rasgo) return [];
    const opciones: OpcionClase[] = r.opciones.flatMap((nombre) => {
      const texto = textoDe(sub!, r, rasgo.descripcion, nombre);
      const { color, modificadores } = r.fijas?.find((f) => f.nombre === nombre) ?? {};
      return texto ? [{ nombre, descripcion: texto, ...(r.opcional || r.fijas?.find((f) => f.nombre === nombre)?.deTasha ? TASHA : { fuente: sub!.fuente, libro: sub!.libro }), ...(color ? { color } : {}), ...(modificadores ? { modificadores } : {}) }] : [];
    });
    return opciones.length ? [{ nombre: r.titulo, tipo: ['texto'], porNivel: { [r.nivel]: 1 }, opciones, ...(r.enConjuros ? { enConjuros: true as const } : {}), ...(r.opcional ? { opcional: true as const } : {}) }] : [];
  });
}

/** La regla que originó una elección de texto, por el título que se le dio. */
export const reglaDeTitulo = (sub: SubclaseCompendio | null | undefined, titulo: string) => reglasDe(sub).find((r) => r.titulo === titulo);

/** Lo que una opción escrita aquí lleva a la ficha además del texto: sus modificadores y sus mecánicas. */
function rasgoDeFija(regla: ReglaTexto, opcion: string): Pick<HabilidadPj, 'modificadores' | 'mecanicas'> {
  const f = regla.fijas?.find((x) => x.nombre === opcion);
  return { ...(f?.modificadores?.length ? { modificadores: f.modificadores } : {}), ...(f?.mecanicas?.length ? { mecanicas: f.mecanicas } : {}) };
}

/** Los rasgos de ese nivel que no se ganan con las opciones elegidas: el del manual o la variante que lo sustituye. */
export const rasgosQueQuita = (sub: SubclaseCompendio, elegidas: Record<string, { nombre: string }[]> | undefined): string[] =>
  Object.entries(elegidas ?? {}).flatMap(([titulo, l]) => l.flatMap((o) => reglaDeTitulo(sub, titulo)?.fijas?.find((f) => f.nombre === o.nombre)?.sinRasgos ?? []));

/** El rasgo de ficha de una opción de texto elegida: solo esa opción, con su origen. */
export function rasgoDeOpcionTexto(sub: SubclaseCompendio, regla: ReglaTexto, opcion: string, id: string): HabilidadPj | null {
  const rasgo = rasgoDe(sub, regla);
  const texto = rasgo && textoDe(sub, regla, rasgo.descripcion, opcion);
  if (!texto || regla.fijas?.find((f) => f.nombre === opcion)?.soloRasgo) return null;
  return { ...rasgoDeFija(regla, opcion), id, nombre: `${regla.titulo}: ${opcion}`.slice(0, 80), tipo: 'subclase', mecanica: 'texto', descripcion: texto.slice(0, 4000),
    compendioId: `${origenDeRegla(sub, regla)}:${slug(opcion)}`, origen: origenDeRegla(sub, regla) };
}

/** Lo que continúa una elección anterior: la opción del mismo nombre en el rasgo posterior, o null si aún no se eligió. */
export function rasgoQueSigue(p: Personaje, sub: SubclaseCompendio, regla: ReglaTexto, id: string): HabilidadPj | null {
  if (!regla.sigue) return null;
  const fuente = reglasDe(sub).find((r) => r.rasgo === regla.sigue!.rasgo && r.nivel === regla.sigue!.nivel);
  const elegida = fuente && (p.habilidades ?? []).find((h) => !!h.origen && origenesDeRegla(sub, fuente).includes(h.origen));
  const rasgo = rasgoDe(sub, regla);
  if (!fuente || !elegida || !rasgo) return null;
  const opcion = regla.opciones.find((o) => elegida.compendioId?.endsWith(`:${slug(o)}`));
  const texto = opcion && textoDe(sub, regla, rasgo.descripcion, opcion);
  if (!opcion || !texto) return null;
  return { ...rasgoDeFija(regla, opcion), id, nombre: `${regla.titulo}: ${opcion}`.slice(0, 80), tipo: 'subclase', mecanica: 'texto', descripcion: texto.slice(0, 4000),
    compendioId: `${origenDeRegla(sub, regla)}:${slug(opcion)}`, origen: origenDeRegla(sub, fuente) };
}

/** Quita de los rasgos de subclase de la ficha el menú de opciones: lo elegido va aparte, como su propio rasgo. */
export function sinMenus(p: Personaje, sub: SubclaseCompendio | null | undefined): Personaje {
  const reglas = reglasDe(sub);
  if (!sub || !reglas.length) return p;
  return {
    ...p,
    habilidades: (p.habilidades ?? []).map((h) => {
      const r = reglas.find((x) => h.compendioId === `${sub.id}:${slug(x.rasgo)}`);
      const f = r && rasgoDe(sub, r);
      return r && f && h.descripcion ? { ...h, descripcion: textoSinOpciones(f.descripcion, r) || h.descripcion } : h;
    }),
  };
}

// ── Experto ────────────────────────────────────────────────────────

/** El token de la pericia con las herramientas de ladrón en `DecisionesNivel.experto`. */
export const HERRAMIENTAS_LADRON = 'herramientas-ladron';

/** Lo que da el Experto de una clase en ese nivel: cuántas pericias y si pueden ser las herramientas de ladrón. */
export function expertoDe(clase: EntradaClase, nivel: number): { cuantas: number; herramientas: boolean } | null {
  const r = (clase.rasgos ?? []).find((x) => x.nombre === 'Expertise' && x.nivel === nivel);
  if (!r) return null;
  return { cuantas: 2, herramientas: /thieves' tools/i.test(r.descripcion) && /thieves' tools/i.test(clase.competencias?.herramientas.join(' ') ?? '') };
}

const compMods = (p: Personaje, objetivo: 'compHab' | 'pericia') =>
  (p.habilidades ?? []).flatMap((h) => (h.modificadores ?? []).filter((m) => m.objetivo === objetivo && m.texto).map((m) => m.texto as Habilidad));

/** Las habilidades en las que el personaje es competente ahora mismo (clase, raza, trasfondo, dotes). */
export const competentesEn = (p: Personaje): Habilidad[] => [...new Set([...(p.competencias?.habilidades ?? []), ...compMods(p, 'compHab')])];

/**
 * Por qué no sirve una opción de un menú de texto que solo da competencias, Experto o un terreno o enemigo más: ya se tiene
 * todo lo que da, se ha cogido en otro menú de este nivel o es Experto en algo en lo que no se es competente («Choose one of
 * your skill proficiencies»). Si no queda ninguna que aporte algo, valen todas: nunca deja sin salida.
 */
export function opcionDeMas(e: EleccionClase, o: OpcionClase, p: Personaje | undefined, d: { elecciones?: Record<string, { nombre: string }[]>; habilidades?: Habilidad[] } | undefined): string | null {
  const mods = (x: OpcionClase) => (x.modificadores ?? []).filter((m) => m.objetivo === 'compHab' || m.objetivo === 'pericia' || (m.objetivo === 'nota' && !m.texto?.startsWith('Aprende')));
  if (!e.tipo.includes('texto') || !(mods(o).length || o.nombre === SIN_OTRA)) return null;
  const competente = new Set([...(p ? competentesEn(p) : []), ...(d?.habilidades ?? [])]), experto = new Set(p ? conPericia(p) : []);
  const notas = new Set((p?.habilidades ?? []).flatMap((h) => (h.modificadores ?? []).filter((m) => m.objetivo === 'nota').map((m) => m.texto)));
  const otras = new Set(Object.entries(d?.elecciones ?? {}).flatMap(([titulo, l]) => (titulo === e.nombre ? [] : l.map((x) => x.nombre))));
  const loTiene = (m: Modificador) => (m.objetivo === 'nota' ? notas.has(m.texto) : (m.objetivo === 'pericia' ? experto : competente).has(m.texto as Habilidad));
  // «If you already have one of these proficiencies, you instead gain…»: la app sabe si la tenía
  const sinOtra = e.opciones?.find((x) => x.nombre === SIN_OTRA), fijas = sinOtra ? TODAS_HAB.filter((h) => sinOtra.descripcion.includes(NOMBRE_HAB[h])) : [];
  const yaLaTenia = fijas.some((h) => competente.has(h));
  const motivo = (x: OpcionClase) => {
    if (fijas.length && (x === sinOtra) === yaLaTenia) return yaLaTenia ? 'Ya la tenías: elige otra' : 'Solo si ya la tenías';
    const l = mods(x), exp = l.find((m) => m.objetivo === 'pericia');
    if (!l.length) return null;
    if (otras.has(x.nombre)) return 'La has elegido en este nivel';
    if (exp && !l.some((m) => m.objetivo === 'compHab') && !competente.has(exp.texto as Habilidad)) return 'No eres competente en ella';
    return !l.every(loTiene) ? null : exp ? 'Ya tienes Experto' : l[0].objetivo === 'nota' ? 'Ya la tienes' : 'Ya eres competente';
  };
  return (e.opciones ?? []).some((x) => !motivo(x)) ? motivo(o) : null;
}

/** Las que ya tienen Experto. */
export const conPericia = (p: Personaje): Habilidad[] => [...new Set([...(p.competencias?.pericia ?? []), ...compMods(p, 'pericia')])];

/** Entre qué se puede elegir Experto: solo competencias que se tengan y que aún no sean Experto. */
export function opcionesExperto(p: Personaje, herramientas: boolean): { habilidades: Habilidad[]; herramientas: boolean } {
  const ya = new Set(conPericia(p));
  const tieneHerr = (p.habilidades ?? []).some((h) => h.origen?.endsWith(':expertise') && h.descripcion?.includes('herramientas de ladrón'));
  return { habilidades: competentesEn(p).filter((h) => !ya.has(h)), herramientas: herramientas && !tieneHerr };
}

/**
 * La pericia de una dote (Skill Expert, Prodigy: «Choose one skill in which you have proficiency. You gain expertise»):
 * entre las que ya tiene, sin Experto, y las que gana con la misma dote.
 */
export function periciasDeDote(p: Personaje, gana: readonly (Habilidad | undefined)[]): Habilidad[] {
  return [...new Set([...opcionesExperto(p, false).habilidades, ...gana.filter((h): h is Habilidad => !!h)])];
}

/** «If you already have proficiency in it, you gain Expertise in it». */
export const expertoSiYa = (x: { descripcion: string }) => /already have proficiency in it, you gain Expertise/i.test(x.descripcion);

/** Keen Mind y Observant de 2024 dan Experto en la elegida si ya se tenía. */
export function conExpertoSiYa(rasgo: HabilidadPj, x: { descripcion: string }, p: Personaje): HabilidadPj {
  if (!expertoSiYa(x)) return rasgo;
  const tiene = competentesEn(p), ya = (rasgo.modificadores ?? []).filter((m) => m.objetivo === 'compHab' && tiene.includes(m.texto as Habilidad));
  return ya.length ? { ...rasgo, modificadores: [...rasgo.modificadores!, ...ya.map((m) => ({ objetivo: 'pericia' as const, texto: m.texto }))] } : rasgo;
}

/**
 * Cuántas pericias elige de verdad. [5e] «choose two of your skill proficiencies»; [5.5e] «Expertise in two of your skill
 * proficiencies»: solo entre las que ya tiene. Un pícaro y bardo con pocas habilidades se queda sin ellas: elige las que le
 * queden en vez de no poder subir de nivel. En el nivel 1, o sin ninguna apuntada, faltan por elegir y se piden todas.
 */
export function tocanExperto(p: Personaje | undefined, cuantas: number, herramientas: boolean): number {
  if (!p?.clases?.some((c) => c.nivel > 0) || !competentesEn(p).length) return cuantas;
  const ok = opcionesExperto(p, herramientas);
  return Math.min(cuantas, ok.habilidades.length + (ok.herramientas ? 1 : 0));
}

/** Por qué no vale esa elección de Experto, o null. `deAntes`: un nivel guardado, que pudo elegir menos que hoy. */
export function motivoExperto(p: Personaje | undefined, pide: number, herramientas: boolean, elegidas: string[] = [], deAntes = false): string | null {
  if (!p) return 'Experto: primero elige tus competencias';
  const ok = opcionesExperto(p, herramientas), tocan = tocanExperto(p, pide, herramientas);
  const cuantas = deAntes ? Math.min(tocan, elegidas.length) : tocan;
  const validas = ok.habilidades.length + (ok.herramientas ? 1 : 0);
  if (validas < cuantas) return 'Experto: primero elige tus competencias (no tienes suficientes)';
  if (elegidas.length !== cuantas || new Set(elegidas).size !== cuantas) return `Experto: elige ${cuantas} ${cuantas === 1 ? 'competencia' : 'competencias'}`;
  const mala = elegidas.find((e) => (e === HERRAMIENTAS_LADRON ? !ok.herramientas : !ok.habilidades.includes(e as Habilidad)));
  return mala ? `Experto: ya no puedes elegir ${mala === HERRAMIENTAS_LADRON ? 'las herramientas de ladrón' : NOMBRE_HAB[mala as Habilidad] ?? mala}` : null;
}

/** El rasgo de ficha del Experto elegido: sus pericias salen en la hoja. */
export function rasgoExperto(clase: EntradaClase, nivel: number, elegidas: string[], id: string): HabilidadPj {
  const habs = elegidas.filter((e) => e !== HERRAMIENTAS_LADRON) as Habilidad[];
  const nombres = elegidas.map((e) => (e === HERRAMIENTAS_LADRON ? 'herramientas de ladrón' : NOMBRE_HAB[e as Habilidad] ?? e));
  return {
    id, nombre: `Experto (nivel ${nivel})`, tipo: 'clase', mecanica: 'texto',
    descripcion: `Tu bonificador de competencia se duplica en: ${nombres.join(' y ')}.`,
    compendioId: `${clase.id}:experto:${nivel}`, origen: `${clase.id}:expertise`,
    modificadores: habs.map((texto) => ({ objetivo: 'pericia' as const, texto })),
  };
}

/** Cómo se llama en la pantalla lo que elige cada clase; lo que no está aquí conserva su nombre. */
const TITULO_ELECCION: Record<string, string> = {
  EI: 'Invocaciones sobrenaturales', MM: 'Metamagia', PB: 'Don del pacto', AI: 'Infusiones', 'MV:B': 'Maniobras', RN: 'Runas', AS: 'Disparos arcanos', ED: 'Disciplinas elementales',
  plano: 'Planos de objetos mágicos', 'plano-armadura': 'Plano de armadura', maestria: 'Maestría con armas', 'dote:EB': 'Don épico', 'dote:FS': 'Estilo de combate',
};
export const tituloEleccion = (e: EleccionClase) => e.tipo.map((t) => TITULO_ELECCION[t] ?? (t.startsWith('FS:') ? 'Estilo de combate' : undefined)).find(Boolean) ?? e.nombre;
