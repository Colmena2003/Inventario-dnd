import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1500',
  titulo: 'Objetos y momentos del mapa, más pulidos',
  cambios: [
    { tipo: 'nuevo', texto: 'Máster: si dos objetos del mapa se pisan, el clic derecho trae uno al frente o lo envía al fondo.' },
    { tipo: 'cambio', texto: 'Máster: arrastrar objetos va más fluido, y un empujón con las flechas se deshace de una vez con Ctrl + Z.' },
    { tipo: 'cambio', texto: 'Un momento nuevo sale con los mismos objetos que se ven en el de ahora.' },
    { tipo: 'arreglo', texto: 'Al cambiar la imagen de un momento ya enseñado, la nueva no se ve en Recursos hasta que se enseña.' },
    { tipo: 'arreglo', texto: 'Ajustar la cuadrícula y cambiar de momento enseguida ya no la guarda en el momento equivocado.' },
  ],
} satisfies Novedad;
