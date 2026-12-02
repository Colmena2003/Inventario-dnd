import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1443',
  titulo: 'Idiomas de los personajes',
  cambios: [
    { tipo: 'nuevo', texto: 'Cada personaje sabe ya sus idiomas: en Estadísticas › Desglose, en el bloque «Competencias e idiomas». Los que dan su raza, su trasfondo y su clase salen solos (el druida sabe Druídico, el pícaro la Jerga de ladrones…).' },
    { tipo: 'nuevo', texto: 'Los que se eligen (en 2024, dos además del Común; en 2014, los que digan la raza y el trasfondo) se marcan al crear el personaje, en el paso de Origen, o después al editar la ficha. Si faltan por elegir, la ficha lo avisa.' },
  ],
} satisfies Novedad;
