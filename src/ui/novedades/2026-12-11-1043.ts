import type { Novedad } from '../novedades';

export default {
  id: '2026-12-11-1043',
  titulo: 'Las criaturas del Máster tienen la misma barra que los personajes',
  cambios: [
    { tipo: 'cambio', texto: 'En el tablero, la barra de abajo de una criatura es ya igual que la de un personaje: sus ataques en las casillas de las armas junto al token; sus acciones, adicionales, reacciones, legendarias y pasivas como iconos en la rejilla; sus conjuros en su zona, con los espacios en cuadraditos azules arriba; y las acciones legendarias que le quedan, como rombos dorados junto a ellos.' },
    { tipo: 'nuevo', texto: 'Para el Máster: la barra de las criaturas también se coloca con el candado (mover iconos, quitar, más o menos filas), y lo que hagas vale para todas las de esa ficha del bestiario. Ficha, Anunciar conjuro y Reponer están ahora en la cápsula de la derecha.' },
    { tipo: 'arreglo', texto: 'La barra de movimiento ya no tapa los iconos de la criatura y los botones grandes de abajo han desaparecido.' },
  ],
} satisfies Novedad;
