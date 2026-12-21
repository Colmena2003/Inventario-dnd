import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1540',
  titulo: 'Reanimador: el compañero sale con sus modificaciones',
  cambios: [
    { tipo: 'nuevo', texto: 'Al añadir el compañero reanimado al bestiario y elegir qué artífice lo trae, sale con las modificaciones que ese artífice eligió en su ficha: Ferocity (su Golpe espantoso hace 1d6), Bloated (Grande, empuja 10 pies y su Estallido de muerte suma tu Inteligencia), Gaunt (velocidad 45, trepa y asusta a quien empiece cerca) y Moist (nada y devuelve daño de ácido).' },
    { tipo: 'nuevo', texto: 'Al llegar al nivel 15 (Superior Modifications), el creador y la subida de nivel piden la tercera modificación del compañero.' },
    { tipo: 'nuevo', texto: 'Desde el nivel 9 de artífice, su Estallido de muerte hace 4d4 y su daño necrótico ignora la resistencia.' },
  ],
} satisfies Novedad;
