import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-0142',
  titulo: 'Cada uno tira su salvación',
  cambios: [
    { tipo: 'nuevo', texto: 'Las áreas (Bola de fuego, un aliento, Golpe aturdidor…) ya no tiran las salvaciones solas. Cada jugador afectado ve un botón dorado «Tirar salvación» en el registro y encima de su barra del tablero. Las de las criaturas, el Máster.' },
    { tipo: 'nuevo', texto: 'Mientras falte alguien, el registro pone «pendiente» al lado de su nombre. Cuando la tira, sale su resultado como siempre y le llega lo que toque: el daño entero, la mitad o la condición. El daño de un conjuro espera a que estén todas, y el Máster puede tirar las que falten.' },
    { tipo: 'nuevo', texto: 'Si una criatura ataca a alguien que tiene una reacción como Escudo, el golpe espera: puedes usar Escudo (+5 a la CA) y luego «Recibir el golpe», que se mira contra tu CA nueva.' },
    { tipo: 'nuevo', texto: 'Si fallas un ataque por poco y tienes con qué, te sale un botón dorado para gastarlo antes de resolverlo: Inspiración bárdica, Ataque preciso (un dado de superioridad) o Golpe guiado (+10).' },
    { tipo: 'cambio', texto: 'Si ya tienes un objetivo marcado, el daño de tu ataque va directo a él, sin preguntar a quién. El botón «…» deja elegir otro.' },
    { tipo: 'cambio', texto: 'El botón para tirar lo que te pide el Máster es ahora dorado y sin el dado.' },
    { tipo: 'cambio', texto: 'En Ajustes → Automatismos, «Cada uno tira su salvación» se puede apagar para volver a que la app las tire todas al momento.' },
  ],
} satisfies Novedad;
