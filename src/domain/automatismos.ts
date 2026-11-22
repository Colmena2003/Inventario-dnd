// Ajustes de automatización por campaña (docs/vtt/ANALISIS.md, A5.7): cada cosa que la app hace sola se puede apagar
// por separado, para las mesas que prefieren llevarla a mano. Todas dependen además de la herramienta «Reglas
// automáticas» (herramientas.ts): sin ella, no hay ninguna. Lo decide el DM y vale para toda la mesa.

import { usa } from './herramientas';
import type { Estado } from './tipos';

export type IdAutomatismo = 'concentracion' | 'turnos' | 'gastoAccion' | 'pendientesTurno';

export const AUTOMATISMOS: { id: IdAutomatismo; nombre: string; texto: string }[] = [
  { id: 'concentracion', nombre: 'Salvación de concentración', texto: 'Al recibir daño, quien se concentra tira solo su salvación de CON; si la falla, el conjuro acaba.' },
  { id: 'turnos', nombre: 'Lo que acaba en cada turno', texto: 'Al pasar el turno acaban los efectos y condiciones «hasta su próximo turno», y cada ronda bajan las duraciones.' },
  { id: 'gastoAccion', nombre: 'Gastar la acción al usar un rasgo', texto: 'En combate, usar un rasgo o un conjuro con coste marca su acción, adicional o reacción como gastada.' },
  { id: 'pendientesTurno', nombre: 'Pedir las salvaciones del turno', texto: 'En su turno, a quien está a 0 PV o con una condición que se repite le sale qué tiene que tirar.' },
];

/** ¿Lo hace la app sola en esta campaña? */
export function automatico(e: Pick<Estado, 'party'>, id: IdAutomatismo): boolean {
  return usa(e, 'automatizacion') && e.party.reglas?.automatismos?.[id] !== false;
}

/** Enciende o apaga un automatismo (lo encendido no se guarda: es lo de siempre). */
export function cambiarAutomatismo<E extends Pick<Estado, 'party'>>(e: E, id: IdAutomatismo, si: boolean): E {
  const { [id]: _v, ...resto } = e.party.reglas?.automatismos ?? {};
  const automatismos = si ? resto : { ...resto, [id]: false };
  return { ...e, party: { ...e.party, reglas: { ...e.party.reglas, automatismos } } };
}
