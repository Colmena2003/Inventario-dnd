import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1820',
  titulo: 'Razas ordenadas por libro y variantes en bloques',
  cambios: [
    { tipo: 'cambio', texto: 'En el creador, la galería de razas (especies en 2024) va por libros: el Manual del Jugador primero y después cada libro con su título, en vez de una lista de ochenta razas por orden alfabético.' },
    { tipo: 'cambio', texto: 'Las variantes de una raza van en bloques con su título (Chromatic, Gem, Metallic, o el libro del que vienen), con el nombre corto («Black» en vez de «Chromatic (Black)») y la resistencia con el icono y el color de su tipo de daño.' },
  ],
} satisfies Novedad;
