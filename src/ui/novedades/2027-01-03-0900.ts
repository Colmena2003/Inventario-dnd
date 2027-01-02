import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0900',
  titulo: 'Las pantallas del Máster, en tableta y móvil',
  cambios: [
    { tipo: 'arreglo', texto: 'La ficha de una criatura y la de un PNJ enseñan sus datos: la imagen ocupaba casi toda la pantalla.' },
    { tipo: 'cambio', texto: 'En el compendio de criaturas se ve el doble de la lista mientras no eliges una, y el bestiario va a dos columnas en tableta.' },
    { tipo: 'arreglo', texto: 'Buscar ya no se mete debajo del botón de Ajustes, los botones para añadir cosas a un cofre caben en el móvil y la pantalla no se queda corrida a un lado al escribir.' },
  ],
} satisfies Novedad;
