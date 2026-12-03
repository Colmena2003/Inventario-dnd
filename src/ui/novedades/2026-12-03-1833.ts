import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-1833',
  titulo: 'Editar una ficha del mapa, con Mayús',
  cambios: [
    { tipo: 'cambio', texto: 'En el tablero, un clic en una ficha solo la elige y la mueve: ya no saca el borde azul, el giro ni su barrita. Para editarla (tamaño, giro, al combate, altura, esconder, bloquear…), pulsa Mayús + clic; con más Mayús + clic añades o quitas otras fichas. El clic derecho sigue sacando su menú.' },
  ],
} satisfies Novedad;
