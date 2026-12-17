import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1848',
  titulo: 'La web va más ligera durante la partida',
  cambios: [
    { tipo: 'cambio', texto: 'Cuando otro jugador tira los dados o alguien entra o sale de la partida, tu pantalla ya no se vuelve a dibujar entera.' },
    { tipo: 'cambio', texto: 'Si tienes la web en una pestaña escondida, no se descarga los cambios de los demás hasta que vuelves a ella. Y varios clics seguidos se guardan de una vez, en lugar de uno a uno.' },
    { tipo: 'cambio', texto: 'Abrir «Individual» ya no descarga el compendio entero cada vez: solo cuando cambia tu personaje o se publica una versión nueva.' },
    { tipo: 'cambio', texto: 'En la Mesa, mover o acercar el mapa con niebla o visión cuesta mucho menos al ordenador. Las áreas de conjuro que se quedan en el mapa, el aro de concentración y el botón de crítico siguen latiendo igual, pero sin gastar.' },
  ],
} satisfies Novedad;
