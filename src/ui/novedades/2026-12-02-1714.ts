import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1714',
  titulo: 'Tiendas y trueque',
  cambios: [
    { tipo: 'nuevo', texto: 'Pestaña «Tiendas» en el cofre. El Máster monta tiendas con un vendedor del registro de PNJ y artículos de la biblioteca o del compendio, cada uno con su precio y cuántos quedan, y las abre cuando la party llega.' },
    { tipo: 'nuevo', texto: 'En una tienda abierta juntas en tu cesta lo que compras y lo que vendes de tu inventario (te pagan la mitad de su valor, o lo que decida el Máster), eliges si pagas con tus monedas o con el tesoro común y propones el trato. Puedes ofrecer otro precio y tirar Persuasión para regatear.' },
    { tipo: 'nuevo', texto: 'El Máster ve las ofertas aunque no estuviera conectado: acepta, rechaza o contraoferta; tú aceptas su contraoferta, la rechazas u ofreces otro precio. Al aceptar, las monedas, los objetos y lo que queda en la tienda cambian a la vez, y el trato queda en el registro. Un trato cerrado no se deshace con «Deshacer».' },
  ],
} satisfies Novedad;
