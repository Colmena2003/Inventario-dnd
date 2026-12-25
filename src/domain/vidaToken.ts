// La vida dentro del token (ui/Token.tsx): un velo rojo que sube desde abajo y tapa la parte de vida que LE FALTA (con
// toda la vida no hay velo; a 0 PV lo cubre entero) y, si se puede ver, la cifra «40/50 (8)». Tres modos, pensados para
// que el Máster elija en los ajustes de la mesa qué ven los jugadores (aún no está esa opción: de momento manda
// `modoVidaPorDefecto`):
//   · 'cifras': el velo exacto y los números;
//   · 'barra':  solo el velo, a cuartos (que no se pueda medir la vida exacta mirándolo);
//   · 'oculta': ni velo ni números.

export type ModoVida = 'cifras' | 'barra' | 'oculta';

export const MODOS_VIDA: { id: ModoVida; nombre: string }[] = [
  { id: 'cifras', nombre: 'La barra de vida y los puntos de golpe' },
  { id: 'barra', nombre: 'Solo la barra de vida' },
  { id: 'oculta', nombre: 'Nada' },
];

/**
 * Lo que se ve hoy, hasta que haya ajuste: el Máster lo ve todo; de un personaje, todos ven sus cifras; de una
 * criatura, un jugador solo ve la barra.
 */
export function modoVidaPorDefecto({ esDm, esPersonaje }: { esDm: boolean; esPersonaje: boolean }): ModoVida {
  return esDm || esPersonaje ? 'cifras' : 'barra';
}

/**
 * Lo que se ve con la regla de mesa `vidaMonstruos` (reglasMesa.ts): el Máster y los personajes, todo; de una
 * criatura, un jugador ve lo que diga la regla (por defecto, solo la barra).
 */
export function modoVida(regla: ModoVida | undefined, { esDm, esPersonaje }: { esDm: boolean; esPersonaje: boolean }): ModoVida {
  return esDm || esPersonaje ? 'cifras' : regla ?? 'barra';
}

export type TonoVida = 'sano' | 'herido' | 'grave' | 'caido';

export interface VidaToken {
  /** Alto del velo rojo, de 0 a 1: la vida que falta (null: no se pinta). 40/50 → 0,2. */
  perdida: number | null;
  /** «40/50», o null si no se enseñan las cifras. */
  cifra: string | null;
  /** Los PV temporales que se escriben al lado de la cifra (0: ninguno). */
  extra: number;
  tono: TonoVida | null;
}

const entre01 = (x: number) => Math.max(0, Math.min(1, x));

export function vidaDelToken(modo: ModoVida, pv: number, max: number, temp = 0): VidaToken {
  if (modo === 'oculta') return { perdida: null, cifra: null, extra: 0, tono: null };
  const queda = max > 0 ? entre01(pv / max) : 0;
  const tono: TonoVida = pv <= 0 ? 'caido' : queda > 0.5 ? 'sano' : queda > 0.25 ? 'herido' : 'grave';
  // A cuartos de lo que queda (como antes): sin cifras no se puede medir la vida exacta
  if (modo === 'barra') return { perdida: 1 - Math.ceil(queda * 4) / 4, cifra: null, extra: 0, tono };
  return { perdida: 1 - queda, cifra: `${Math.max(0, pv)}/${max}`, extra: Math.max(0, Math.floor(temp)), tono };
}
