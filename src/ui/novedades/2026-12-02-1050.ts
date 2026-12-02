import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1050',
  titulo: 'El combate, en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster elige fichas en el mapa y pulsa «Al combate» (o la tecla C): entran en la cinta de iniciativa de arriba, en gris, hasta que tiran. Las criaturas se tiran de golpe con «Tirar las criaturas»; cada jugador tira la suya con el botón «Tirar iniciativa» que le sale en la Mesa. Luego, «Empezar».' },
    { tipo: 'nuevo', texto: 'Clic en un retrato de la cinta: la vista va a su ficha. Al pasar el turno, la cámara sigue sola a quien actúa (se apaga en el menú de «Ronda»). Intro termina tu turno y F centra en quien actúa.' },
    { tipo: 'nuevo', texto: 'Lo que toca al empezar tu turno (salvación de muerte, salvaciones de una condición, daño que sigue, regeneración y recargas) sale en tarjetas encima de la barra de mano, cada una con su botón de tirar.' },
    { tipo: 'nuevo', texto: 'La acción, la adicional y la reacción gastadas se ven apagadas en la barra de mano. En el turno de una criatura, el Máster ve en la barra sus acciones con sus dados, sus legendarias, sus reacciones y «Anunciar conjuro».' },
    { tipo: 'nuevo', texto: 'Para el Máster: reloj opcional para cada turno (avisa, no pasa el turno solo) y la guarida, que actúa en la iniciativa 20 cuando una criatura del combate tiene acciones de guarida.' },
  ],
} satisfies Novedad;
