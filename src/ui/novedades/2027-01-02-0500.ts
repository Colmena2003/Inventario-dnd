import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0500',
  titulo: 'Buscar sin tildes',
  cambios: [
    { tipo: 'arreglo', texto: 'Los buscadores encuentran «Poción» aunque escribas «pocion». Faltaba en el inventario, el diario, el bestiario, los conjuros de la ficha, los cofres, las tiendas y los recursos.' },
  ],
} satisfies Novedad;
