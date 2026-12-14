import type { Novedad } from '../novedades';

export default {
  id: '2026-12-14-1619',
  titulo: 'Tiendas con escaparate, trastienda y trueque',
  cambios: [
    { tipo: 'nuevo', texto: 'Al entrar en una tienda ves su escaparate: el vendedor tras la barra y los estantes por zonas (armero, dagas, armaduras, frascos, cofre). Pasa el ratón por una zona para ver qué hay y por un objeto para ver su ficha y su precio.' },
    { tipo: 'nuevo', texto: 'Para comprar, elige un objeto (o varios con Ctrl+clic) y pulsa «Comprar»: pagas el precio marcado al momento, con tus monedas o con la bolsa común.' },
    { tipo: 'nuevo', texto: 'La reputación de la party en cada ciudad cambia los precios: hostil, +25 %; neutral, igual; amistosa, −10 %; venerada, −20 %. En la tienda ves el precio final y el descuento o el recargo.' },
    { tipo: 'nuevo', texto: 'Algunas tiendas tienen trastienda: llama a la puerta y el Máster decide si te abre, te pide una tirada o se niega.' },
    { tipo: 'nuevo', texto: 'Trueque, en la pestaña del borde derecho: pides objetos de la tienda y ofreces los tuyos y monedas, con lo que vale cada oferta sumado. El trato se cierra cuando aceptáis el Máster y tú; si alguien cambia algo, hay que volver a aceptar.' },
    { tipo: 'nuevo', texto: 'Cuando un compañero está haciendo un trueque te sale un aviso con «Ayudar»: puedes pasarle objetos «Para el trato» o «Véndelo por mí» (el dinero es para ti). Siguen siendo tuyos hasta que se cierre el trato y, si se cancela, no pierdes nada.' },
    { tipo: 'nuevo', texto: 'Desde la tienda puedes añadir al vendedor a tus personajes conocidos.' },
    { tipo: 'cambio', texto: 'La cesta y el regateo de antes pasan al trueque (la tirada de Persuasión sigue ahí). Los tratos que estuvieran a medias se siguen pudiendo responder en la lista de tiendas.' },
  ],
} satisfies Novedad;
