// El mando del tablero para lo que vive fuera de él (el buscador rápido, ui/BuscadorRapido.tsx): qué fichas ve quien
// mira, centrar una y abrir otra escena. Lo pone EsqueletoMesa mientras está en pantalla.

import type { FichaVista } from '../../domain/fichasVista';

export interface MandoMesa {
  /** Las fichas de la escena abierta que ve quien mira (las de la niebla o escondidas no le llegan). */
  fichas: () => FichaVista[];
  centrar: (actorId: string) => void;
  /** Abre esa escena solo para el Máster, como el ojo del cajón de escenas. */
  verEscena: (escenaId: string) => void;
}

let mando: MandoMesa | null = null;
export const mandoMesa = () => mando;
export function ponerMando(m: MandoMesa): () => void {
  mando = m;
  return () => { if (mando === m) mando = null; };
}
