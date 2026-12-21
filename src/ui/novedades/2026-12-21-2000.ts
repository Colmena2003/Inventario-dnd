import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-2000',
  titulo: 'Tiendas: rebajas y reposición diaria',
  cambios: [
    { tipo: 'nuevo', texto: 'Rebajas en las tiendas: el Máster pone un descuento para toda la tienda, para una categoría (pociones, armaduras…) o solo para un personaje. Se suma al descuento o recargo de la reputación de la ciudad y se ve tachado en el escaparate.' },
    { tipo: 'nuevo', texto: 'Reposición diaria: en cada artículo se puede marcar cuántos vuelve a haber. Cuando el reloj de la campaña pasa a un día nuevo, la tienda se repone sola hasta esa cantidad.' },
  ],
} satisfies Novedad;
