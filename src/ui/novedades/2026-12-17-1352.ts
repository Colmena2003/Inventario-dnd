import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1352',
  titulo: 'Tiendas: lo vendido vuelve a los estantes y la CD de la trastienda es secreta',
  cambios: [
    { tipo: 'cambio', texto: 'Lo que vendéis a una tienda (en un trato, en el trueque o lo que pasa un compañero) se queda en sus estantes con su precio y se puede volver a comprar; si ya tenía lo mismo, suma unidades. Lo que aún no habéis identificado no sale a la vista.' },
    { tipo: 'arreglo', texto: 'La puerta de la trastienda ya no dice la CD de la tirada: solo qué hay que tirar. La CD la ve el Máster.' },
  ],
} satisfies Novedad;
