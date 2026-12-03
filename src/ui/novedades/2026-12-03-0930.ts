import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-0930',
  titulo: 'Los tipos de daño, como en Baldur\'s Gate 3',
  cambios: [
    { tipo: 'cambio', texto: 'Cada tipo de daño sale con su icono de Baldur\'s Gate 3 y su color del juego (fuego naranja, frío celeste, fuerza roja, trueno morado, los físicos en gris…) allí donde se nombre: las ventanas del tablero, el registro de tiradas, aplicar daño, las resistencias de la ficha, el compendio y los objetos. Los dados del daño ruedan en esos mismos colores.' },
    { tipo: 'cambio', texto: 'La ventana de un arma, un conjuro o un rasgo enseña el daño como el juego: «10~33 Daño» en grande, un montón de dados a la izquierda y una línea por cada parte con su color y su icono («1d8+5 Cortante», «+1d4 Fuego»…).' },
    { tipo: 'nuevo', texto: 'En las descripciones, el daño que nombran va en el color de su tipo («1-4 de daño de frío» en azul). La ventana de un objeto enseña su rareza con el nombre en su color y los conjuros que te enseña, con su icono, su escuela y su nivel.' },
    { tipo: 'cambio', texto: 'Las condiciones (cegado, envenenado, derribado…) vuelven a sus iconos de siempre.' },
  ],
} satisfies Novedad;
