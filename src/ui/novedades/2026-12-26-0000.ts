import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-0000',
  titulo: 'Las áreas hacen daño cuando toca',
  cambios: [
    { tipo: 'arreglo', texto: 'En combate, Moonbeam y Spirit Guardians de 2014, Web, Sleet Storm y otros veinte ya no hacen nada al ponerlos: le toca a quien entre o empiece su turno dentro, como dice el manual.' },
    { tipo: 'arreglo', texto: 'Ice Knife explota aunque falle el ataque: el objetivo y los que tenga al lado tiran su salvación contra el frío.' },
    { tipo: 'arreglo', texto: 'Thunderclap, Sword Burst, Destructive Wave y los demás que estallan a tu alrededor ya no te piden salvación a ti. Y si el conjuro deja elegir a quién afecta (Slow, Weird…), los tuyos quedan fuera al apuntar.' },
    { tipo: 'nuevo', texto: 'Cloud of Daggers, Thunderclap, Sleep, Earth Tremor, Tidal Wave y otros conjuros de área que no tenían plantilla ya se apuntan en el mapa.' },
  ],
} satisfies Novedad;
