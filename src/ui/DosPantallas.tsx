// Jugar en dos pantallas: el tablero en una ventana y el cofre en otra, a la vez (store/ventanas.ts). El botón va en el
// menú del cofre y al pie de la tira de la Mesa: abre el otro lado en su ventana, para arrastrarla a la otra pantalla, y,
// con las dos abiertas, vuelve a una sola.

import { useAvisar } from './avisos';
import { preguntar } from './preguntar';
import { abrirOtraVentana, juntarVentanas, useOtraVentana } from '../store/ventanas';
import type { Lado } from '../domain/ventanas';
import { HASH_MESA } from './web';

const NOMBRE: Record<Lado, string> = { cofre: 'El cofre', mesa: 'El tablero' };

/** En un móvil no hay otra pantalla a la que llevarse una ventana: hace falta un ratón. */
const conRaton = () => window.matchMedia('(any-pointer: fine)').matches;

/** El navegador no deja abrirla desde el botón: por un enlace o pegando la dirección sí sale, y se reconoce igual. */
const abrirAMano = (url: string, nombre: string) => preguntar({
  titulo: 'Abre tú la segunda ventana',
  texto: (
    <>
      Tu navegador ha bloqueado la ventana. Si ya permites las emergentes de esta web, suele ser una extensión que las bloquea.
      Haz clic derecho en <a className="dos-enlace" href={url} target={nombre}>este enlace</a> y elige «Abrir en una ventana nueva»,
      o copia la dirección y pégala en otra ventana de este mismo navegador. Las dos se reconocen solas.
    </>
  ),
  confirmar: 'Copiar la dirección', cancelar: 'Cerrar',
});

export function useDosPantallas(aqui: Lado) {
  const avisar = useAvisar();
  const otra = useOtraVentana();
  const lado: Lado = aqui === 'mesa' ? 'cofre' : 'mesa';
  const alternar = () => {
    if (otra) {
      if (!juntarVentanas(otra)) avisar('La otra ventana la abriste tú: ciérrala desde el navegador');
      return;
    }
    const { como, url, nombre } = abrirOtraVentana(lado, HASH_MESA);
    if (como === 'pestana') avisar('Se ha abierto en una pestaña: arrástrala fuera del navegador para llevarla a la otra pantalla');
    if (como === 'nada') void abrirAMano(url, nombre).then((copiar) => {
      if (copiar) navigator.clipboard.writeText(url).then(() => avisar('Dirección copiada')).catch(() => avisar('No se pudo copiar la dirección', true));
    });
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
