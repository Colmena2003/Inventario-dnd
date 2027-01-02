import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1000',
  titulo: 'Los avisos del tablero, también en el móvil',
  cambios: [
    { tipo: 'arreglo', texto: 'En el móvil y en la tableta en vertical, los avisos del tablero («Está a 10 pies y tu arma llega a 5») salían fuera de la pantalla. Ahora se leen enteros encima de la barra.' },
    { tipo: 'cambio', texto: 'El taller de criaturas deja más sitio al formulario en tableta y móvil, y las características se leen enteras.' },
  ],
} satisfies Novedad;
