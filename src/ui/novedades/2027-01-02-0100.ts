import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0100',
  titulo: 'Objetos sin identificar en la party',
  cambios: [
    { tipo: 'arreglo', texto: 'Si alguien lleva un objeto sin identificar, los demás jugadores pueden seguir jugando. Antes el servidor les rechazaba todo con «Ese objeto es de otro personaje».' },
    { tipo: 'arreglo', texto: 'Puedes ocultar de la biblioteca un objeto tuyo aunque otro personaje tenga uno igual.' },
  ],
} satisfies Novedad;
