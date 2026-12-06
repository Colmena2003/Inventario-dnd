import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0450',
  titulo: 'Ctrl+Z en el tablero siempre',
  cambios: [
    { tipo: 'arreglo', texto: 'En el tablero, Ctrl+Z (deshacer) y Ctrl+Y (rehacer) funcionan siempre, también con la pestaña de navegación plegada. Antes solo iban con ella abierta.' },
  ],
} satisfies Novedad;
