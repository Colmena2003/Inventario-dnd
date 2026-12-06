import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0421',
  titulo: 'Los conjuros viajan por el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'Al lanzar un conjuro, un haz de luz del color del conjuro sale de quien lo lanza hacia cada objetivo del tablero (rojo anaranjado el fuego, verde la curación, dorado lo demás) y destella al llegar. Si es un área que estalla, va hacia su centro. En todas las pantallas, solo hacia las fichas que cada uno ve.' },
  ],
} satisfies Novedad;
