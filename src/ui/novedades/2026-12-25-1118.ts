import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1118',
  titulo: 'Siete arreglos del tablero',
  cambios: [
    { tipo: 'arreglo', texto: 'Si el Máster ha parado el movimiento y lleva al grupo (o a alguien) a otra escena, el movimiento sigue parado.' },
    { tipo: 'arreglo', texto: 'Un trazo muy largo con el pincel (niebla o figuras) ya no se pierde al soltar: se guarda entero, en varios trozos.' },
    { tipo: 'arreglo', texto: 'La barra espaciadora ya no se queda «pegada» si cambias de ventana con ella pulsada o la sueltas escribiendo: el clic en tu ficha vuelve a moverla a ella, no al mapa.' },
    { tipo: 'arreglo', texto: 'Si el Máster cambia de escena o quita tu ficha mientras la arrastras, el arrastre se acaba: P, Retroceso y el clic derecho vuelven a funcionar y los demás dejan de ver tu ruta.' },
    { tipo: 'arreglo', texto: 'El cartel «El Máster os lleva a…» sale en cada viaje, también si la escena cambia mientras se ve.' },
    { tipo: 'arreglo', texto: 'Dejar pulsado Ctrl+Z deshace un solo paso, no decenas.' },
    { tipo: 'arreglo', texto: 'Con la Mesa abierta en dos pestañas del Máster, lo que el tablero hace solo (llevarse a quien está agarrado, descubrir a quien se esconde) se hace una vez, no dos.' },
  ],
} satisfies Novedad;
