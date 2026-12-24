import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2034',
  titulo: 'Música de la mesa, sin salir de la web',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster tiene un botón de música en la tira de la Mesa: prepara listas (taberna, viaje, combate…) pegando enlaces de YouTube y pone la canción para todos a la vez.' },
    { tipo: 'nuevo', texto: 'En la lista, la canción que suena lleva un botón para pararla, y al pulsar lo que suena (arriba) el panel vuelve a su lista.' },
    { tipo: 'nuevo', texto: 'Todos oís la misma canción por el mismo sitio, aunque entréis tarde. La música sigue si pasas al cofre.' },
    { tipo: 'nuevo', texto: 'Música automática: el Máster elige una lista para los combates y otra para cada escena. Al empezar un combate suena la suya y al acabar vuelve lo de antes, por donde iba; al llevar al grupo a una escena, suena la de esa escena.' },
    { tipo: 'nuevo', texto: 'Cada uno pone su volumen o la silencia desde el mismo botón, sin cambiarla para los demás. Si el navegador no deja sonar, pulsa «Activar música».' },
    { tipo: 'arreglo', texto: 'Con la barra de abajo escondida, la tira de la izquierda ya no tapa la moneda de «Ir al cofre».' },
  ],
} satisfies Novedad;
