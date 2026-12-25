import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1700',
  titulo: 'Los objetos mágicos hacen más por sí solos',
  cambios: [
    { tipo: 'nuevo', texto: 'Al sacar un 20 con Vicious Weapon, Sword of Sharpness, Sword of Life Stealing, Mace of Smiting o Vorpal Sword sale su daño de más. Giant Slayer hace sus 2d6 a los gigantes y puede derribarlos.' },
    { tipo: 'nuevo', texto: 'Con el Cloak of Displacement te atacan con desventaja hasta que recibes daño, y la armadura de adamantina quita los críticos de las criaturas.' },
    { tipo: 'arreglo', texto: 'Las botas y la capa élficas de 2014, los guantes de ladrón, el Belt of Dwarvenkind, la Armor of Invulnerability, el Frost Brand y otros ya aplican sus ventajas y resistencias. Vale también para los que ya llevas.' },
    { tipo: 'arreglo', texto: 'Las Winged Boots de 2014 y las Slippers of Spider Climbing cambian tu velocidad: antes solo lo decían.' },
  ],
} satisfies Novedad;
