import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0700',
  titulo: 'Rasgos que gastaban puntos y no hacían nada',
  cambios: [
    { tipo: 'arreglo', texto: 'Revelation in Flesh (hechicero aberrante): eliges los cambios que quieres, paga un punto por cada uno y te pone la velocidad de volar y nadar durante 10 minutos.' },
    { tipo: 'arreglo', texto: 'Sharpen the Blade (monje kensei): +1, +2 o +3 al ataque y al daño durante 1 minuto, según el ki que gastes.' },
    { tipo: 'arreglo', texto: 'Touch of Death (clérigo de la Muerte) hace su daño necrótico, y Relentless (Maestro de batalla de 2024) tira 1d8 sin gastar un dado de superioridad.' },
    { tipo: 'nuevo', texto: 'Mind Magic (clérigo del Conocimiento de 2024): las adivinaciones del dominio salen también para lanzarlas con un uso de Canalizar divinidad.' },
    { tipo: 'cambio', texto: 'Wild Resurgence, Eyes of the Dark, Eventide\'s Splendor y Disciple of the Elements ya no tienen un botón que solo gastaba: lo suyo está en Forma salvaje, en Darkness, en la Inspiración y en cada disciplina.' },
  ],
} satisfies Novedad;
