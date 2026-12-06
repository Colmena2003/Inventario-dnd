import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0426',
  titulo: 'Los ataques de las criaturas se ven en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando una criatura ataca, sobre su objetivo sale si «Impacta», si es un «¡Crítico!» (en dorado) o si «Falla» o es una «Pifia», además del daño que le llega.' },
  ],
} satisfies Novedad;
