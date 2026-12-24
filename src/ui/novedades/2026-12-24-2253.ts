import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2253',
  titulo: 'La tira de la Mesa, más ordenada: un menú cada vez',
  cambios: [
    { tipo: 'arreglo', texto: 'En la tira de la izquierda solo queda abierto un menú: al abrir Escenas, Criaturas, Botín, Preparar la partida, Ajustes del mapa, Diario, Música o las paletas de Niebla, Muros y Figuras, se cierra el que hubiera. Ya no se quedan dos montados uno encima del otro.' },
    { tipo: 'arreglo', texto: 'El Diario de la tira se cierra con Escape o con un clic fuera, como los demás menús. Vacío, lleva un botón para ir a escribir en el diario del cofre.' },
    { tipo: 'arreglo', texto: 'La ficha de una criatura (doble clic en ella, el Máster) se cierra con Escape, como decía, y al cambiar de escena.' },
    { tipo: 'arreglo', texto: 'En combate, «¿A quién atacas…?» ya no tapa el aviso de movimiento parado; con el Registro abierto, la cinta de iniciativa no se mete debajo; y «Lo que toca» no queda tapado por la tira de lanzar un conjuro.' },
    { tipo: 'cambio', texto: 'Los botones apagados del Máster dicen por qué al pasar el ratón: «Al mapa» y «Otra vez» de un encuentro, el «+» de una criatura que ya no está en el bestiario, «Usar esta alineación», el «Al mapa» del dinero y «Llevar a los marcados».' },
  ],
} satisfies Novedad;
