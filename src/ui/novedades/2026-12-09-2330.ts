import type { Novedad } from '../novedades';

export default {
  id: '2026-12-09-2330',
  titulo: 'Apuntar con armas en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'Con el ratón sobre una ficha, pulsa T para marcarla como tu objetivo: le salen unas puntas de tu color. Mayús + T añade otra, y T fuera de las fichas las quita.' },
    { tipo: 'nuevo', texto: 'Al atacar con un arma desde la barra de abajo, el ataque va contra tu objetivo. Si no tienes ninguno, eliges a quién en el mapa con un clic (Esc lo deja). Las fichas a las que no llega el arma salen apagadas.' },
    { tipo: 'nuevo', texto: 'El mapa mira la distancia: si el arma no llega, te avisa y no tira. Si disparas o lanzas más allá de su alcance normal, o con un enemigo pegado a ti, tiras con desventaja.' },
    { tipo: 'nuevo', texto: 'Los muros dan cobertura: media (+2 a la CA), tres cuartos (+5) o total (no se le puede atacar). La ficha del arma lo dice antes de atacar, con tu probabilidad de acertar cuando conoces la CA.' },
    { tipo: 'cambio', texto: 'Si se conoce la CA y el objetivo no puede reaccionar, el ataque ya no pregunta «¿Impacta?»: se resuelve solo y sobre la ficha sale «Impacta» o «Falla».' },
  ],
} satisfies Novedad;
