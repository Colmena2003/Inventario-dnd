import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-1240',
  titulo: 'Más arreglos de cómo se ve el tablero',
  cambios: [
    { tipo: 'arreglo', texto: 'Telaraña se pinta en el mapa de color blanco seda, no naranja como si fuera fuego.' },
    { tipo: 'cambio', texto: 'Al elegir un conjuro de área, Esc o el clic derecho mientras lo colocas cancelan el conjuro del todo. Si lo estabas recolocando desde su ventana («Colocar el área en el mapa»), vuelves a la ventana como antes.' },
    { tipo: 'arreglo', texto: 'En las fichas sin imagen, la mancha roja de la vida perdida ya no tapa las letras del nombre.' },
    { tipo: 'arreglo', texto: 'Con muchos estados, el «+2» va en la misma fila de iconos y no encima de la ficha.' },
    { tipo: 'arreglo', texto: 'Al alejar el mapa, los nombres de las fichas ya no se montan unos sobre otros: si no caben, terminan en «…».' },
    { tipo: 'arreglo', texto: 'Los iconos de la barra de mano ya no se quedan encendidos después de pulsarlos.' },
  ],
} satisfies Novedad;
