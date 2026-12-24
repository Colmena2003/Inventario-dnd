import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0030',
  titulo: 'Retoques en las tiendas',
  cambios: [
    { tipo: 'arreglo', texto: 'Trueque: con las dos ofertas vacías ya no se puede aceptar el trato, y se dice que aún no hay nada en ellas.' },
    { tipo: 'cambio', texto: 'Los precios de más de mil llevan su punto (1.000), como el resto de la web, y lo que la tienda no vende se oscurece sin dejar un cuadro sobre el dibujo.' },
    { tipo: 'arreglo', texto: 'Al entrar como espectador, el campo para tu nombre se lee entero.' },
  ],
} satisfies Novedad;
