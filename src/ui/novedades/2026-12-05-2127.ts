import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-2127',
  titulo: 'Descansos, conjuros y dados',
  cambios: [
    { tipo: 'arreglo', texto: 'Pedir dos descansos cortos seguidos mientras ruedan los dados ya no cura dos veces con el mismo dado de golpe: el segundo avisa de que ese dado ya está gastado.' },
    { tipo: 'arreglo', texto: 'Si un conjuro, un rasgo o un objeto ya no se puede usar cuando paran los dados (por ejemplo, sin espacios por lanzarlo dos veces seguidas), sale el aviso y no se dice «hecho» ni salen sus ataques.' },
    { tipo: 'arreglo', texto: 'Los dados 3D ya no van gastando cada vez más memoria en una partida larga.' },
  ],
} satisfies Novedad;
