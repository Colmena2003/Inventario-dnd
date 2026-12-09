import type { Novedad } from '../novedades';

export default {
  id: '2026-12-09-1800',
  titulo: 'Terminar el turno vuelve a funcionar',
  cambios: [
    { tipo: 'arreglo', texto: 'Los jugadores vuelven a poder terminar su turno en el combate: la web lo rechazaba con «Solo el DM lleva la iniciativa».' },
    { tipo: 'cambio', texto: 'El Máster siempre puede pasar el turno, también el de un jugador. El botón de la barra de mano dice de quién es el turno que va a pasar.' },
  ],
} satisfies Novedad;
