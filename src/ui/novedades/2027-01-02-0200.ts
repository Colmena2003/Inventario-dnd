import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0200',
  titulo: 'Avisos al perder la conexión',
  cambios: [
    { tipo: 'cambio', texto: 'Si se corta la conexión, sale un aviso y otro al recuperarla. En el tablero queda además un botón rojo a la izquierda mientras dura. Lo que hagas se guarda y se envía al volver.' },
    { tipo: 'arreglo', texto: 'Si el tablero o un mapa del Atlas no se llegan a bajar por un corte, se abren solos al volver. Antes decía que probaras con otro navegador.' },
  ],
} satisfies Novedad;
