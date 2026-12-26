import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-1013',
  titulo: 'Objetos mágicos que hacen lo que dicen',
  cambios: [
    { tipo: 'arreglo', texto: 'Las armas y armaduras mágicas hechas sobre un arma o armadura concreta («Berserker Battleaxe», «Greatsword of Sharpness», «Vorpal Glaive», «Elven Chain Shirt») vuelven a hacer lo suyo: los PV del hacha berserker y su maldición, el golpe del 20, el derribo de la matagigantes…' },
    { tipo: 'cambio', texto: 'Solo te puedes sintonizar con un objeto si cumples lo que pide: la Robe of the Archmagi, un hechicero, brujo o mago; el Holy Avenger, un paladín; el Dwarven Thrower, un enano. Si no, la app te dice por qué. El artífice de nivel 14 y el pícaro ladrón de nivel 13 (2014) se lo saltan.' },
    { tipo: 'arreglo', texto: 'Un escudo mágico sin sintonizar sigue dando su +2 de escudo normal (solo pierde la magia), y cuenta como escudo para los Bracers of Defense, la Defensa sin armadura y las Artes marciales.' },
    { tipo: 'arreglo', texto: 'El Arrow-Catching Shield da su +2 extra solo contra ataques a distancia, no siempre. En Estadísticas sale aparte, debajo de la CA.' },
    { tipo: 'arreglo', texto: 'Las pociones y aceites que no traían precio ya no se venden por 0: valen lo de su rareza, como en las tiendas.' },
    { tipo: 'nuevo', texto: 'Los brazales tienen su propio hueco en el equipo, aparte de los guantes: puedes llevar a la vez unos Bracers of Defense y unos Gauntlets of Ogre Power. Los brazales que ya llevabas puestos pasan solos a su hueco.' },
  ],
} satisfies Novedad;
