import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-0030',
  titulo: 'La niebla y el tablero, mejor',
  cambios: [
    { tipo: 'arreglo', texto: 'Con la niebla (o la regla, o el terreno difícil) encendida, el botón de la rueda sigue moviendo el mapa. También encima de una ficha, y con Espacio + arrastrar.' },
    { tipo: 'arreglo', texto: 'La niebla tapa el terreno difícil: los jugadores no ven el que queda debajo y el Máster lo ve apagado, como el resto del mapa tapado.' },
    { tipo: 'arreglo', texto: 'La guía de movimiento o la regla de otro ya no se ve encima de la niebla: se corta donde entra en ella, y la ficha fantasma solo sale si cae a la vista.' },
    { tipo: 'arreglo', texto: 'El Máster que va al Cofre y vuelve a la Mesa sigue en el mapa en el que estaba, y con la misma vista.' },
  ],
} satisfies Novedad;
