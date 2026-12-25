import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-2200',
  titulo: 'Áreas más cómodas',
  cambios: [
    { tipo: 'cambio', texto: 'Al salvar o recibir el daño de un área en la que estás, los dados salen con un solo toque.' },
    { tipo: 'arreglo', texto: 'Las áreas redondas y los cubos se encajan en las casillas: pillan lo mismo por todos los lados.' },
    { tipo: 'cambio', texto: 'El terreno difícil se ve como una sola zona, sin rayas por dentro.' },
  ],
} satisfies Novedad;
