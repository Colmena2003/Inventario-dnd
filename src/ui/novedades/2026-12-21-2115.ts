import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-2115',
  titulo: 'La ficha de un objeto se quita al momento',
  cambios: [
    { tipo: 'arreglo', texto: 'Al apartar el ratón de un objeto, su ventana descriptiva se quita al instante, y al pasar al objeto de al lado sale la suya (antes la ventana lo tapaba). Si la descripción es larga, se lee con la rueda del ratón sin salir del objeto.' },
  ],
} satisfies Novedad;
