import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1500',
  titulo: 'Las pociones hacen su efecto',
  cambios: [
    { tipo: 'nuevo', texto: 'Al beber una poción oficial se pone sola: fuerza de gigante, resistencia, velocidad, heroísmo, volar, invisibilidad, crecer… Antes solo funcionaban las de curación. Vale también para las que ya llevas.' },
    { tipo: 'nuevo', texto: 'Cualquier poción se le puede dar a un compañero desde la barra, y su ficha dice lo que hace y cuánto dura.' },
    { tipo: 'arreglo', texto: 'Beber una poción cuesta la acción adicional en 2024 y la acción en 2014.' },
    { tipo: 'arreglo', texto: 'El registro de la Mesa cuenta lo que se bebe, la Forma salvaje y lo que se gana al caer un enemigo. Antes se apuntaba, pero no se veía.' },
    { tipo: 'arreglo', texto: 'Las pociones de resistencia vuelven a tener su descripción.' },
  ],
} satisfies Novedad;
