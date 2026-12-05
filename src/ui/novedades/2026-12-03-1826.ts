import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-1826',
  titulo: 'La ficha se abre encima del tablero',
  cambios: [
    { tipo: 'cambio', texto: 'En el tablero, al hacer doble clic en la ficha de un personaje (o al pulsarlo en el panel del grupo), su hoja sale en una ventana encima del mapa, con sus datos, su equipo y su inventario. Ya no te lleva al cofre: con «Volver al tablero» o la tecla Esc sigues en el mapa como estabas.' },
  ],
} satisfies Novedad;
