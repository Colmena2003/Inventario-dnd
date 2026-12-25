import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-2000',
  titulo: 'Entrar y andar por un área',
  cambios: [
    { tipo: 'arreglo', texto: 'Spike Growth ya no hace daño a quien está quieto: hace 2d4 por cada 5 pies que se anda dentro, también si te empujan. La app cuenta los pies.' },
    { tipo: 'cambio', texto: 'En combate, cruzar un área como Moonbeam o Web avisa aunque acabes fuera, una vez por turno.' },
    { tipo: 'cambio', texto: 'Los abrojos, las bolas de metal y las trampas avisan solos cuando alguien los pisa.' },
  ],
} satisfies Novedad;
