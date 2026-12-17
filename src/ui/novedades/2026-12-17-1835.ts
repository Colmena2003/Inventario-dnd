import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1835',
  titulo: 'Textos que ya no salen cortados ni tapados',
  cambios: [
    { tipo: 'arreglo', texto: 'En el tablero, mientras el Máster no lo ha montado, el aviso «Cuando el Máster monte el tablero, la partida se verá aquí» sale arriba y se lee entero: antes lo tapaba el recuadro de acciones y solo se veía «Cuando e».' },
    { tipo: 'arreglo', texto: 'El buscador de la barra de arriba es un poco más ancho y se lee «Buscar objetos…» entero.' },
    { tipo: 'arreglo', texto: 'La casilla del chat dice «Mensaje o tirada: 1d20+5» y cabe entera. Los atajos (ventaja, desventaja, tiradas ocultas, mensajes privados) siguen saliendo al dejar el ratón encima.' },
  ],
} satisfies Novedad;
