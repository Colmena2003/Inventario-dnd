import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-0200',
  titulo: 'La Mesa, más despejada en el móvil',
  cambios: [
    { tipo: 'cambio', texto: 'En el móvil, lanzar un conjuro ya no abre el Registro encima del mapa: lo que toca hacer sale en su aviso.' },
    { tipo: 'arreglo', texto: 'En el móvil y la tableta, los estados, los avisos y el recuadro de lanzar ya no tapan las acciones ni las fichas.' },
    { tipo: 'arreglo', texto: 'Cuando el Máster lanza por un personaje, el botón de tirar el daño le sale también sobre la barra.' },
  ],
} satisfies Novedad;
