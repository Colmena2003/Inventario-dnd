import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0645',
  titulo: 'El tablero en una pantalla y el cofre en la otra',
  cambios: [
    { tipo: 'nuevo', texto: '«Usar dos pantallas», al pie del menú del cofre y en la tira de la Mesa, abre la otra mitad en su propia ventana. Arrástrala a tu segunda pantalla y juega con las dos a la vez.' },
    { tipo: 'nuevo', texto: 'Las dos ventanas van al día: si marcas un objetivo en el mapa y atacas desde la ficha del cofre, la tirada va contra él. La ventaja que eliges y tus tiradas ocultas también salen en las dos.' },
    { tipo: 'nuevo', texto: '«Volver a una ventana», en el mismo sitio, cierra la segunda. Cerrarla con su aspa también vale.' },
  ],
} satisfies Novedad;
