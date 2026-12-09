import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1507',
  titulo: 'Tablero de investigación: un tablero vivo',
  cambios: [
    { tipo: 'nuevo', texto: 'Retratos vivos: si en «Personajes conocidos» alguien pasa a muerto o a desaparecido, su retrato del tablero cambia solo (gris con banda de luto, o desvaído con un interrogante).' },
    { tipo: 'nuevo', texto: 'Con «Traer» también puedes clavar páginas del Diario y lugares del Atlas; su botón te lleva a leer la página o al mapa con el lugar. Cada uno solo ve lo que tiene a la vista.' },
    { tipo: 'nuevo', texto: 'Cada pista guarda el día de la campaña en que se descubrió (lo secreto, el día en que el Máster lo revela) y se lee abajo, junto a quién la puso. Se puede corregir al editarla.' },
    { tipo: 'nuevo', texto: 'Línea del tiempo: arriba a la derecha, «Lo que se sabía». Desliza para ver el tablero como estaba un día: lo descubierto después se aparta.' },
    { tipo: 'nuevo', texto: 'Zonas de tinta: con «Tinta» en la barra de la izquierda, arrastra en la mesa para pintar una mancha de color con nombre (una facción, un lugar, una época). Se mueve arrastrando su nombre y se agranda por la esquina.' },
  ],
} satisfies Novedad;
