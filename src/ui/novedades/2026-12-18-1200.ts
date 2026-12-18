import type { Novedad } from '../novedades';

export default {
  id: '2026-12-18-1200',
  titulo: 'Los objetos mágicos llegan al compendio',
  cambios: [
    { tipo: 'nuevo', texto: 'Nuevo apartado «Objetos mágicos» en el compendio: más de 1.750 objetos de los libros oficiales de 2014 y 2024, muchos con su dibujo. Se filtran por rareza, tipo, sintonización, maldición y libro, y con un clic van a tu inventario.' },
    { tipo: 'nuevo', texto: 'Al ponértelos hacen lo suyo cuando el libro da un número fijo: CA, salvaciones, características, resistencias, velocidad, daño extra… Los que tienen cargas entran llenos, y los conjuros que lanzan salen en tu barra del tablero con las cargas que gasta cada uno. Lo que depende de una situación se queda en su descripción.' },
    { tipo: 'nuevo', texto: 'Las armas y armaduras «+1», «+2», Flame Tongue y parecidas se hacen sobre la que tú elijas. También puedes buscarlas ya hechas: escribe «+1 longsword».' },
    { tipo: 'nuevo', texto: 'Para el Máster: en un cofre de botín, el buscador encuentra también los objetos del compendio, normales y mágicos. Se guardan en tu Biblioteca, en la carpeta «Del compendio», y la party no los ve hasta abrir el cofre. Al montar una tienda también se pueden buscar los mágicos.' },
    { tipo: 'arreglo', texto: 'Lo que solo cuenta sin armadura o sin escudo (Bracers of Defense, Robe of the Archmagi) ya lo tiene en cuenta la CA.' },
  ],
} satisfies Novedad;
