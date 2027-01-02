import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-0600',
  titulo: 'Los conjuros que atacan sin hacer daño',
  cambios: [
    { tipo: 'arreglo', texto: 'Ray of Enfeeblement y Witch Bolt de 2014: si el ataque falla, se acaba la concentración y el objetivo deja de salir marcado.' },
    { tipo: 'arreglo', texto: 'Ray of Enfeeblement, Contagion y Plane Shift de 2014 tienen los botones «Impacta» y «Falla» como cualquier ataque, y con un 20 natural hacen su efecto solos.' },
    { tipo: 'arreglo', texto: 'Esos ataques también te quitan la invisibilidad, y la criatura puede usar sus reacciones contra ellos.' },
  ],
} satisfies Novedad;
