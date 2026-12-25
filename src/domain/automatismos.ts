// Ajustes de automatización por campaña (docs/vtt/ANALISIS.md, A5.7): cada cosa que la app hace sola se puede apagar
// por separado, para las mesas que prefieren llevarla a mano, y algunas pueden «pedir confirmación»: la salvación de
// concentración se le pide al jugador (la tira él, desde el registro) en vez de tirarla la app, y el gasto de la acción
// se pregunta al usar el rasgo o el conjuro. Todas dependen además de la herramienta «Reglas automáticas»
// (herramientas.ts): sin ella, no hay ninguna. Lo decide el DM y vale para toda la mesa.

import { usa } from './herramientas';
import type { Estado } from './tipos';

export type IdAutomatismo = 'concentracion' | 'turnos' | 'gastoAccion' | 'pendientesTurno' | 'ceroPv' | 'recetas' | 'salvacionesArea' | 'reacciones' | 'porTurno' | 'avisoNivel' | 'cadaUnoSuSalvacion';

export type ModoAutomatismo = 'auto' | 'confirmar' | 'apagado';

export const AUTOMATISMOS: { id: IdAutomatismo; nombre: string; texto: string; confirmar?: string }[] = [
  {
    id: 'concentracion', nombre: 'Salvación de concentración', texto: 'Al recibir daño, quien se concentra tira solo su salvación de CON; si la falla, el conjuro acaba.',
    confirmar: 'Se le pide al jugador en el registro y la tira él; si la falla, el conjuro acaba.',
  },
  { id: 'turnos', nombre: 'Lo que acaba en cada turno', texto: 'Al pasar el turno acaban los efectos y condiciones «hasta su próximo turno», y cada ronda bajan las duraciones.' },
  {
    id: 'gastoAccion', nombre: 'Gastar la acción al usar un rasgo', texto: 'En combate, usar un rasgo o un conjuro con coste marca su acción, adicional o reacción como gastada.',
    confirmar: 'Al usarlo, se pregunta si gasta la acción (marcado de entrada).',
  },
  { id: 'pendientesTurno', nombre: 'Pedir las salvaciones del turno', texto: 'En su turno, a quien tiene una condición que se repite (Hechizado, Paralizado…) le sale la salvación que tiene que tirar.' },
  // A5.7, lo que se hizo después (2026-11-30): cada uno, encendido o apagado. «Pedir confirmación» no tiene sentido en
  // ellos: o ya piden un clic (aplicar, reaccionar, resolver el turno) o pasan dentro de otro cambio (caer a 0 PV)
  { id: 'ceroPv', nombre: 'Caer a 0 PV y tiradas de muerte', texto: 'A 0 PV queda inconsciente y pierde la concentración; curarse lo levanta. Cada golpe a 0 PV es un fallo, el daño masivo mata, y en su turno le sale la tirada de muerte.' },
  { id: 'recetas', nombre: 'Rasgos que se aplican solos', texto: 'Imposición de manos, Segundo aliento, Furia, maniobras, Disparo arcano, metamagia… se eligen, se aplican y gastan sus usos solos. En 2024, la Furia acaba al ponerse armadura pesada.' },
  { id: 'salvacionesArea', nombre: 'Salvaciones de todos en un área', texto: 'Al aplicar el daño de un conjuro o rasgo con salvación, el DM tira de una vez las de todos los objetivos y cada uno recibe entero, la mitad o nada.' },
  { id: 'reacciones', nombre: 'Reacciones y Contrahechizo', texto: 'Solo si alguien puede: el golpe de una criatura espera unos segundos a quien pueda reaccionar (Escudo, Esquiva asombrosa…); si nadie, se aplica en el acto. En las tarjetas salen Contrahechizo y las reacciones de las criaturas.',
    confirmar: 'Siempre: cada golpe de criatura espera a que el Máster pulse «Aplicar ya», para meter a mano rasgos caseros o reacciones raras. Quien pueda reaccionar ve su aviso igual.' },
  { id: 'porTurno', nombre: 'Daño continuo, regeneración y recarga', texto: 'Al empezar o acabar el turno, sale el daño de sus efectos, la regeneración y las auras de las criaturas (hedor, fuego, miedo) y la tirada de recarga de lo que usaron.' },
  {
    id: 'cadaUnoSuSalvacion', nombre: 'Cada uno tira su salvación',
    texto: 'Un área, un aliento o un rasgo con salvación no la tira solo: a cada jugador le sale un botón dorado para tirar la suya (y al DM, las de sus criaturas). Los ataques contra quien puede reaccionar los lleva «Reacciones». Apagado, la app lo tira todo al momento.',
  },
  { id: 'avisoNivel', nombre: 'Aviso para subir de nivel', texto: 'Con los PX suficientes, la ficha lo dice y ofrece subir de nivel.' },
];

/** Cómo lo hace esta campaña: sola, preguntando o nada. «Pedir confirmación» solo vale donde se puede preguntar. */
export function modoAutomatismo(e: Pick<Estado, 'party'>, id: IdAutomatismo): ModoAutomatismo {
  if (!usa(e, 'automatizacion')) return 'apagado';
  const v = e.party.reglas?.automatismos?.[id];
  if (v === false) return 'apagado';
  if (v === 'confirmar' && AUTOMATISMOS.find((a) => a.id === id)?.confirmar) return 'confirmar';
  return 'auto';
}

/** ¿Lo hace la app sola en esta campaña, sin preguntar? */
export const automatico = (e: Pick<Estado, 'party'>, id: IdAutomatismo): boolean => modoAutomatismo(e, id) === 'auto';

/** Cambia cómo se hace un automatismo (lo automático no se guarda: es lo de siempre). */
export function cambiarAutomatismo<E extends Pick<Estado, 'party'>>(e: E, id: IdAutomatismo, modo: ModoAutomatismo | boolean): E {
  if (!AUTOMATISMOS.some((a) => a.id === id)) throw new Error('Ese automatismo no existe');
  const m: ModoAutomatismo = modo === true ? 'auto' : modo === false ? 'apagado' : modo;
  if (m === 'confirmar' && !AUTOMATISMOS.find((a) => a.id === id)?.confirmar) throw new Error('Ese automatismo no puede pedir confirmación');
  const { [id]: _v, ...resto } = e.party.reglas?.automatismos ?? {};
  const automatismos = m === 'auto' ? resto : { ...resto, [id]: m === 'apagado' ? false : 'confirmar' as const };
  return { ...e, party: { ...e.party, reglas: { ...e.party.reglas, automatismos } } };
}
