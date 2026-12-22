// El motor del creador de personajes y de la subida de nivel (domain/creador.ts y domain/progresion.ts) es grande y solo
// lo usan sus pantallas, que se cargan aparte (A5.2, peso de la web). Para que no viaje en el paquete principal, el
// store no lo importa: lo registran esas pantallas al cargarse, y el store lo usa desde aquí.

import type { crearPersonajeGuiado } from '../domain/creador';
import type { subirNivel } from '../domain/progresion';
import type { bajarNivel, rehacerNivel } from '../domain/rehacerNivel';

export interface MotorCreador {
  crearPersonajeGuiado: typeof crearPersonajeGuiado;
  subirNivel: typeof subirNivel;
  bajarNivel: typeof bajarNivel;
  rehacerNivel: typeof rehacerNivel;
}

let motor: MotorCreador | null = null;

export const registrarMotorCreador = (m: MotorCreador) => { motor = m; };

export const motorCreador = (): MotorCreador | null => motor;

export const SIN_MOTOR = 'El creador aún no se ha cargado: vuelve a intentarlo';
