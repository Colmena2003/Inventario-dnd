import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1800',
  titulo: 'El tablero, en el móvil en horizontal',
  cambios: [
    { tipo: 'cambio', texto: 'Con el móvil en horizontal, la letra y los botones del tablero salen casi un tercio más grandes, y la barra de mano va en una sola fila para dejar más mapa a la vista.' },
    { tipo: 'arreglo', texto: 'También en horizontal: la bandeja de dados se salía por arriba, el registro casi no dejaba ver las tiradas y tapaba el botón del Máster de pasar turno, y la letra de la ficha no se leía.' },
  ],
} satisfies Novedad;
