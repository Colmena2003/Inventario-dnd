// Mecánicas curadas de los rasgos de subclase: lo que la app hace sola con cada uno (src/domain/mecanicasRasgo.ts).
// 5etools solo da el texto, así que esto se escribe a mano leyendo la regla. La clave es «id de subclase|nombre
// del rasgo en inglés», tal como sale del importador. Para automatizar un rasgo nuevo basta con añadir aquí su
// entrada y volver a importar las clases (npx tsx scripts/importar-5etools.ts --escribir clases).

import type { DisparadorRasgo, MecanicaRasgo } from '../../src/domain/tipos';

const EN_FURIA = 'Solo en furia: eliges la forma al entrar en furia';

// ── Disparadores que se repiten ────────────────────────────────────

/** Discípulo de la vida: +2 + nivel del espacio a la curación de un conjuro de nivel 1 o más. */
const DISCIPULO_VIDA: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', si: { nivelMin: 1 }, efecto: 'sumar', cantidad: { fijo: 2, porNivelEspacio: 1 } };
/** Sanador bendito: al curar a otro con un conjuro de nivel 1 o más, quien lo lanza recupera 2 + nivel del espacio. */
const SANADOR_BENDITO: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', si: { nivelMin: 1, otroObjetivo: true }, efecto: 'curar-lanzador', cantidad: { fijo: 2, porNivelEspacio: 1 } };
/** Curación suprema: los dados de curación de un conjuro dan su máximo. */
const CURACION_SUPREMA: DisparadorRasgo = { tipo: 'disparador', evento: 'curacion-conjuro', efecto: 'maximizar' };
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
  // Senda de la Bestia (Tasha): la forma se elige en cada furia, así que salen las tres
  'subclase:barbarian-beast-tce|Form of the Beast': [
    { tipo: 'arma', id: 'mordisco', nombre: 'Mordisco', dado: '1d8', dano: 'perforante', requisito: EN_FURIA, notas: ['Una vez por turno, si tienes menos de la mitad de PV, recuperas PV iguales a tu bonificador de competencia'] },
    { tipo: 'arma', id: 'garras', nombre: 'Garras', dado: '1d6', dano: 'cortante', requisito: EN_FURIA, notas: ['Una vez por turno, al atacar con la acción Atacar, un ataque de garra más'] },
    { tipo: 'arma', id: 'cola', nombre: 'Cola', dado: '1d8', dano: 'perforante', alcance: 10, requisito: EN_FURIA, notas: ['Reacción: suma 1d8 a tu CA contra un ataque de alguien a 10 pies'] },
  ],
  'subclase:rogue-soulknife-tce|Psychic Blades': CUCHILLAS_PSIQUICAS,
  'subclase:rogue-soulknife-2024|Psychic Blades': CUCHILLAS_PSIQUICAS,

  // Dominio de la Vida
  'subclase:cleric-life|Disciple of Life': [DISCIPULO_VIDA],
  'subclase:cleric-life|Blessed Healer': [SANADOR_BENDITO],
  'subclase:cleric-life|Supreme Healing': [CURACION_SUPREMA],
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
