import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1330',
  titulo: 'La mano, y muros y luces más fáciles',
  cambios: [
    { tipo: 'arreglo', texto: 'Dentro de una habitación cerrada ya no se ve la luz de una antorcha que está fuera: ni asomando por el muro ni en lo que ya habías explorado.' },
    { tipo: 'nuevo', texto: 'Una mano en las herramientas del mapa (tecla V) para arrastrarlo con el botón izquierdo. Con la rueda pulsada se sigue moviendo igual.' },
    { tipo: 'cambio', texto: 'Las herramientas del mapa se sueltan con la flecha, con clic derecho o con Esc.' },
    { tipo: 'cambio', texto: 'Para el Máster: los muros se trazan también arrastrando, y el clic derecho deja una esquina y sigue en otra dirección.' },
    { tipo: 'cambio', texto: 'Para el Máster: las luces se arrastran sin saltos y alumbran mientras las mueves. El menú trae hechas la vela, la antorcha, la lámpara y las linternas.' },
  ],
} satisfies Novedad;
