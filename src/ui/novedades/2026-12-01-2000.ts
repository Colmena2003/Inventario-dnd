import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-2000',
  titulo: 'Mapas para todos, el espectador y los rasgos desde el tablero',
  cambios: [
    { tipo: 'arreglo', texto: 'Los jugadores ya ven los mapas de las escenas: antes, si el mapa estaba escondido en Recursos, veían la escena vacía. Los mapas ya no se pueden esconder; los que lo estaban se enseñan solos la próxima vez que el Máster abra la Mesa.' },
    { tipo: 'nuevo', texto: 'Un espectador ve siempre en el tablero la escena donde hay más personajes, y cambia solo cuando el grupo se mueve.' },
    { tipo: 'arreglo', texto: 'Los rasgos que se aplican solos (la Furia, Segundo aliento, Imposición de manos, las maniobras…) funcionan igual desde la barra del tablero que desde el cofre: gastan su uso y ponen su efecto, con el daño de la Furia incluido.' },
    { tipo: 'arreglo', texto: '«Gastar un uso» en la barra del tablero devolvía un uso en vez de gastarlo.' },
    { tipo: 'nuevo', texto: 'Los ataques que dan los rasgos (el mordisco, las garras y la cola de la Senda de la Bestia, la Cuchilla psíquica…) salen en la barra del tablero junto a las armas.' },
  ],
} satisfies Novedad;
