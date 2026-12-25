import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0930',
  titulo: 'Daño con los PV máximos rebajados',
  cambios: [
    { tipo: 'arreglo', texto: 'Con hambre, Agotamiento 4 o cualquier cosa que te baje los PV máximos, el daño quita vida desde el primer punto. Antes la ficha enseñaba 26/26, pero los primeros golpes no bajaban nada.' },
    { tipo: 'arreglo', texto: 'El token del mapa y la ventana de descanso enseñan los mismos PV que la ficha en ese caso (antes, por ejemplo, 52/26).' },
  ],
} satisfies Novedad;
