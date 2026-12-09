import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0315',
  titulo: 'El tablero se mueve: cifras de daño, estallidos y áreas arregladas',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando a una ficha del tablero le cambia la vida, la cifra sube flotando sobre ella: en rojo el daño, en verde la curación y en azul los PV temporales, con un destello del mismo color. Se ve en todas las pantallas. De una criatura cuya vida no ves, solo el destello.' },
    { tipo: 'nuevo', texto: 'Las áreas que no se quedan en el mapa (Bola de fuego, Relámpago…) estallan un momento en el tablero de todos, del color de su daño, donde se lanzaron.' },
    { tipo: 'arreglo', texto: 'Los conjuros contra enemigos con área (Confusión, Dormir y Remolino de polvo de 2024, Rociada de naipes…) se pueden lanzar sobre todos los que pilla la plantilla, no solo sobre uno.' },
    { tipo: 'arreglo', texto: 'Los conjuros de un objetivo que traen una luz o un estallido alrededor (Producir llama, Hoja de fuego verde…) ya no abren la plantilla en el tablero.' },
    { tipo: 'arreglo', texto: 'Al recolocar un área que se queda en el mapa (Rayo de luna), no se puede poner más lejos del alcance del conjuro.' },
    { tipo: 'cambio', texto: 'En Ajustes, «Animaciones» apaga también las cifras de daño y los estallidos.' },
  ],
} satisfies Novedad;
