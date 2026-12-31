import type { Novedad } from '../novedades';

export default {
  id: '2026-12-30-2000',
  titulo: 'La hoja del tablero, más pulida',
  cambios: [
    { tipo: 'cambio', texto: 'En la hoja de personaje del tablero, lo que te afecta sale con su nombre, no solo con el icono.' },
    { tipo: 'cambio', texto: 'La hoja reducida enseña el nombre completo y avisa también cuando te falta tirar la iniciativa.' },
    { tipo: 'cambio', texto: 'Si varias cosas te dan desventaja en lo mismo, se dice en una sola línea. Y con el peso activado, el inventario pone cuánto llevas y cuánto puedes llevar.' },
    { tipo: 'arreglo', texto: 'Al abrir varias hojas, ya no tapan la barra de abajo, y el inventario entra entero, con sus monedas, en el tamaño de salida.' },
    { tipo: 'arreglo', texto: 'En la tableta, las hojas reducidas ya no se ponen encima del panel del Grupo, y el dado no tapa «Ficha completa».' },
  ],
} satisfies Novedad;
