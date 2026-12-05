import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1413',
  titulo: 'Las tiendas, de arriba abajo',
  cambios: [
    { tipo: 'nuevo', texto: 'Cada tienda tiene su página: Comprar, Vender, Negociar, Servicios e Historial, y para el Máster, Gestionar. Tienda con tipo (armería, alquimista, mercado negro…), imagen, lugar y descripción.' },
    { tipo: 'nuevo', texto: 'Comprar: escaparate de cartas con la ilustración por delante, buscador, filtros por categoría, rareza, tipo y precio, y orden. Al elegir un objeto sale su ficha al lado y, si se equipa, cómo queda frente a lo que llevas. La cesta junta varias cosas y se paga de una vez: dinero, existencias e inventario a la vez, sin pagos a medias ni dobles. Lo comprado se apila con lo igual que ya llevas.' },
    { tipo: 'nuevo', texto: 'Vender: tu inventario como cartas con lo que te dan por cada cosa. Lo que tiene precio se vende en el acto; si pides otro precio o no lo tiene, va como oferta y decide el Máster. Lo vendido pasa a la tienda para revenderlo (si el Máster lo deja).' },
    { tipo: 'nuevo', texto: 'Negociar: mesa de trueque a dos lados con objetos y monedas, balanza con lo justo, tirada de regateo con las habilidades que elija el Máster y las vueltas de la negociación. El Máster contraoferta cambiando cualquier cosa, incluida mercancía secreta o un objeto nuevo creado al momento. Pedidos especiales para lo que no está a la vista.' },
    { tipo: 'nuevo', texto: 'Servicios: curación e identificar se hacen solos al aceptarlos; alojamiento, transporte, reparación y demás los resuelve el Máster.' },
    { tipo: 'nuevo', texto: 'Gestionar (Máster): catálogo con precio, rebaja, recompra, existencias (inicial, tope y reposición diaria con el reloj de la campaña) y estado (a la venta, pausado o secreto), uno a uno o varios a la vez. Añadir de la biblioteca o del compendio; crear, duplicar o cambiar fichas con el editor de objetos, que se guardan en la biblioteca. Rebajas generales y por personaje, precio por categoría, dinero del comerciante, abrir para toda la party o solo para algunos, notas secretas, y plantillas para montar la misma tienda en otro sitio o en otra campaña.' },
    { tipo: 'cambio', texto: 'La ventanita de tratos en directo enseña también servicios, pedidos y objetos añadidos, y no salta con las compras y ventas directas.' },
  ],
} satisfies Novedad;
