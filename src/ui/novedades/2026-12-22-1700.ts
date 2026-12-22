import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1700',
  titulo: 'Fuera el «±» y los iconos del token, siempre a su tamaño',
  cambios: [
    { tipo: 'cambio', texto: 'Las tiradas del registro ya no llevan el botón «±». Los botones de tus rasgos (Inspiración bárdica, Suerte, Palabras cortantes…) siguen saliendo cuando se pueden usar, ahora en su propia fila y sin tapar el resultado.' },
    { tipo: 'arreglo', texto: 'La antorcha, las condiciones, el candado y la altura guardan su proporción con el token a cualquier zoom.' },
    { tipo: 'arreglo', texto: 'Con las fichas pegadas, el escudo de la CA ya no queda debajo de la de al lado.' },
    { tipo: 'arreglo', texto: 'El registro abierto ya no tapa los iconos de tus estados, y las esquinas de los marcos ya no tapan texto.' },
    { tipo: 'arreglo', texto: 'En tableta, la ficha abierta desde el tablero y las herramientas del Máster caben en la pantalla.' },
    { tipo: 'arreglo', texto: 'En la barra, la velocidad («30 pies») y el medallón de la clase ya no tapan la vida.' },
  ],
} satisfies Novedad;
