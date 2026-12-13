import type { Novedad } from '../novedades';

export default {
  id: '2026-12-13-1400',
  titulo: 'El PNJ se lleva su token al bestiario',
  cambios: [
    { tipo: 'arreglo', texto: 'Al llevar un PNJ al bestiario (o al crear un enemigo con el creador de personajes) se guarda también su token de la Mesa, no solo el retrato.' },
  ],
} satisfies Novedad;
