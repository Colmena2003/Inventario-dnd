// La vida dentro del token (ui/Token.tsx): una capa roja que sube desde abajo hasta la parte de vida que queda y, si se
// puede ver, la cifra «40/59 (8)». Tres modos, pensados para que el Máster elija en los ajustes de la mesa qué ven los
// jugadores (aún no está esa opción: de momento manda `modoVidaPorDefecto`):
//   · 'cifras': la capa exacta y los números;
//   · 'barra':  solo la capa, a cuartos (que no se pueda medir la vida exacta mirándola);
//   · 'oculta': ni capa ni números.

export type ModoVida = 'cifras' | 'barra' | 'oculta';

export const MODOS_VIDA: { id: ModoVida; nombre: string }[] = [
  { id: 'cifras', nombre: 'La barra de vida y los puntos de vida' },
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

export type TonoVida = 'sano' | 'herido' | 'grave' | 'caido';

export interface VidaToken {
  /** Alto de la capa roja, de 0 a 1 (null: no se pinta). */
  capa: number | null;
  /** Lo que ocupan los temporales encima de la capa, de 0 a 1 (solo con cifras). */
  temporales: number;
  /** «40/59», o null si no se enseñan las cifras. */
  cifra: string | null;
  /** Los PV temporales que se escriben al lado de la cifra (0: ninguno). */
  extra: number;
  tono: TonoVida | null;
}

const entre01 = (x: number) => Math.max(0, Math.min(1, x));

export function vidaDelToken(modo: ModoVida, pv: number, max: number, temp = 0): VidaToken {
  if (modo === 'oculta') return { capa: null, temporales: 0, cifra: null, extra: 0, tono: null };
  const parte = max > 0 ? entre01(pv / max) : 0;
  const tono: TonoVida = pv <= 0 ? 'caido' : parte > 0.5 ? 'sano' : parte > 0.25 ? 'herido' : 'grave';
  if (modo === 'barra') return { capa: Math.ceil(parte * 4) / 4, temporales: 0, cifra: null, extra: 0, tono };
  const extra = Math.max(0, Math.floor(temp));
  return {
    capa: parte,
    temporales: max > 0 ? Math.min(1 - parte, extra / max) : 0,
    cifra: `${Math.max(0, pv)}/${max}`,
    extra,
    tono,
  };
}
