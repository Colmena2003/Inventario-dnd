import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-2200',
  titulo: 'Fichas del mapa bien proporcionadas y sin pantallazos',
  cambios: [
    { tipo: 'arreglo', texto: 'Las fichas del mapa se ven siempre igual, sea cual sea el tamaño de la casilla o el zoom: el escudo de la CA ya no tapa el token ni la vida, y la cifra de la vida se lee entera.' },
    { tipo: 'arreglo', texto: 'Las condiciones sobre las fichas del mapa son más grandes y crecen y encogen con el token. Caben tres; si hay más, la última dice cuántas faltan (pasa el ratón por encima para verlas).' },
    { tipo: 'arreglo', texto: 'Mayús + Z con el ratón sobre una ficha del mapa (o con una sola ficha elegida) enseña su token a los jugadores. Una ficha escondida no se enseña: primero hay que enseñarla en el mapa.' },
    { tipo: 'arreglo', texto: 'Si se publica una versión nueva de la web con la página abierta, al tocar un botón ya no se queda la pantalla en blanco: la página se recarga sola. Si algo más falla, sale un aviso en esa parte y el resto sigue funcionando.' },
    { tipo: 'cambio', texto: 'Ya no se ve en el tablero el ratón de los demás: mandaba un aviso a cada movimiento y la web iba más lenta. Los pings (Alt + clic) y «Seguid mi cámara» siguen igual.' },
  ],
} satisfies Novedad;
