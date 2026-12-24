import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2335',
  titulo: 'Al empujar, si hay dos casillas igual de buenas, se elige',
  cambios: [
    { tipo: 'arreglo', texto: 'Si la línea del empuje pasa justo entre dos casillas (el otro está a dos casillas al frente y una al lado), la tarjeta ofrece las dos, «más recto» y «más en diagonal», y el Máster elige. Antes escogía la app, y hacia un lado empujaba recto y hacia el otro en diagonal. Vale también para atraer. Cuando solo hay una casilla clara, todo sigue igual.' },
    { tipo: 'arreglo', texto: 'Quien juega ve en la tarjeta cuál es la vista previa de empujar y cuál la de atraer (Telekinetic): antes las dos ponían lo mismo.' },
  ],
} satisfies Novedad;
