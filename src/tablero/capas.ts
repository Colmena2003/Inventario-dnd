// Las capas del tablero (B1), fijas por tipo y siempre en este orden, de abajo arriba. Cada cosa que se pone en el mapa
// va a la capa de su tipo; la del Máster lleva lo que los jugadores no ven (decisión A.6 §3: el servidor no se lo
// manda) y él la ve semitransparente. Puro.

export type IdCapa = 'mapa' | 'cuadricula' | 'dibujo' | 'fichas' | 'notas' | 'vision' | 'niebla' | 'master' | 'puntero';

export const CAPAS: readonly { id: IdCapa; nombre: string; soloDm?: true }[] = [
  { id: 'mapa', nombre: 'Mapa' },
  { id: 'cuadricula', nombre: 'Cuadrícula' },
  { id: 'dibujo', nombre: 'Dibujo' },
  { id: 'fichas', nombre: 'Fichas' },
  { id: 'notas', nombre: 'Notas' },
  { id: 'vision', nombre: 'Visión y luz' },
  { id: 'niebla', nombre: 'Niebla' },
  { id: 'master', nombre: 'Capa del Máster', soloDm: true },
  { id: 'puntero', nombre: 'Puntero' },
];

/** Lo opaca que ve el Máster su capa: lo bastante para saber qué hay sin confundirlo con lo que ven todos. */
export const ALFA_CAPA_MASTER = 0.5;

/** Si la capa se pinta y con qué opacidad, según quién mira. */
export function visibilidadCapa(id: IdCapa, esDm: boolean, opciones: { cuadricula?: boolean } = {}): { visible: boolean; alfa: number } {
  if (id === 'master') return { visible: esDm, alfa: ALFA_CAPA_MASTER };
  if (id === 'cuadricula') return { visible: opciones.cuadricula !== false, alfa: 1 };
  return { visible: true, alfa: 1 };
}
