// Los dibujos de los sellos de lacre del tablero de investigación (domain/investigacion.ts): game-icons.net, viewBox
// 512×512, CC BY 3.0 (créditos en ui/iconosJuego.ts). Todos salen de los que ya tenía la app.

import type { DibujoSello } from '../../domain/investigacion';
import { ICONO_MARCA } from '../atlas/iconosAtlas';
import { UI } from '../iconos';
import { ICONOS, JUEGO } from '../iconosJuego';

/** El trazo de cada dibujo ('liso': sin dibujo, solo el lacre con su aro). */
export const DIBUJO_SELLO: Record<Exclude<DibujoSello, 'liso'>, string> = {
  interrogacion: JUEGO.desconocida,
  calavera: UI.calavera,
  ojo: UI.ojo,
  corona: UI.corona,
  espada: ICONOS.sword,
  escudo: UI.escudoCa,
  corazon: UI.corazon,
  pergamino: ICONOS.scroll,
  estrella: UI.estrella,
  rayo: UI.rayo,
  gema: ICONO_MARCA.gema,
  cofre: JUEGO.cofre,
  aviso: UI.alerta,
  persona: ICONO_MARCA.pnj,
};
