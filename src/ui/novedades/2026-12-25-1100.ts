import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1100',
  titulo: 'Dos armas, y conjuro y espada',
  cambios: [
    { tipo: 'arreglo', texto: 'El arma de la mano secundaria gasta la acción adicional tras atacar con la otra. Antes te quitaba un ataque o la acción entera. Con la maestría Nick, la primera vez en el turno no gasta nada.' },
    { tipo: 'arreglo', texto: 'Booming Blade, Green-Flame Blade y True Strike (2024) se hacen con tu arma: lanzas el truco y atacas, sin gastar otra acción y con su daño de más ya sumado. Antes tiraban un ataque de conjuro.' },
    { tipo: 'nuevo', texto: 'Bladesinging, y en 2024 College of Valor y Eldritch Knight: un truco ocupa uno de tus ataques y el otro te queda.' },
    { tipo: 'nuevo', texto: 'War Magic, Battle Magic y Song of Victory: tras lanzar, tus armas siguen encendidas y atacan con la acción adicional.' },
  ],
} satisfies Novedad;
