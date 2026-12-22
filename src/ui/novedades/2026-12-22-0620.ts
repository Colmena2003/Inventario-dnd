import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-0620',
  titulo: 'Tus reacciones, a tu gusto',
  cambios: [
    { tipo: 'nuevo', texto: 'Junto a tus armas hay interruptores: Great Weapon Master y Sharpshooter (−5 al ataque y +10 al daño en 5e) y golpe no letal, para dejar inconsciente en vez de matar. La probabilidad de acertar ya los cuenta.' },
    { tipo: 'nuevo', texto: 'Con la estrella de reacción eliges qué pasa con cada una: preguntar, usarla sola o no ofrecerla nunca.' },
    { tipo: 'nuevo', texto: 'Puedes proteger a un aliado cuando le golpean: Interception, Spirit Shield, Protective Field, Aura of the Guardian, Projected Ward y más. El aviso dice cuánto daño le quitas.' },
    { tipo: 'nuevo', texto: 'Contraatacar con un clic cuando te atacan o atacan a otro: Riposte, Sentinel, Retaliation, Wrath of the Storm, Hellish Rebuke y más.' },
    { tipo: 'nuevo', texto: 'Arcane Ward y Bastion of Law absorben el daño antes que tus puntos de golpe temporales.' },
    { tipo: 'arreglo', texto: 'Sharpshooter, Crossbow Expert, Gunner y Spell Sniper ya quitan la desventaja y la cobertura que dice su texto.' },
  ],
} satisfies Novedad;
