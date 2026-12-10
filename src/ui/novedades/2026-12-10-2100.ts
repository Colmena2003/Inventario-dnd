import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-2100',
  titulo: 'La biblioteca de objetos, en tabla y con carpetas para el Máster',
  cambios: [
    { tipo: 'nuevo', texto: 'Biblioteca en tabla: además de las cartas («Estantería»), ahora se puede ver como una tabla de compendio con nombre, rareza, tipo, valor, peso y quién lo tiene. Se ordena pulsando cada columna y se elige la vista arriba a la derecha.' },
    { tipo: 'nuevo', texto: 'Buscar sin tildes ni mayúsculas, palabra a palabra («pocion curacion» encuentra «Poción de curación mayor»), y filtrar por una o varias rarezas de un clic. La tecla / lleva al buscador.' },
    { tipo: 'nuevo', texto: 'La rareza ya no depende solo del color: cada una tiene su forma de gema (común círculo, poco común triángulo, raro rombo, muy raro pentágono, legendario estrella, artefacto sol).' },
    { tipo: 'nuevo', texto: 'Para el Máster: carpetas (con subcarpetas, «Arco 2/Cripta de Vell») y etiquetas a la izquierda; se arrastran filas a una carpeta para moverlas.' },
    { tipo: 'nuevo', texto: 'Para el Máster: escribe un nombre en la fila de arriba y pulsa Enter para crear un objeto al momento; nace en la carpeta, rareza y tipo que estés mirando. Rareza, tipo, valor, peso y carpeta se cambian en la propia celda; doble clic en el nombre para renombrar.' },
    { tipo: 'nuevo', texto: 'Para el Máster: marca varias filas (Mayús para un tramo) y muévelas, etiquétalas, cambia su rareza o tipo, duplícalas (Ctrl+D), crea sus versiones +1, +2 y +3 con la rareza de la Guía del Dungeon Master, o quítalas (Supr). Todo se deshace con Ctrl+Z.' },
    { tipo: 'nuevo', texto: 'Lo que el Máster crea en la biblioteca es secreto: la party no lo ve hasta que alguien recibe el objeto o el Máster pulsa «Enseñar a la party».' },
  ],
} satisfies Novedad;
