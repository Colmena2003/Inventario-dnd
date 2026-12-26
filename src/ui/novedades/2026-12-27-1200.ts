import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1200',
  titulo: 'Niveles con decimales en la ficha',
  cambios: [
    { tipo: 'arreglo', texto: 'Al editar un personaje, escribir por error un nivel con decimales en una clase que lanza conjuros ya no rompe la pantalla.' },
  ],
} satisfies Novedad;
