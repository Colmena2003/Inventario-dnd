import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0700',
  titulo: 'Descansar con hambre y bajar de nivel',
  cambios: [
    { tipo: 'arreglo', texto: 'La ventana de descansar avisa de quién se quedará sin saciedad al dormir y dice los PV con los que despertará. Antes prometía todos y se quedaba con los que tenía.' },
    { tipo: 'arreglo', texto: 'Con Magic Initiate cogida dos veces, bajar o rehacer un nivel ya no borra los conjuros de la primera.' },
    { tipo: 'arreglo', texto: 'Al bajar de nivel, los lanzamientos gratis de un conjuro se van con el rasgo que los daba (Misty Wanderer, Natural Recovery).' },
  ],
} satisfies Novedad;
