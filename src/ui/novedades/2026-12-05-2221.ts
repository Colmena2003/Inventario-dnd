import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-2221',
  titulo: 'La barra del tablero cuenta mejor lo que gastas',
  cambios: [
    { tipo: 'arreglo', texto: 'En combate, atacar con un arma gasta la acción. Los ataques que siguen en el mismo turno (Ataque extra) van dentro de esa acción y no gastan otra.' },
    { tipo: 'arreglo', texto: 'Lanzar un conjuro a mano, gastar un uso de un rasgo o usar un objeto también gastan su acción en combate. Las pociones de 2024 gastan la acción adicional, como dice su texto. Como ritual, el conjuro no gasta nada.' },
    { tipo: 'arreglo', texto: 'Correr, Esquivar, Retirarse y las demás acciones comunes se pueden deshacer, por si pulsas sin querer.' },
    { tipo: 'arreglo', texto: 'Volver un turno atrás y luego otra vez adelante ya no devuelve la acción, la reacción ni las acciones legendarias.' },
    { tipo: 'arreglo', texto: 'La acción de más de la Oleada de acción se acaba al empezar tu siguiente turno, aunque la mesa lleve los turnos a mano.' },
  ],
} satisfies Novedad;
