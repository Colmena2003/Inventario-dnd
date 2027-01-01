import type { Novedad } from '../novedades';

export default {
  id: '2027-01-01-2200',
  titulo: 'Dar de baja a un personaje',
  cambios: [
    { tipo: 'arreglo', texto: 'Si el Máster da de baja a un personaje en pleno combate, sale de la iniciativa y el turno pasa al siguiente.' },
    { tipo: 'arreglo', texto: 'Lo que llevaba suelto ocupa huecos libres del alijo, en vez de descolocar lo que ya había.' },
  ],
} satisfies Novedad;
