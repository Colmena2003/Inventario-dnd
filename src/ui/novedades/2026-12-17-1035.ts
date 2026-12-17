import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1035',
  titulo: 'Doble clic para equipar y quitar',
  cambios: [
    { tipo: 'nuevo', texto: 'Haz doble clic en un objeto que se equipa (arma, escudo, capa, anillo…) y se pone en su hueco; lo que llevabas ahí vuelve a la mochila. Las armas van a la mano principal, el escudo a la otra y los anillos al primer dedo libre. Desde el alijo se lo pone tu personaje. Si pide sintonía, también se sintoniza. Otro doble clic en lo que llevas puesto te lo quita y lo guarda en la mochila (sigue sintonizado). Las pociones, la comida y lo que tiene cargas se siguen usando con doble clic, como antes.' },
  ],
} satisfies Novedad;
