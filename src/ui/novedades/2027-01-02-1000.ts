import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-1000',
  titulo: 'Deshacer, más fino',
  cambios: [
    { tipo: 'arreglo', texto: 'Deshacer un golpe que dejó a 0 PV a alguien dormido o inconsciente lo deja como estaba. Antes lo despertaba.' },
    { tipo: 'arreglo', texto: '«Rehacer» ya no se niega a mover de nuevo un objeto diciendo que alguien lo había cambiado.' },
  ],
} satisfies Novedad;
