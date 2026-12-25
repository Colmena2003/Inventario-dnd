import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-0900',
  titulo: 'Rasgos que ya hacen lo suyo',
  cambios: [
    { tipo: 'nuevo', texto: 'Los elixires del alquimista se beben con un botón: curan, dan velocidad, CA, un d4 o vuelo, y se puede hacer otro gastando un espacio de conjuro.' },
    { tipo: 'nuevo', texto: 'Hacen su efecto el Tercer ojo, el tótem espiritual del pastor, Master Transmuter, Clockwork Cavalcade, Strength of the Grave, Adjust Density, Blessing of the Forge y otros que solo dejaban su texto.' },
    { tipo: 'arreglo', texto: 'El Ataque furtivo del espadachín vale al batirse a solas con alguien, y también cuentan como aliados los compañeros y las invocaciones que estén junto al objetivo.' },
    { tipo: 'arreglo', texto: 'El ataque de War Priest (2024) ya no gasta la acción, y la carga arcana del caballero arcano tampoco.' },
    { tipo: 'cambio', texto: 'La ficha y la barra dicen qué hace de verdad cada reacción y dónde te la ofrece la app.' },
  ],
} satisfies Novedad;
