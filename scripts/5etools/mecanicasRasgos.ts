// Mecánicas curadas de los rasgos de subclase: lo que la app hace sola con cada uno (src/domain/mecanicasRasgo.ts).
// 5etools solo da el texto, así que esto se escribe a mano leyendo la regla. La clave es «id de subclase|nombre
// del rasgo en inglés», tal como sale del importador. Para automatizar un rasgo nuevo basta con añadir aquí su
// entrada y volver a importar las clases (npx tsx scripts/importar-5etools.ts --escribir clases).

import type { DisparadorRasgo, MecanicaRasgo, Modificador, ResistenciaVariable } from '../../src/domain/tipos';

const EN_FURIA = 'Solo en furia: eliges la forma al entrar en furia';

// ── Disparadores que se repiten ────────────────────────────────────

/** Discípulo de la vida: +2 + nivel del espacio a la curación de un conjuro de nivel 1 o más. */
const DISCIPULO_VIDA: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', si: { nivelMin: 1 }, efecto: 'sumar', cantidad: { fijo: 2, porNivelEspacio: 1 } };
/** Sanador bendito: al curar a otro con un conjuro de nivel 1 o más, quien lo lanza recupera 2 + nivel del espacio. */
const SANADOR_BENDITO: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', si: { nivelMin: 1, otroObjetivo: true }, efecto: 'curar-lanzador', cantidad: { fijo: 2, porNivelEspacio: 1 } };
/** Curación suprema: los dados de curación de un conjuro dan su máximo. */
const CURACION_SUPREMA: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', efecto: 'maximizar' };
/** Círculo de mortalidad (dominio de la tumba, 2014 y 2024): a quien está a 0 PV, los dados de curación dan su máximo. */
const CIRCULO_MORTALIDAD: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', si: { objetivoA0: true }, efecto: 'maximizar' };
/** Lanzamiento potente: SAB al daño de los trucos de clérigo. */
const LANZAMIENTO_POTENTE: DisparadorRasgo = { tipo: 'disparador', evento: 'dano-conjuro', si: { soloTrucos: true }, efecto: 'sumar', cantidad: { mod: 'sab' } };
/** Evocación potenciada: INT a una tirada de daño de un conjuro de evocación. */
const EVOCACION_POTENCIADA: DisparadorRasgo = { tipo: 'disparador', evento: 'dano-conjuro', si: { escuela: 'Evocación' }, efecto: 'sumar', cantidad: { mod: 'int' } };
/** Alma radiante: CAR a una tirada de daño radiante o de fuego de un conjuro. */
const ALMA_RADIANTE: DisparadorRasgo = { tipo: 'disparador', evento: 'dano-conjuro', si: { tiposDano: ['radiante', 'fuego'] }, efecto: 'sumar', cantidad: { mod: 'car' } };

/** Cuchilla psíquica (2014 y 2024): 1d6 psíquico, sutil y arrojadiza; la segunda, 1d4 como acción adicional. */
const CUCHILLAS_PSIQUICAS: MecanicaRasgo[] = [
  { tipo: 'arma', id: 'cuchilla', nombre: 'Cuchilla psíquica', dado: '1d6', dano: 'psíquico', cars: ['fue', 'des'], rango: '60 pies', notas: ['Sutil y arrojadiza; se desvanece tras el ataque'] },
  { tipo: 'arma', id: 'cuchilla-2', nombre: 'Segunda cuchilla', dado: '1d4', dano: 'psíquico', cars: ['fue', 'des'], rango: '60 pies', notas: ['Acción adicional tras atacar con la primera'] },
];

export const MECANICAS_RASGOS: Record<string, MecanicaRasgo[]> = {
  // Cartógrafo (2024): una vez por turno, INT a una tirada de daño de un conjuro de su lista (lo de golpear a quien
  // tiene Faerie Fire y la concentración, en su texto)
  'subclase:artificer-cartographer-2024-efa|Guided Precision': [{ tipo: 'disparador', evento: 'dano-conjuro', efecto: 'sumar', cantidad: { mod: 'int' },
    si: { conjuros: ['Faerie Fire', 'Guiding Bolt', 'Healing Word', 'Locate Object', 'Mind Spike', 'Call Lightning', 'Clairvoyance', 'Banishment', 'Locate Creature', 'Scrying', 'Teleportation Circle'] } }],
  // Senda de la Bestia (Tasha): la forma se elige en cada furia, así que salen las tres
  'subclase:barbarian-beast-tce|Form of the Beast': [
    { tipo: 'arma', id: 'mordisco', nombre: 'Mordisco', dado: '1d8', dano: 'perforante', requisito: EN_FURIA, notas: ['Una vez por turno, si tienes menos de la mitad de PV, recuperas PV iguales a tu bonificador de competencia'] },
    { tipo: 'arma', id: 'garras', nombre: 'Garras', dado: '1d6', dano: 'cortante', requisito: EN_FURIA, notas: ['Una vez por turno, al atacar con la acción Atacar, un ataque de garra más'] },
    { tipo: 'arma', id: 'cola', nombre: 'Cola', dado: '1d8', dano: 'perforante', alcance: 10, requisito: EN_FURIA, notas: ['Reacción: suma 1d8 a tu CA contra un ataque de alguien a 10 pies'] },
  ],
  // Camino del yo astral: golpes desarmados con los brazos espectrales, con el dado de Artes marciales, de fuerza,
  // SAB en lugar de FUE o DES y 5 pies más de alcance
  'subclase:monk-astral-self-tce|Arms of the Astral Self': [
    { tipo: 'arma', id: 'brazos', nombre: 'Brazos astrales', dado: 'artes-marciales', dano: 'fuerza', cars: ['fue', 'des', 'sab'], alcance: 10, requisito: 'Con los brazos invocados (acción adicional y 1 punto de ki, 10 minutos)', notas: ['Golpe desarmado: cuenta para Artes marciales y Ráfaga de golpes'] },
  ],
  // Bardo de la Danza (2024): sin armadura ni escudo, el golpe desarmado hace el dado de Inspiración + DES
  'subclase:bard-dance-2024|Bardic Damage': [
    { tipo: 'arma', id: 'danza', nombre: 'Golpe de la danza', dado: '1d6', dadoDesde: [{ nivel: 5, dado: '1d8' }, { nivel: 10, dado: '1d10' }, { nivel: 15, dado: '1d12' }], dano: 'contundente', cars: ['des'], requisito: 'Sin armadura ni escudo', notas: ['Golpe desarmado con tu dado de Inspiración bárdica; no lo gasta'] },
  ],
  'subclase:rogue-soulknife-tce|Psychic Blades': CUCHILLAS_PSIQUICAS,
  'subclase:rogue-soulknife-2024|Psychic Blades': CUCHILLAS_PSIQUICAS,

  // Dominio de la Vida
  'subclase:cleric-life|Disciple of Life': [DISCIPULO_VIDA],
  'subclase:cleric-life|Blessed Healer': [SANADOR_BENDITO],
  'subclase:cleric-life|Supreme Healing': [CURACION_SUPREMA],
  'subclase:cleric-grave-xge|Circle of Mortality': [CIRCULO_MORTALIDAD],
  'subclase:cleric-grave-2024-rhw|Circle of Mortality': [CIRCULO_MORTALIDAD],
  'subclase:cleric-life-2024|Disciple of Life': [DISCIPULO_VIDA],
  'subclase:cleric-life-2024|Blessed Healer': [SANADOR_BENDITO],
  'subclase:cleric-life-2024|Supreme Healing': [CURACION_SUPREMA],

  // Lanzamiento potente de los dominios de 2014
  'subclase:cleric-arcana-scag|Potent Spellcasting': [LANZAMIENTO_POTENTE],
  'subclase:cleric-grave-xge|Potent Spellcasting': [LANZAMIENTO_POTENTE],
  'subclase:cleric-knowledge|Potent Spellcasting': [LANZAMIENTO_POTENTE],
  'subclase:cleric-light|Potent Spellcasting': [LANZAMIENTO_POTENTE],
  'subclase:cleric-peace-tce|Potent Spellcasting': [LANZAMIENTO_POTENTE],

  'subclase:wizard-evocation|Empowered Evocation': [EVOCACION_POTENCIADA],
  'subclase:wizard-evoker-2024|Empowered Evocation': [EVOCACION_POTENCIADA],
  'subclase:warlock-celestial-xge|Radiant Soul': [ALMA_RADIANTE],
  'subclase:warlock-celestial-2024|Radiant Soul': [ALMA_RADIANTE],
};

// ── Modificadores: lo que el rasgo cambia en la hoja mientras lo tiene ──

/** CA base sin armadura de 10 + DES + CAR (la Danza, las escamas dracónicas de 2024, el esplendor del genio). */
const CA_DES_CAR: Modificador = { objetivo: 'caBase', valor: 10, sumaCar: 'des', sumaCars: ['car'] };

export const MODIFICADORES_RASGOS: Record<string, Modificador[]> = {
  'subclase:bard-dance-2024|Unarmored Defense': [{ ...CA_DES_CAR, sinEscudo: true }],
  // Resiliencia dracónica: CA sin armadura y +1 PV por nivel de hechicero (en 2024, +3 en el 3, que es lo mismo)
  'subclase:sorcerer-draconic|Draconic Resilience': [{ objetivo: 'caBase', valor: 13, sumaCar: 'des' }, { objetivo: 'pvNivel', valor: 1 }],
  'subclase:sorcerer-draconic-2024|Draconic Resilience': [CA_DES_CAR, { objetivo: 'pvNivel', valor: 1 }],
  'subclase:paladin-noble-genies-2024-frhof|Genie\'s Splendor': [CA_DES_CAR],
};

// ── Resistencias que se eligen en la ficha y se cambian (A2.12, resistenciaVariable.ts) ──────────

const TODOS = ['ácido', 'contundente', 'cortante', 'perforante', 'frío', 'fuego', 'fuerza', 'necrótico', 'psíquico', 'radiante', 'relámpago', 'trueno', 'veneno'];
const ELEMENTOS = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'];

const PIEDRA = 'Va a quien lleve la piedra: si se la das a otro, elige «Ninguna» aquí y apúntaselo en su ficha';
// 2014: visión de 60 pies (fijar: como mínimo 60); 2024: la da o la alarga 60 pies (se suma)
const OSCURIDAD_60 = (fijar: boolean) => ({ nombre: 'visión en la oscuridad 60 pies', mods: [{ objetivo: 'sentido:oscuridad' as const, valor: 60, ...(fijar ? { fijar: true } : {}) }] });

export const RESISTENCIAS_RASGOS: Record<string, ResistenciaVariable> = {
  // Camino de la Bestia 6: una de las tres hasta el próximo descanso; ninguna es una resistencia
  'subclase:barbarian-beast-tce|Bestial Soul': {
    de: [], cambia: 'descanso',
    beneficios: [
      { nombre: 'nadar a tu velocidad', mods: [{ objetivo: 'vel:nadar', texto: 'caminar' }, { objetivo: 'nota', texto: 'Respira bajo el agua' }] },
      { nombre: 'trepar a tu velocidad', mods: [{ objetivo: 'vel:trepar', texto: 'caminar' }, { objetivo: 'nota', texto: 'Trepa por techos y superficies difíciles sin pruebas' }] },
      { nombre: 'saltos más largos', mods: [{ objetivo: 'nota', texto: 'Al saltar, una vez por turno: prueba de Atletismo y suma su total en pies al salto' }] },
    ],
  },
  // 2014: cualquier tipo; el daño de armas mágicas o de plata la ignora
  'subclase:warlock-fiend|Fiendish Resilience': { de: TODOS, cambia: 'descanso', nota: 'El daño de armas mágicas o de plata la ignora' },
  // 2024: cualquiera menos fuerza
  'subclase:warlock-fiend-2024|Fiendish Resilience': { de: TODOS.filter((t) => t !== 'fuerza'), cambia: 'descanso' },
  'subclase:monk-elements-2024|Elemental Epitome': { de: ELEMENTOS, cambia: 'turno', nota: 'Solo mientras dure tu Sintonía elemental: quítala al acabar' },
  'subclase:paladin-noble-genies-2024-frhof|Aura of Elemental Shielding': { de: ELEMENTOS, cambia: 'turno', nota: 'También la tienen tus aliados dentro de tu Aura de protección' },
  // El dios elegido da también su truco: Minor Illusion (psíquico), Blade Ward (veneno) o Chill Touch (necrótico)
  // La piedra da su beneficio a quien la lleve: en la ficha del mago, solo mientras la lleve él
  'subclase:wizard-transmutation|Transmuter\'s Stone': {
    de: ELEMENTOS, cambia: 'conjuro-transmutacion', nota: PIEDRA,
    beneficios: [OSCURIDAD_60(true), { nombre: 'velocidad +10 pies', mods: [{ objetivo: 'vel:caminar', valor: 10 }] }, { nombre: 'salvaciones de CON', mods: [{ objetivo: 'compSalv', texto: 'con' }] }],
  },
  // 2024: además del beneficio, siempre competencia en salvaciones de CON; la visión se suma a la que tenga
  'subclase:wizard-transmuter-2024-au|Transmuter\'s Stone': {
    de: [...ELEMENTOS, 'veneno'], cambia: 'conjuro-transmutacion', nota: `${PIEDRA}. Al acabar un descanso largo puedes crear otra`,
    beneficios: [OSCURIDAD_60(false), { nombre: 'velocidad +10 pies', mods: [{ objetivo: 'vel:caminar', valor: 10 }] }],
    comun: [{ objetivo: 'compSalv', texto: 'con' }],
  },
  'subclase:rogue-scion-of-the-three-2024-frhof|Dread Allegiance': { de: ['psíquico', 'veneno', 'necrótico'], cambia: 'descanso-largo', nota: 'Con su truco: Minor Illusion (psíquico), Blade Ward (veneno) o Chill Touch (necrótico)' },
};
