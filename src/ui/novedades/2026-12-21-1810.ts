import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1810',
  titulo: 'Las opciones de los rasgos, también en la mesa',
  cambios: [
    { tipo: 'nuevo', texto: 'En la barra de la mesa, al pulsar un rasgo en el que se elige algo cada vez (Golpe astuto, el aliento del monje dracónico, la Furia salvaje, Golpe de los gigantes…) se abre una ventana con una carta por opción. Pulsar la carta la manda al registro con su texto, sus dados y su salvación, y gasta un uso si el rasgo los tiene (se puede desmarcar).' },
    { tipo: 'cambio', texto: 'En la ficha, «Al usarlo, elige» son cartas con los dados y la primera frase de cada opción, iguales que las de lanzar conjuros. Cuando cada opción es solo un tipo de daño, las cartas van con su icono y el texto común sale una vez debajo.' },
  ],
} satisfies Novedad;
