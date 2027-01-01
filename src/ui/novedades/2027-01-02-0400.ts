import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0400',
  titulo: 'Casillas de número',
  cambios: [
    { tipo: 'arreglo', texto: 'Las casillas de número ya no cambian mientras escribes. Antes, borrar un 1 para poner 5 dejaba 15. Ahora se corrigen al salir de la casilla.' },
  ],
} satisfies Novedad;
