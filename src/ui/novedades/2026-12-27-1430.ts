import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1430',
  titulo: 'Mapas que cambian en plena partida',
  cambios: [
    { tipo: 'nuevo', texto: 'Una escena puede tener varios momentos: el puente entero y el puente caído, la sala antes y después del incendio. El Máster cambia de uno a otro con un clic y el mapa se funde delante de todos, sin mover las fichas ni la cámara.' },
    { tipo: 'nuevo', texto: 'Máster: suelta la segunda imagen sobre el mapa y elige «Otro momento». Cada uno lleva sus muros, luces y terreno, y se prepara sin que la party vea nada hasta que lo enseñas.' },
    { tipo: 'nuevo', texto: 'Un objeto del mapa puede salir en todos los momentos o solo en los que elijas.' },
  ],
} satisfies Novedad;
