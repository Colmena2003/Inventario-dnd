import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0500',
  titulo: 'La concentración espera a que decidas',
  cambios: [
    { tipo: 'cambio', texto: 'Si fallas la salvación de concentración y tienes con qué evitarlo (Mind Sharpener, Suerte, una Inspiración bárdica…), el conjuro ya no acaba en el acto: eliges si lo usas o lo pierdes.' },
    { tipo: 'arreglo', texto: 'Los botones de Inspiración bárdica, Suerte y demás en las tiradas del registro desaparecían en cuanto la partida pasaba de 15 mensajes. Ahora salen siempre en lo último que ha pasado.' },
  ],
} satisfies Novedad;
