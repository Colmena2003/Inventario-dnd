import type { Novedad } from '../novedades';

export default {
  id: '2026-12-09-2100',
  titulo: 'Muros, puertas, visión y luz en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster dibuja muros sobre el mapa (W). Las fichas de los jugadores ya no pueden atravesarlos: la ruta se pone en rojo al llegar a un muro.' },
    { tipo: 'nuevo', texto: 'Puertas en el mapa: un clic en su medallón la abre o la cierra. Las que tienen llave solo las abre el Máster, y las secretas parecen un muro más.' },
    { tipo: 'nuevo', texto: 'Visión: si el Máster la enciende en una escena, cada jugador ve solo lo que ven sus fichas. Lo que tapan los muros queda a oscuras, y lo ya explorado se ve en sombra.' },
    { tipo: 'nuevo', texto: 'Luz: cada escena puede estar de día, en penumbra, a oscuras o seguir la hora de la campaña. De noche solo se ve lo que alumbra una luz o lo que alcanza la visión en la oscuridad.' },
    { tipo: 'nuevo', texto: 'Las luces salen solas del inventario: una antorcha, lámpara o linterna equipada (o un conjuro de Luz activo) alumbra alrededor de la ficha. El Máster también puede poner hogueras y braseros.' },
  ],
} satisfies Novedad;
