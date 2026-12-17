import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-2059',
  titulo: 'Compendio de criaturas para el Máster: las bestias oficiales, listas para jugar',
  cambios: [
    { tipo: 'nuevo', texto: 'En la Mesa, el Máster tiene una herramienta nueva, «Compendio»: busca entre las bestias oficiales de 2014 y de 2024 (cada edición con su ficha) y los cuatro elementales del Círculo de la Luna, con su imagen y su token.' },
    { tipo: 'nuevo', texto: 'Al añadir una al bestiario del Máster llega con todo apuntado: ataques, salvaciones, resistencias, inmunidades y pasivas. En el tablero se juega solo con su barra: el mordisco tira, aplica el daño y derriba o agarra cuando toca.' },
    { tipo: 'nuevo', texto: 'Filtro «Formas del druida»: elige el nivel (y si es del Círculo de la Luna) y solo salen las bestias en las que puede transformarse con Forma salvaje, según la edición.' },
    { tipo: 'cambio', texto: 'Las criaturas con Ataque múltiple hacen todos sus ataques con una sola acción (el oso: mordisco y zarpazo), y un ataque puede dejar al objetivo agarrado o derribado al impactar, sin salvación, como dicen los libros de 2024.' },
  ],
} satisfies Novedad;
