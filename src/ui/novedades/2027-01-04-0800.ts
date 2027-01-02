import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-0800',
  titulo: 'Las criaturas devuelven el golpe',
  cambios: [
    { tipo: 'arreglo', texto: 'Las reacciones de criatura que responden a un golpe (Hellish Rebuke, Magical Backlash, Price of Defiance, Unbridled Fury, Berserk Lashing…) le salen al Máster encima de la barra con su botón: tira el ataque o pide la salvación a quien la ha herido. Antes solo gastaban la reacción y enseñaban el texto.' },
    { tipo: 'arreglo', texto: 'Si Riposte del Pirate Captain o Counterattack del Warrior Commander hacen fallar el golpe, el ataque que regalan sale con su botón y no gasta nada más.' },
  ],
} satisfies Novedad;
