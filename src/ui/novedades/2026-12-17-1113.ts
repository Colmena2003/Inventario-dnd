import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1113',
  titulo: 'Sabes cuándo te toca, y refuerzos en un momento',
  cambios: [
    { tipo: 'nuevo', texto: 'Mientras esperas tu turno, el reloj de la barra de mano dice cuántos turnos faltan para el tuyo; al pasar el ratón, después de quién vas.' },
    { tipo: 'nuevo', texto: 'Si estás en otra pestaña del navegador, el título de la Mesa te avisa cuando te toca o cuando hay que tirar iniciativa.' },
    { tipo: 'nuevo', texto: 'Máster: al poner criaturas en el mapa puedes teclear cuántas e Intro. Con un combate montado entran ya en él, a falta de su iniciativa; si no quieres, desmarca la casilla.' },
    { tipo: 'cambio', texto: 'Al empezar un combate, el mapa se acerca a quien actúa en vez de quedarse con las fichas diminutas.' },
    { tipo: 'arreglo', texto: 'El botón «Tirar iniciativa» salía en blanco y los botones de los cajones del Máster, demasiado grandes.' },
    { tipo: 'arreglo', texto: 'Si agarras tu ficha nada más entrar en la escena, el mapa ya no se mueve debajo del ratón.' },
  ],
} satisfies Novedad;
