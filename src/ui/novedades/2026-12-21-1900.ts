import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1900',
  titulo: 'Las tiendas, más cómodas, y la ficha flotante más ágil',
  cambios: [
    { tipo: 'cambio', texto: 'La lista de tiendas va por ciudades, con la reputación de la party en cada una, y cada tienda enseña su escaparate, su vendedor y cuánto vende de cada cosa.' },
    { tipo: 'cambio', texto: 'Dentro de la tienda, el género sale con su nombre, su rareza, cuántos quedan y su precio, sin tener que pasar el ratón por cada objeto. Arriba hay pestañas por categoría con cuántos hay, un buscador y para ordenar por precio o por nombre.' },
    { tipo: 'nuevo', texto: 'La cesta: un clic mete el objeto, allí cambias las cantidades y ves el total y lo que te quedará en la bolsa antes de comprar. Si no te llega, te dice cuánto falta.' },
    { tipo: 'cambio', texto: 'Escaparate y Trueque son ahora dos pestañas en la cabecera de la tienda, en vez de la lengüeta del borde.' },
    { tipo: 'arreglo', texto: 'La ficha que sale al pasar el ratón por un objeto se quita al momento al apartarlo y ya no tapa los objetos de al lado. Si es muy larga, se lee con la rueda del ratón.' },
  ],
} satisfies Novedad;
