import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1000',
  titulo: 'Deshacer cuando otro ha seguido jugando',
  cambios: [
    { tipo: 'arreglo', texto: 'Deshacer ya no pone dos objetos en el mismo sitio del personaje ni pasa del máximo de sintonías si mientras tanto se ha equipado otra cosa: te dice qué hay que quitar antes.' },
    { tipo: 'arreglo', texto: 'Deshacer un mapa del Atlas, un tablero de Investigación o una pieza ya no deja perdido lo que otro haya puesto encima después: primero hay que quitarlo.' },
  ],
} satisfies Novedad;
