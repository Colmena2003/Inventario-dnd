import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-2330',
  titulo: 'Shillelagh y Grease',
  cambios: [
    { tipo: 'nuevo', texto: 'Shillelagh cambia de verdad tu bastón o tu clava: el dado nuevo y tu característica de conjuros salen ya en el ataque.' },
    { tipo: 'nuevo', texto: 'Grease deja terreno difícil y derriba a quien falle, también al entrar o al acabar su turno dentro.' },
    { tipo: 'arreglo', texto: 'Moonbeam, Thunderwave, Witch Bolt y otros ya no te piden hacer a mano cosas que la app hace sola.' },
  ],
} satisfies Novedad;
