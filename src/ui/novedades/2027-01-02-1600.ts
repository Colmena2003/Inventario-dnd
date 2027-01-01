import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-1600',
  titulo: 'Daño y defensas que faltaban en objetos mágicos',
  cambios: [
    { tipo: 'arreglo', texto: 'Suman ya el daño añadido que dice su texto: Sword of Kas (contra muertos vivientes), Adze of Annam, Flail of Tiamat (eliges el tipo), Grovelthrash, Gurt’s Greataxe, Rakdos Riteknife, Staff of the Forgotten One y Thunderous Greatclub. Con un 20, también Blade of Avernus, Snicker-Snack y Tearulai.' },
    { tipo: 'arreglo', texto: 'Defensas y bonos que faltaban: Shield of the Hidden Lord (fuego), Stonebreaker’s Breastplate (no caes derribado), Periapt of Proof against Poison de 2024 (no te envenenan), Harkon’s Bite (+1 a las pruebas) e Ironfang (sentido de la vibración).' },
    { tipo: 'arreglo', texto: 'Mace of the Black Crown solo resiste el fuego cuando está exaltada.' },
  ],
} satisfies Novedad;
