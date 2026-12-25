import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1200',
  titulo: 'Rasgos que se apuntan solos',
  cambios: [
    { tipo: 'nuevo', texto: "Al dejar a un enemigo a 0 PV te llega solo lo que ganas: los PV temporales de Dark One's Blessing y Touch of Death, y la curación de Grim Harvest y Hexblade's Curse." },
    { tipo: 'nuevo', texto: 'Alchemical Savant, Arcane Firearm, Spiritual Focus, Empowered Channeling y Enhanced Bond ya se suman al daño o a la curación de tus conjuros.' },
    { tipo: 'nuevo', texto: 'Expert Divination te devuelve un espacio gastado al lanzar una adivinación.' },
    { tipo: 'arreglo', texto: 'Empowered Evocation suma en un solo rayo de Scorching Ray, como dice la regla. Antes sumaba en todos.' },
  ],
} satisfies Novedad;
