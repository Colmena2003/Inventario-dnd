import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-2100',
  titulo: 'Órdenes, glifos y prisiones',
  cambios: [
    { tipo: 'nuevo', texto: 'Command pregunta qué orden das, y quien falla lleva escrito lo que hace en su turno.' },
    { tipo: 'nuevo', texto: 'Symbol deja elegir el glifo al ponerlo y tiene un botón para cuando alguien lo active, con su salvación y lo que deja. Ya no tira nada al lanzarlo.' },
    { tipo: 'nuevo', texto: 'Imprisonment deja elegir la prisión: apresado, dormido o fuera del mapa. Antipathy/Sympathy tiene su botón para cada criatura que se acerque.' },
  ],
} satisfies Novedad;
