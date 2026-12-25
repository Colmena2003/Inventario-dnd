import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0230',
  titulo: 'Las notas del diario a medio escribir se conservan',
  cambios: [
    { tipo: 'cambio', texto: 'Si estás escribiendo en el diario y te vas a otra pantalla, al volver sigue ahí lo escrito. Si abres otra página, pregunta antes de dejarla sin guardar.' },
    { tipo: 'cambio', texto: 'También preguntan antes de cerrarse con cambios las notas del tablero de investigación, los sitios del Atlas y los rasgos de la ficha.' },
  ],
} satisfies Novedad;
