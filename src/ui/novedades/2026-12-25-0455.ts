import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0455',
  titulo: 'El inventario, también con el teclado',
  cambios: [
    { tipo: 'nuevo', texto: 'Con el tabulador se llega a los objetos y con las flechas se pasa de uno a otro, también al inventario de al lado. Intro abre la ficha, la tecla de menú saca las opciones y + y − cambian la cantidad.' },
    { tipo: 'arreglo', texto: 'En la Despensa, el nivel de hambre más bajo se lee mejor.' },
  ],
} satisfies Novedad;
