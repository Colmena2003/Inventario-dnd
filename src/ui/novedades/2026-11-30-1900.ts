import type { Novedad } from '../novedades';

export default {
  id: '2026-11-30-1900',
  titulo: 'Señalar en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'En el tablero de la Mesa ves el puntero de los demás, con su nombre y el color de su personaje.' },
    { tipo: 'nuevo', texto: 'Alt + clic (o mantener el dedo quieto en tableta) hace un ping: unos aros de tu color que ven todos los que están en la misma escena.' },
    { tipo: 'nuevo', texto: 'Para el Máster, en el engranaje del mapa: «Seguid mi cámara» (los jugadores ven lo mismo que tú) y «Ver como jugador». Con Mayús + Alt + clic, el ping lleva la vista de todos a ese punto.' },
  ],
} satisfies Novedad;
