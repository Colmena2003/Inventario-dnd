import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-1130',
  titulo: 'Suerte, Inspiración bárdica y Palabras cortantes en un clic',
  cambios: [
    { tipo: 'nuevo', texto: 'Si llevas la Inspiración bárdica de tu bardo, en tus tiradas con d20 sale un botón «Inspiración +1d8»: un clic, se tira el dado, se suma y la inspiración se gasta.' },
    { tipo: 'nuevo', texto: 'El bardo con Palabras cortantes ve «Palabras cortantes −1d8» en las tiradas de los demás (las de las criaturas, sobre todo): resta su dado y gasta un uso de Inspiración bárdica. También vale en el ataque de una criatura mientras espera reacciones: si ya no te da, no te llega el golpe.' },
    { tipo: 'nuevo', texto: 'Con la dote Suerte sale «Suerte (3)» en tus tiradas con d20 y en el ataque de una criatura contra ti que aún espera. En 2014 tira otro d20 y se queda el mejor para ti (el peor para quien te ataca); en 2024 da ventaja, o desventaja a quien te ataca. Gasta un punto.' },
    { tipo: 'cambio', texto: 'Los botones solo salen cuando se pueden usar y en las tiradas recientes; para todo lo demás sigue el «±».' },
  ],
} satisfies Novedad;
