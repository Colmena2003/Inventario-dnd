import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-2345',
  titulo: 'El tablero va más suelto y gasta menos',
  cambios: [
    { tipo: 'cambio', texto: 'El mapa solo se redibuja cuando algo cambia: con la mesa quieta, el ordenador (y la batería de la tableta) descansa.' },
    { tipo: 'cambio', texto: 'Arrastrar una ficha va fino: ya no se recalcula toda la pantalla a cada movimiento del ratón.' },
    { tipo: 'cambio', texto: 'La comprobación de cada medio minuto ya no hace trabajar de más a la Mesa.' },
  ],
} satisfies Novedad;
