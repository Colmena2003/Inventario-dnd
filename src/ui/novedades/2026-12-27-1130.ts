import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1130',
  titulo: 'Imágenes desde el iPad y Safari',
  cambios: [
    { tipo: 'arreglo', texto: 'Las fotos y los mapas que se suben desde un iPad o desde Safari se guardan comprimidos: ocupan mucho menos sitio de la campaña y cargan antes. Las imágenes con fondo transparente lo conservan.' },
    { tipo: 'arreglo', texto: 'En un Mac, la tecla de borrar también quita los objetos seleccionados en la Biblioteca.' },
  ],
} satisfies Novedad;
