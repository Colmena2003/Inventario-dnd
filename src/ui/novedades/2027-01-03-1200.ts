import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1200',
  titulo: 'La inspiración del bardo también cura y hace daño',
  cambios: [
    { tipo: 'nuevo', texto: 'Inspiración mágica (bardo de 2014): si un bardo con ese rasgo te da su inspiración, al lanzar un conjuro que cura o hace daño te sale el botón «Inspiración» con su dado. Se suma a uno de los objetivos y el dado se gasta.' },
    { tipo: 'nuevo', texto: 'Si el conjuro tira un ataque, lo decides después de ver el daño, con un botón en esa tirada.' },
  ],
} satisfies Novedad;
