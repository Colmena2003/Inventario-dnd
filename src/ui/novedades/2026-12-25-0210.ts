import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0210',
  titulo: 'Lo que escribes ya no se pierde por un clic fuera',
  cambios: [
    { tipo: 'cambio', texto: 'Al editar un personaje, un objeto, un conjuro, un PNJ o una tienda, si has cambiado algo y pulsas Escape, la cruz o fuera de la ventana, ahora pregunta antes de cerrar. «Cancelar» sigue cerrando sin preguntar.' },
    { tipo: 'arreglo', texto: 'Al crear una campaña desde el móvil, las reglas de la mesa salen una debajo de otra y se leen.' },
    { tipo: 'arreglo', texto: 'En el editor de tiendas, la cruz de cerrar ya no se pone encima de la de quitar un objeto.' },
  ],
} satisfies Novedad;
