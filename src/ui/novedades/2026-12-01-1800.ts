import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-1800',
  titulo: 'Las fichas en el mapa',
  cambios: [
    { tipo: 'nuevo', texto: 'Las fichas ya están en el tablero: cada personaje y cada criatura con su token, del tamaño de lo que ocupa, con su nombre debajo, sus condiciones, el anillo azul si se concentra y la altura si vuela.' },
    { tipo: 'nuevo', texto: 'Cada jugador arrastra la ficha de su personaje, que cae en su casilla; los demás la ven moverse al momento. La de otro no se puede coger.' },
    { tipo: 'nuevo', texto: 'El Máster pone a los personajes arrastrándolos desde la columna del grupo y a las criaturas desde la nueva pestaña «Criaturas», cuantas quiera y, si quiere, escondidas. Lo escondido no les llega a los jugadores.' },
    { tipo: 'nuevo', texto: 'Para elegir varias fichas, arrastra sobre el mapa vacío (el mapa se mueve con el botón de en medio, con la barra espaciadora pulsada o con el dedo) o usa Mayús + clic. Debajo sale una barrita y con el clic derecho, el menú: esconder, bloquear, altura, duplicar y quitar. Doble clic abre la hoja del personaje o el bloque de la criatura.' },
    { tipo: 'nuevo', texto: 'En el engranaje, el Máster puede parar el movimiento de todos un momento; sale una cinta arriba mientras tanto.' },
    { tipo: 'nuevo', texto: 'Una regla de mesa más: qué ven los jugadores de la vida de los monstruos (solo la barra, la barra y los puntos de vida, o nada).' },
  ],
} satisfies Novedad;
