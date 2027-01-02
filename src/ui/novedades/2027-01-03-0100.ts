import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0100',
  titulo: 'El artífice infunde sus objetos',
  cambios: [
    { tipo: 'nuevo', texto: 'Artífice de 2014: las infusiones se usan desde la ficha. Eliges el objeto, tuyo o del alijo, y se queda con su mejora, sus cargas y sus poderes.' },
    { tipo: 'nuevo', texto: 'La web cuenta cuántos objetos puedes tener infundidos, acaba la infusión más antigua si te pasas y devuelve el objeto a como era.' },
  ],
} satisfies Novedad;
