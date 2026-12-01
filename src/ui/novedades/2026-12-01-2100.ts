import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-2100',
  titulo: 'El espacio de las criaturas grandes, bien leído',
  cambios: [
    { tipo: 'arreglo', texto: 'Si un rasgo de una criatura dice cuánto ocupa («occupies a 20-by-20-foot space», «ocupa un espacio de 15 pies»), se coge esa medida y no otra que salga antes en el texto, como la línea de su aliento.' },
  ],
} satisfies Novedad;
