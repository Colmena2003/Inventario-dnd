// Las maniobras del Maestro de batalla (PHB 2014 y Tasha), para lo que deja aprender una sin serlo: Martial Adept y Superior Technique.
import type { EleccionOpcionDote } from '../../src/domain/compendio';

export const MANIOBRAS = ['Ambush', 'Bait and Switch', 'Brace', "Commander's Strike", 'Commanding Presence', 'Disarming Attack', 'Distracting Strike', 'Evasive Footwork', 'Feinting Attack', 'Goading Attack', 'Grappling Strike', 'Lunging Attack', 'Maneuvering Attack', 'Menacing Attack', 'Parry', 'Precision Attack', 'Pushing Attack', 'Quick Toss', 'Rally', 'Riposte', 'Sweeping Attack', 'Tactical Assessment', 'Trip Attack'];
/** Superior Technique: «You learn one maneuver of your choice from among those available to the Battle Master archetype». */
export const UNA_MANIOBRA: EleccionOpcionDote = { titulo: 'Tu maniobra', deClase: true, opciones: MANIOBRAS };
