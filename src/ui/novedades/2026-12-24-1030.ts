import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-1030',
  titulo: 'La Mesa, más cómoda para el Máster',
  cambios: [
    { tipo: 'cambio', texto: 'Adiós al menú desplegable de la izquierda del tablero: ahora hay una tira fija con todo a un clic. Arriba, lo del Máster (escenas, criaturas, botín y tiendas, y «Preparar la partida»); luego la flecha, la mano, medir, terreno, niebla, muros y figuras; después lo que ven los jugadores; el diario y el buscador; y abajo la vista del mapa (cuadrícula, pantalla completa, visión y luz), deshacer, la hora, la campaña y los ajustes. Ya no hay dos engranajes iguales.' },
    { tipo: 'nuevo', texto: 'El Máster enciende y apaga «Ver como jugador», «Seguid mi cámara» y «Parar el movimiento» desde la tira, y ve de un vistazo si están puestos (parar el movimiento se pone en rojo).' },
    { tipo: 'nuevo', texto: '«Botín y tiendas» también está en la tira, y cuando en la escena da el sol sale además «Pintar la sombra».' },
    { tipo: 'nuevo', texto: 'En el cajón de Criaturas del tablero se busca también en el compendio oficial: escribe el nombre (en inglés) y «Al mapa» la añade al bestiario y la pone en el tablero de una vez.' },
    { tipo: 'cambio', texto: 'Las pantallas de preparación (mapas, recursos, fichas, bestiario, compendio, PNJ y cofres) van juntas en el botón «Preparar la partida». Para ir al cofre, la moneda de abajo a la izquierda.' },
    { tipo: 'arreglo', texto: 'El registro ya no tapa el candado ni los botones de la barra, el bloque de una criatura no tapa el contador de movimiento y su nombre ya no se parte, en combate el aviso de movimiento parado ya no tapa la cinta de iniciativa, y Esc cierra solo la ventana de arriba, no también el cajón de detrás.' },
  ],
} satisfies Novedad;
