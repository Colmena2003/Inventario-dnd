import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0330',
  titulo: 'Las condiciones que dejan las criaturas duran lo que toca',
  cambios: [
    { tipo: 'arreglo', texto: 'Lo que deja un monstruo se acaba cuando dice su texto: al minuto, al final del turno o al soltarte. Si puedes repetir la salvación cada turno, la app te la pide. También con las criaturas homebrew, en español o en inglés.' },
    { tipo: 'arreglo', texto: 'El aliento del gorgón primero apresa y solo petrifica si fallas la segunda salvación. Quien te traga te suelta al morir.' },
    { tipo: 'arreglo', texto: 'El veneno que pide salvación ya no se suma al mordisco antes de tirarla.' },
    { tipo: 'arreglo', texto: 'El contemplador de 2014 tiene cada rayo por separado, también en sus acciones legendarias.' },
    { tipo: 'nuevo', texto: 'Si pulsas «Pasar turno» con una salvación sin tirar, te avisa. Pulsa otra vez y pasa igual.' },
    { tipo: 'cambio', texto: 'Garras, mordiscos y rayos llevan su icono, y al señalarlos se lee qué condición dejan y cuánto dura. Las criaturas que no andan se mueven volando sin tener que elegirlo.' },
  ],
} satisfies Novedad;
