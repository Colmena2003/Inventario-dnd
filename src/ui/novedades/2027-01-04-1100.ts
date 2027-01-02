import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-1100',
  titulo: 'Maldiciones y venenos que duran',
  cambios: [
    { tipo: 'arreglo', texto: 'Lo que un golpe de criatura deja más allá del turno se pone solo: la podredumbre de una momia impide recuperar PV, el aliento debilitante de un dragón de oro resta al daño hasta superar la salvación, la maldición de una lamia dura su hora…' },
    { tipo: 'arreglo', texto: 'Lo que cuelga de una condición se va con ella: al curarte el veneno del Pit Fiend ya puedes volver a recuperar PV. Remove Curse quita las maldiciones de criatura.' },
    { tipo: 'arreglo', texto: 'Las tiradas de las criaturas escriben bien el tipo de daño: «necrótico», no «necrotico».' },
  ],
} satisfies Novedad;
