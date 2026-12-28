import type { Novedad } from '../novedades';

export default {
  id: '2026-12-28-0930',
  titulo: 'Las compras se juntan con lo que ya llevas',
  cambios: [
    { tipo: 'arreglo', texto: 'Si compras pociones y ya llevabas de las mismas, se suman a tu montón en vez de quedar aparte. Igual con lo que el Máster recupera de la Biblioteca.' },
    { tipo: 'cambio', texto: 'En la Biblioteca, el valor de cada objeto lleva su moneda.' },
  ],
} satisfies Novedad;
