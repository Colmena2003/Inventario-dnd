import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0341',
  titulo: 'Caídos, efectos nuevos y curaciones en área en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'Un personaje a 0 PV se distingue de un vistazo en el tablero, la iniciativa, el grupo y la barra: si está tirando salvaciones de muerte, un corazón rojo que late; estable, el corazón quieto en azul; muerto, una calavera. Una criatura a 0 PV sale con la calavera.' },
    { tipo: 'nuevo', texto: 'Cuando a alguien le cae un efecto, una condición o una concentración, su insignia entra con un destello para que se vea qué ha cambiado.' },
    { tipo: 'nuevo', texto: 'Curar heridas en masa usa la plantilla del tablero: pones la esfera y marca a los de dentro (primero la party, hasta seis). Al lanzarla, estalla en verde en todas las pantallas.' },
  ],
} satisfies Novedad;
