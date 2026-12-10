import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-0120',
  titulo: 'Leer un conjuro entero',
  cambios: [
    { tipo: 'nuevo', texto: 'En la pestaña de conjuros de la ficha, el clic derecho sobre un conjuro tiene una opción nueva, «Leer completo»: abre una ventana con todo el conjuro, como en el compendio (tiempo, alcance, componentes, duración, concentración, ritual, salvación y daño) y su texto entero.' },
    { tipo: 'nuevo', texto: 'En el tablero, el clic derecho sobre un conjuro de la barra de abajo abre esa misma ventana. El clic normal sigue lanzándolo.' },
  ],
} satisfies Novedad;
