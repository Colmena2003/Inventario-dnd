import type { Novedad } from '../novedades';

export default {
  id: '2026-11-30-1740',
  titulo: 'El tablero de la Mesa ya tiene lienzo',
  cambios: [
    { tipo: 'nuevo', texto: 'En la Mesa, el hueco del mapa es ya un tablero de verdad: arrastra para moverte, usa la rueda del ratón para acercar o alejar y, en tableta, un dedo para moverte y dos para hacer zoom.' },
    { tipo: 'nuevo', texto: 'Ajustes del mapa (el engranaje de arriba a la derecha) › «Ver el mapa entero» vuelve a encuadrar el tablero. La cuadrícula, de casillas de 5 pies, se enciende y se apaga en el mismo menú.' },
    { tipo: 'cambio', texto: 'Mientras el Máster no ponga un mapa verás un tablero vacío con su cuadrícula; los mapas y las escenas llegan en la próxima entrega.' },
  ],
} satisfies Novedad;
