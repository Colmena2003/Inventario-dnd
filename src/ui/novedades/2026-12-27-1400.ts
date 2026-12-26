import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1400',
  titulo: 'Objetos en el mapa',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster puede soltar cualquier imagen sobre el mapa y se convierte en un objeto: un huevo de dragón, un carro, un puente. Lo mueve, lo estira, lo gira, lo esconde y lo quita cuando hace falta.' },
    { tipo: 'nuevo', texto: 'Un objeto puede ir en el suelo, debajo de las fichas, o taparlas, como el tejado de una casa.' },
    { tipo: 'nuevo', texto: 'Máster: están en «Objetos del mapa», en la tira de la izquierda, con las imágenes que ya has subido. Los escondidos no le llegan a nadie más.' },
  ],
} satisfies Novedad;
