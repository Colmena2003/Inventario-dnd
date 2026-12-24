import type { Novedad } from '../novedades';

export default {
  id: '2026-12-23-1715',
  titulo: 'Botín y tiendas en el mapa',
  cambios: [
    { tipo: 'nuevo', texto: 'Los cofres de botín pueden estar en el mapa: pulsa en uno para abrirlo. Si tiene llave, ahí mismo ves si puedes usarla o forzarlo.' },
    { tipo: 'nuevo', texto: 'Hay cosas en el suelo: pulsa en ellas para ver qué son y cogerlas. Tú también puedes soltar algo a tus pies, con clic derecho en el objeto › «Dejar en el suelo».' },
    { tipo: 'nuevo', texto: 'Los vendedores salen en el mapa: un clic en uno abre su tienda sin salir de la Mesa.' },
    { tipo: 'nuevo', texto: 'En combate hay que estar a 5 pies para abrir un cofre, coger algo o dejarlo. Fuera de combate no se mide.' },
    { tipo: 'nuevo', texto: 'Para el Máster: la pestaña «Botín y tiendas» del borde los pone en el mapa, y una criatura derrotada suelta el botín de su ficha con clic derecho.' },
  ],
} satisfies Novedad;
