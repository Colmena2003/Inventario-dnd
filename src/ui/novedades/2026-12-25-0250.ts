import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0250',
  titulo: 'Un mapa que no carga ya no tira el tablero',
  cambios: [
    { tipo: 'arreglo', texto: 'Si la imagen del mapa no llegaba (un corte de internet, un archivo borrado), desaparecía el tablero entero con sus fichas hasta recargar. Ahora se reintenta sola; si no hay manera, el tablero sigue y sale un botón para volver a probar.' },
    { tipo: 'cambio', texto: 'Al crear una campaña, si ya has escrito algo, pregunta antes de cerrarse.' },
  ],
} satisfies Novedad;
