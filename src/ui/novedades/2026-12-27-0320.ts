import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0320',
  titulo: 'Las criaturas sin imagen enseñan su token',
  cambios: [
    { tipo: 'arreglo', texto: 'En el bestiario y en los PNJ, quien no tiene imagen pero sí token sale con su token, en vez de con la calavera o la silueta. También en el bestiario de la party y en el tablero de investigación. Si la imagen no se puede cargar, pasa lo mismo.' },
  ],
} satisfies Novedad;
