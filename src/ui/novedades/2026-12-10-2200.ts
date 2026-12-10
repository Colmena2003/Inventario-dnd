import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-2200',
  titulo: 'Cofres de botín: se abren a la vez para toda la party',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando el Máster enseña un cofre, aparece arriba en la pantalla de todos con el botón «Abrir». Un clic y se abre para toda la party a la vez: el cofre tiembla, brilla con el color de lo mejor que lleva, se abre la tapa y salen los objetos uno a uno, de menos a más raro.' },
    { tipo: 'nuevo', texto: 'Lo que sale va solo al alijo de la party y las monedas al tesoro común; queda anotado en el registro.' },
    { tipo: 'nuevo', texto: 'La apertura se puede adelantar con un clic o Espacio, saltar al resumen o ponerla en «Rápida» o «Al momento» (se recuerda). Tras varios cofres seguidos pasa sola a rápida, y con el movimiento reducido del sistema no tiembla nada.' },
    { tipo: 'nuevo', texto: 'Cada rareza se distingue sin depender del color: forma de gema, nombre escrito, muescas en la carta, y se lee en voz alta para quien use lector de pantalla.' },
    { tipo: 'nuevo', texto: 'Un cofre cerrado con llave no se puede abrir hasta que el Máster quite la llave.' },
    { tipo: 'nuevo', texto: 'Para el Máster, en la Mesa («Cofres»): cinco tiers (arcón de madera, cofre herrado, de plata, relicario dorado y arca rúnica) con tinte a elegir. Dentro van objetos fijos, objetos al azar de una carpeta, etiqueta o categoría de la biblioteca (con la probabilidad de cada rareza según el tier) y monedas con dados («2d6 × 10»).' },
    { tipo: 'nuevo', texto: 'Para el Máster: ves lo que saldrá antes de enseñarlo, relanzas una línea o todo, y fijas lo que te guste. O marca «Sorpresa también para mí» y se sortea al abrirlo. Nadie más puede ver qué hay dentro.' },
  ],
} satisfies Novedad;
