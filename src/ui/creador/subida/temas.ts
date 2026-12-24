// Cómo se viste la subida de nivel de cada clase: su color (tinte de cuero y esmalte, nunca neón) y la frase con la que se
// presenta; y qué se dice en el paso de cada cosa que elige una clase.

import type { EleccionClase, EntradaClase } from '../../../domain/compendio';

export interface TemaClase { color: string; lema: string }

const TEMAS: Record<string, TemaClase> = {
  Artificer: { color: '#c98a4b', lema: 'Otra pieza encaja y el invento responde.' },
  Barbarian: { color: '#c4553d', lema: 'La furia crece; el cuerpo aprende a sostenerla.' },
  Bard: { color: '#c06a94', lema: 'Una estrofa más en la leyenda que cuentas.' },
  Warlock: { color: '#9a72c4', lema: 'Tu patrón ha visto lo que has hecho, y paga.' },
  Cleric: { color: '#d9bd6a', lema: 'Tu fe pesa más, y el mundo lo nota.' },
  Druid: { color: '#7f9d58', lema: 'La tierra te enseña otro de sus nombres.' },
  Ranger: { color: '#5f9470', lema: 'Cada rastro seguido te ha afilado el instinto.' },
  Fighter: { color: '#b98d5b', lema: 'El acero obedece a quien lo ha usado mil veces.' },
  Sorcerer: { color: '#cf6d4d', lema: 'La magia de tu sangre pide más espacio.' },
  Wizard: { color: '#6c93c0', lema: 'Una página en blanco menos en el grimorio.' },
  Monk: { color: '#5fa5a0', lema: 'Menos esfuerzo, más dominio.' },
  Paladin: { color: '#d3b98a', lema: 'El juramento se renueva con cada batalla.' },
  Rogue: { color: '#93949c', lema: 'Nadie te vio llegar hasta aquí. Mejor.' },
};
export const temaDe = (c: EntradaClase | undefined): TemaClase => (c?.casera ? { color: c.casera.color ?? '#c8a24a', lema: c.casera.lema?.trim() || c.casera.descripcion?.split('\n')[0].slice(0, 120) || 'Lo que eres lo escribes tú.' } : TEMAS[c?.ingles ?? '']) ?? { color: '#c8a24a', lema: 'Lo vivido se convierte en oficio.' };

/** Lo que se dice al elegir cada cosa, por su tipo en el compendio. */
const NOTAS: Record<string, string> = {
  EI: 'Fragmentos de saber prohibido. Unos cambian tu Eldritch Blast, otros se usan a voluntad; quedan en tus rasgos y en la barra.',
  MM: 'Formas de torcer un conjuro al lanzarlo, pagadas con puntos de hechicería. Las tendrás a mano cada vez que lances.',
  PB: 'El regalo de tu patrón. Abre unas invocaciones u otras.',
  AI: 'Los planos que sabes infundir en un objeto.',
  'MV:B': 'Maniobras que se pagan con dados de superioridad.',
  RN: 'Runas de gigante para grabar en tu equipo.',
  AS: 'Efectos que cargas en una flecha al acertar.',
  ED: 'Disciplinas que mueven los elementos con tu ki.',
  plano: 'Los objetos mágicos que sabes crear al terminar un descanso largo. El objeto se añade a la mochila cuando lo creas.',
  'plano-armadura': 'Un plano más, de armadura o escudo.',
  maestria: 'Las armas de las que sabes sacar su propiedad de maestría.',
  'dote:EB': 'Un don que solo se alcanza en la cima.',
  'dote:FS': 'Tu manera de pelear: siempre activa.',
};
export const notaEleccion = (e: EleccionClase) => e.tipo.map((t) => NOTAS[t] ?? (t.startsWith('FS:') ? NOTAS['dote:FS'] : undefined)).find(Boolean);
