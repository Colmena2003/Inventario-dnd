import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-1101',
  titulo: 'Tiendas: tiradas, fondo y una sola ventana',
  cambios: [
    { tipo: 'nuevo', texto: 'Tiradas en la tienda: el Máster puede dejar que intentes regatear, intimidar o engañar al tendero. Si te deja, verás el botón «Tirar» en el escaparate y en el trueque, con los intentos que te quedan. La ventana enseña el dado, el resultado y lo que pasa: un descuento o un recargo en esa tienda.' },
    { tipo: 'nuevo', texto: 'Al cerrar un trato, una compra o un servicio, sale un resumen animado con lo que das y lo que recibes. Si el trato no sale (no queda, no llega el dinero…), te dice por qué. Se salta con un clic.' },
    { tipo: 'cambio', texto: 'La rareza de cada objeto de la tienda se ve con su nombre y su color, en el escaparate y en el trueque.' },
    { tipo: 'cambio', texto: 'Al pasar del escaparate al trueque y volver, la ventana es la misma: no pierdes la búsqueda, la cesta ni por dónde ibas.' },
    { tipo: 'nuevo', texto: 'Los servicios de una tienda pueden llevar una descripción, y cada tienda puede tener su propia imagen de fondo.' },
    { tipo: 'nuevo', texto: 'Para el Máster: vaciar la tienda de un clic (todo, solo la estantería o solo la trastienda), crear un objeto nuevo con el editor completo directamente desde la tienda y configurar las tiradas (CD o porcentaje, quién puede tirar, cuántas veces y qué pasa si sale bien o mal).' },
  ],
} satisfies Novedad;
