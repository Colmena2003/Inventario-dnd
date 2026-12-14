import type { Novedad } from '../novedades';

export default {
  id: '2026-12-13-1230',
  titulo: 'Registro encima de la barra y traductor del navegador',
  cambios: [
    { tipo: 'arreglo', texto: 'En la Mesa, el panel del Registro (Registro, Chat y Rasgos) se para encima de la barra de mano y ya no tapa las casillas de conjuros.' },
    { tipo: 'arreglo', texto: 'Con el traductor de Google puesto, la página ya no se rompe con «No se pudo mostrar la aplicación» (pasaba sobre todo al abrir la ventana de PNJ).' },
  ],
} satisfies Novedad;
