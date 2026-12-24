import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2326',
  titulo: 'La tira de la Mesa, ordenada',
  cambios: [
    { tipo: 'cambio', texto: 'La tira de la izquierda va por momentos de la partida: arriba, elegir, mover el mapa y medir; luego lo del Máster (pinceles, montar la escena y lo que ven los jugadores); después, consultar; y al pie, la vista del mapa, los atajos, deshacer, la hora, la campaña y los ajustes.' },
    { tipo: 'cambio', texto: 'Máster: niebla, muros y luces, figuras, terreno difícil y sombra van juntos en «Pinceles del Máster». Abre una fila para elegir uno, y el botón enseña el que tienes puesto. N, W y G siguen funcionando sin abrirla. «Pintar la sombra» ya no aparece y desaparece: sin sol sale apagada y dice cómo encenderlo.' },
    { tipo: 'cambio', texto: 'Máster: nada repetido. Mapas, Bestiario, Compendio y Cofres se abren desde el final de su cajón (Escenas, Criaturas y Botín). «Preparar la partida» se llama ahora «Más del Máster» y lleva Recursos, Fichas y PNJ.' },
    { tipo: 'cambio', texto: 'Cada botón tiene su dibujo y su nombre: la niebla es una nube, el ojo es «Ver como jugador», «Seguid mi cámara» es una cámara con un ojo y «Ajustes del mapa» se llama «Vista del mapa», como su letrero.' },
    { tipo: 'nuevo', texto: 'Los letreros de la tira dicen su tecla, y los atajos tienen su propio botón al pie (también con ?), con los mismos nombres que la tira: «Medir» y «Mover el mapa».' },
    { tipo: 'arreglo', texto: 'En un portátil los botones de la tira salen un poco más grandes.' },
  ],
} satisfies Novedad;
