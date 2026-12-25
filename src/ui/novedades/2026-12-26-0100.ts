import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-0100',
  titulo: 'Bayas, guardianes y flechas de ácido',
  cambios: [
    { tipo: 'nuevo', texto: 'Goodberry te deja diez bayas en la barra: un clic y quien elijas recupera 1 punto de golpe.' },
    { tipo: 'nuevo', texto: 'Guardian of Faith se coloca en el mapa y avisa cuando un enemigo se le acerca.' },
    { tipo: 'nuevo', texto: "Melf's Acid Arrow hace la mitad del daño si falla, y Power Word Fortify reparte sus 120 puntos de golpe temporales." },
  ],
} satisfies Novedad;
