import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-0000',
  titulo: 'Alinear la cuadrícula con bloques de 3 × 3',
  cambios: [
    { tipo: 'cambio', texto: 'Al alinear la cuadrícula con el mapa, cada referencia es siempre un bloque de 3 × 3 casillas: se recuadra de esquina a esquina (el recuadro sale cuadrado y dibuja sus nueve casillas) y ya no hay que escribir cuántas casillas abarca. Se pueden añadir varias, por el centro y las esquinas, y cada una dice en qué zona está.' },
    { tipo: 'nuevo', texto: 'Si te equivocas al marcar una referencia, el clic derecho la borra (también a medio arrastrar).' },
    { tipo: 'arreglo', texto: 'Mientras se alinea, el puntero es la flecha del ratón y no la mano de arrastrar, y las fichas no se interponen: se ve justo dónde se pincha.' },
  ],
} satisfies Novedad;
