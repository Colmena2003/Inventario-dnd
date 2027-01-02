import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-0200',
  titulo: 'Los ataques a un enemigo marcado ya no se pierden',
  cambios: [
    { tipo: 'arreglo', texto: 'Atacar a quien lleva Vex, Guiding Bolt o Studied Attacks ya no hace desaparecer el ataque con el aviso «Solo el DM mete, saca y cambia las criaturas». Tampoco un crítico con Vex, Sap o Slow.' },
    { tipo: 'arreglo', texto: 'El estilo de combate Protection de 2024 funciona desde la pantalla de quien protege.' },
    { tipo: 'arreglo', texto: 'Fallar una salvación que te hace perder la concentración ya quita lo que mantenías en los demás.' },
    { tipo: 'arreglo', texto: 'El ataque de una criatura invocada dice su bono de verdad antes de lanzarlo, no «+0».' },
  ],
} satisfies Novedad;
