import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2345',
  titulo: 'Cada subclase, con su insignia',
  cambios: [
    { tipo: 'nuevo', texto: 'Todas las subclases de 2014 y de 2024 tienen su propio icono: 58 son los de Baldur\'s Gate 3 y 73 son nuevos, hechos a su estilo para las que el juego no trae.' },
    { tipo: 'cambio', texto: 'La insignia sale al elegir subclase, en el compendio de clases, en la ficha y el inventario grupal junto a tu clase, y en el medallón de la barra de la Mesa. Sin subclase todavía, sigue el emblema de tu clase.' },
  ],
} satisfies Novedad;
