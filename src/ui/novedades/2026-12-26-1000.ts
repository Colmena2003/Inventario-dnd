import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-1000',
  titulo: 'El golpe suma lo que dan tus rasgos',
  cambios: [
    { tipo: 'nuevo', texto: 'Al acertar, la tarjeta del golpe ofrece el daño de más de tus rasgos: Golpe divino y Blessed Strikes del clérigo, Elemental Fury del druida, Divine Fury y Frenzy del bárbaro, Dreadful Strikes del explorador, la ira del genio y otros.' },
    { tipo: 'cambio', texto: 'En combate, lo que solo vale una vez por turno (también el Ataque furtivo) deja de ofrecerse cuando ya lo has sumado.' },
    { tipo: 'nuevo', texto: 'Brutal Strike, Arcane Jolt, Gathered Swarm, Elemental Cleaver y los brazos astrales hacen su efecto y crecen con tu nivel.' },
    { tipo: 'nuevo', texto: 'La Furia del gigante alcanza más lejos, la del berserker no deja que te hechicen ni asusten, la del Árbol del mundo da PV temporales y la del fanático repite una salvación.' },
    { tipo: 'arreglo', texto: 'El daño de Favored Foe no se podía sumar desde la tarjeta del golpe. Ya sale, y también el de Slayer\'s Prey y Planar Warrior.' },
  ],
} satisfies Novedad;
