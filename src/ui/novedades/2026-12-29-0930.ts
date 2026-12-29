import type { Novedad } from '../novedades';

export default {
  id: '2026-12-29-0930',
  titulo: 'La hoja del tablero estorba menos',
  cambios: [
    { tipo: 'arreglo', texto: 'La hoja se abre debajo de la línea de iniciativa, sin taparla. Si ya la habías abierto, sale donde la dejaste.' },
    { tipo: 'arreglo', texto: 'Después de tirar desde la hoja, Escape la cierra e Intro ya no pasa el turno sin querer.' },
    { tipo: 'arreglo', texto: 'En tableta, el botón del dado ya no tapa las monedas de la pestaña Inventario.' },
  ],
} satisfies Novedad;
