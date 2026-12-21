import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-2110',
  titulo: 'Visión y luz en la Mesa: más rápida, con color y con sus reglas',
  cambios: [
    { tipo: 'cambio', texto: 'En los mapas con muchos muros la visión va mucho más fluida, y ya no se repinta con cada tirada o cada cambio de vida.' },
    { tipo: 'nuevo', texto: 'De noche, las luces tiñen el mapa con su color (antorchas y velas, cálidas) y lo que solo ves con visión en la oscuridad sale en gris, sin color.' },
    { tipo: 'nuevo', texto: 'Atacar a quien no ves (detrás de un muro o a oscuras) es con desventaja, y atacar a quien no te ve, con ventaja. Vale para armas, conjuros y criaturas.' },
    { tipo: 'cambio', texto: 'Al esconderte, un enemigo tras un muro o a oscuras ya no te descubre, y el aviso dice quién te tiene a la vista (lo decide la mesa).' },
    { tipo: 'nuevo', texto: 'Lo que tu personaje ha explorado de cada escena se guarda en la campaña: lo verás igual desde el móvil o desde el ordenador.' },
  ],
} satisfies Novedad;
