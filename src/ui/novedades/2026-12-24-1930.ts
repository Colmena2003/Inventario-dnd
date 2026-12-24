import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-1930',
  titulo: 'Repaso general: ventanas, compendio y pantallas vacías',
  cambios: [
    { tipo: 'arreglo', texto: 'Al abrir una ventana, lo de detrás ya no sale repetido y del revés: se queda en su sitio, oscurecido.' },
    { tipo: 'cambio', texto: 'El compendio va más ligero: abrir los conjuros o los objetos mágicos y buscar en ellos ya no se atasca.' },
    { tipo: 'arreglo', texto: 'Con el teclado, al abrir una ventana entras en ella: Tab la recorre sin salirse, Escape la cierra y vuelves a donde estabas.' },
    { tipo: 'cambio', texto: 'Tiendas, bestiario, personajes conocidos, PNJ y diario, cuando están vacíos, traen el botón para empezar.' },
    { tipo: 'arreglo', texto: 'Botones en su sitio: los de «Añadir» de la ficha no se salen, los iconos quedan a la altura del texto, «Apuntar a alguien» usa todo el ancho y el dado ya no tapa la CD de conjuros en Estadísticas.' },
  ],
} satisfies Novedad;
