import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0144',
  titulo: 'Barra de mano con los iconos de Baldur\'s Gate 3',
  cambios: [
    { tipo: 'nuevo', texto: 'Las acciones comunes (Correr, Retirarse, Esquivar, Esconderse, Ayudar, Buscar, Preparar, Usar un objeto…) son iconos de Baldur\'s Gate 3 dentro de la barra, junto a tus rasgos, y se ven siempre, no solo en combate. Se pueden mover o quitar con el candado, como los demás.' },
    { tipo: 'nuevo', texto: 'Empujar y Agarrar ocupan los huecos de las armas que no llevas; si no caben, van a la barra.' },
    { tipo: 'cambio', texto: 'Los costes de cada icono usan los de Baldur\'s Gate 3: círculo verde (acción), triángulo naranja (adicional) y estrella violeta (reacción).' },
    { tipo: 'cambio', texto: 'Junto al token sale el emblema de tu clase de Baldur\'s Gate 3, el mismo de la ficha, bajo la CA.' },
    { tipo: 'arreglo', texto: 'En combate, el movimiento flota encima de las armas y ya no empuja la barra: los objetos no se montan sobre el botón de Pasar turno.' },
    { tipo: 'nuevo', texto: 'Las criaturas del Máster también tienen sus acciones comunes en su barra.' },
  ],
} satisfies Novedad;
