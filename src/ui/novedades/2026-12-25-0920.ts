import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0920',
  titulo: 'Acciones legendarias de verdad',
  cambios: [
    { tipo: 'nuevo', texto: 'Las acciones legendarias que lanzan un conjuro (Commanding Presence, Sonic Boom…) lo lanzan: se elige a quién en el mapa y se tiran las salvaciones. Antes solo salía su nombre.' },
    { tipo: 'nuevo', texto: 'Las que usan otra acción de la criatura («un ataque de garra o de cola») la usan, y si hay varias se elige cuál. La de Detect de los dragones de 2014 tira Percepción.' },
    { tipo: 'arreglo', texto: 'Las legendarias que no se pueden repetir hasta el próximo turno de la criatura ya no se pueden repetir.' },
    { tipo: 'arreglo', texto: 'Si el Máster lleva a alguien fuera de su turno, el aviso ya no tapa el movimiento.' },
    { tipo: 'arreglo', texto: 'Al elegir a quién lanzar un conjuro, los porcentajes de fichas que están juntas ya no se tapan.' },
  ],
} satisfies Novedad;
