import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1530',
  titulo: 'Ataques de oportunidad de un clic',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando un enemigo se aparta de ti en combate, te sale encima de la barra de mano el ataque de oportunidad con tu arma: un clic (o la D) y gasta tu reacción. Al Máster le pasa lo mismo con sus criaturas.' },
    { tipo: 'nuevo', texto: 'Al empezar tu turno ves lo que te ha pasado desde el anterior: los puntos de vida, las condiciones, la concentración perdida y quién ha caído.' },
    { tipo: 'nuevo', texto: 'Máster: cuando no queda ningún enemigo en pie, sale el botón para terminar el combate.' },
    { tipo: 'arreglo', texto: 'Mover tu ficha con las flechas en combate ya gasta movimiento y avisa de los ataques de oportunidad, igual que al arrastrarla.' },
    { tipo: 'arreglo', texto: 'Deshacer un movimiento en combate (Ctrl + Z) devuelve a la vez la ficha y los pies gastados.' },
    { tipo: 'arreglo', texto: 'Los avisos ya no tapan los botones que salen encima de la barra de mano.' },
  ],
} satisfies Novedad;
