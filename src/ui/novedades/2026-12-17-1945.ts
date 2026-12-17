import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1945',
  titulo: 'Ayudar, Empujar, Derribar y Agarrar ya hacen lo que dicen',
  cambios: [
    { tipo: 'nuevo', texto: 'Ayudar con un enemigo a 5 pies: el próximo ataque de un aliado contra él lleva la ventaja sola, y el arma lo dice. Si nadie la usa, se va al empezar tu turno.' },
    { tipo: 'nuevo', texto: 'Empujar, Derribar y Agarrar van con un clic contra el enemigo que tengas marcado o el único que tengas pegado; si hay varios, lo eliges en el mapa.' },
    { tipo: 'nuevo', texto: 'Quien lo recibe se resiste con su botón dorado (con Atletismo o Acrobacias en 2014, con una salvación en 2024). Si pierde, queda derribado, agarrado o se aparta 5 pies en el mapa.' },
    { tipo: 'nuevo', texto: 'Derribar tiene su propio icono en la barra, aparte de Empujar.' },
    { tipo: 'nuevo', texto: 'Si te agarran, sale el botón «Soltarse»: gasta tu acción y tira lo que mejor se te dé.' },
    { tipo: 'arreglo', texto: 'Con las reglas de 2024, estar agarrado da desventaja al atacar a quien no te agarra.' },
  ],
} satisfies Novedad;
