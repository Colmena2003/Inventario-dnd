import type { Novedad } from '../novedades';

export default {
  id: '2026-12-07-1130',
  titulo: 'Regla del tablero, barra de mano y salvaciones de PNJ',
  cambios: [
    { tipo: 'arreglo', texto: 'La regla (M) ya hace tramos con el clic derecho, como al arrastrar una ficha: mientras mides, el clic derecho (o P) fija el tramo y sigues midiendo en otra dirección sumando la distancia. Retroceso quita el último tramo.' },
    { tipo: 'arreglo', texto: 'La barra de mano ya no se mete por debajo del botón de pasar turno ni del dado cuando falta sitio: pone menos columnas.' },
    { tipo: 'arreglo', texto: 'Al marcar una salvación como competente en una criatura o PNJ, su casilla ya no se encoge ni descoloca las de al lado. Lo mismo en las salvaciones del resumen al crear un personaje.' },
  ],
} satisfies Novedad;
