import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1440',
  titulo: 'Tablero de investigación: lo que sabe la party y lo que guarda el Máster',
  cambios: [
    { tipo: 'nuevo', texto: 'Cada pista puede estar confirmada (sello de tinta verde «Confirmado») o descartada (apagada, tachada en cruz y con «Descartado»). Se cambia con clic derecho; quien la puso decide, y queda apuntado en el registro de partida.' },
    { tipo: 'nuevo', texto: 'El Máster tiene en la barra de la izquierda el botón «A la vista / Secreto»: en secreto, lo que clava o ata solo lo ve él (medio transparente y con borde a trazos) hasta que lo revele.' },
    { tipo: 'nuevo', texto: 'Pistas a medias: el Máster puede enseñar solo el título y guardarse el resto para más adelante. La party ve el título y «El Máster aún no lo ha enseñado todo».' },
    { tipo: 'nuevo', texto: 'Para quién: el Máster puede enseñar una pista solo a algunos personajes (clic derecho › Para quién…). Los demás no la ven.' },
    { tipo: 'nuevo', texto: 'Al revelar algo, aparece ante todos con el lacre estampándose y el cordel tensándose (un clic lo salta), y se apunta en el registro de partida. Lo que es solo para algunos no sale en el registro.' },
    { tipo: 'nuevo', texto: 'Mientras alguien mueve un pergamino, los demás leen encima «Brom lo está moviendo». Solo en las campañas compartidas.' },
  ],
} satisfies Novedad;
