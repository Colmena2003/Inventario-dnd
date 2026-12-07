import type { Novedad } from '../novedades';

export default {
  id: '2026-12-07-1100',
  titulo: 'Las imágenes de la campaña ya no pasan de 200 MB',
  cambios: [
    { tipo: 'cambio', texto: 'Cuando las imágenes de la campaña (mapas, retratos, fichas, pistas) llegan a 200 MB, la web ya no deja subir más y te dice cuánto ocupan. Para hacer sitio, el Máster borra en Recursos las que no uséis. Hasta ahora solo avisaba y seguía subiendo.' },
  ],
} satisfies Novedad;
