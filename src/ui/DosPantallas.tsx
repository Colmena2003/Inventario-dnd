// Jugar en dos pantallas: el tablero en una ventana y el cofre en otra, a la vez (store/ventanas.ts). El botón va en el
// menú del cofre y al pie de la tira de la Mesa: abre el otro lado en su ventana, para arrastrarla a la otra pantalla, y,
// con las dos abiertas, vuelve a una sola.

import { useAvisar } from './avisos';
import { abrirOtraVentana, juntarVentanas, useOtraVentana } from '../store/ventanas';
import type { Lado } from '../domain/ventanas';
import { HASH_MESA } from './web';

const NOMBRE: Record<Lado, string> = { cofre: 'El cofre', mesa: 'El tablero' };

/** En un móvil no hay otra pantalla a la que llevarse una ventana: hace falta un ratón. */
const conRaton = () => window.matchMedia('(any-pointer: fine)').matches;

export function useDosPantallas(aqui: Lado) {
  const avisar = useAvisar();
  const otra = useOtraVentana();
  const lado: Lado = aqui === 'mesa' ? 'cofre' : 'mesa';
  const alternar = () => {
    if (otra) {
      if (!juntarVentanas(otra)) avisar('La otra ventana la abriste tú: ciérrala desde el navegador');
    } else if (!abrirOtraVentana(lado, HASH_MESA)) {
      avisar('El navegador no ha dejado abrir la ventana: permite las ventanas emergentes de esta web y vuelve a pulsar', true);
    }
  };
  return {
    cabe: !!otra || conRaton(), partida: !!otra, alternar,
    texto: otra ? 'Volver a una ventana' : 'Usar dos pantallas',
    detalle: otra ? 'Cierra la segunda ventana' : `${NOMBRE[lado]}, en otra ventana`,
  };
}

/** Dos pantallas, una detrás de otra. */
export const IconoDosPantallas = ({ size = 22 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
    <path d="M8 4.5h13.5v9H18" /><path d="M2.5 8.5H16v9H2.5z" /><path d="M6.5 20.5H12M9.2 17.5v3" />
  </svg>
);
