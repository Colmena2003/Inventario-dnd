import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-2300',
  titulo: 'Las criaturas usan sus rasgos',
  cambios: [
    { tipo: 'arreglo', texto: 'Pack Tactics funciona sola: lobos, kobolds, matones y otras 50 criaturas atacan con ventaja si un aliado suyo está a 5 pies de ti. También si eres tú quien va en forma de lobo.' },
    { tipo: 'arreglo', texto: 'Lo mismo con Blood Frenzy (sahuagin, tiburones), la furia de los jabalíes y berserkers heridos, y las auras del capitán hobgoblin y del caballero de la muerte (2024).' },
    { tipo: 'arreglo', texto: 'Los zombis que caen a 0 PV tiran su Undead Fortitude y pueden quedarse a 1. No, si el golpe es radiante o crítico.' },
    { tipo: 'arreglo', texto: 'Los gólems y el montículo errante se curan con el daño que absorben. Las criaturas con Flyby se van volando sin provocar ataques de oportunidad.' },
  ],
} satisfies Novedad;
