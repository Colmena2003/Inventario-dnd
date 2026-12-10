import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-0210',
  titulo: 'Reaccionar antes de que te den',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando una criatura te ataca y tienes una reacción que sirve (Escudo, Esquiva asombrosa, Desviar proyectiles o Absorber elementos), el golpe espera: te sale un aviso encima de la barra con la tirada, el daño y lo que quedaría con cada reacción. Un clic y listo; «Nada» o dejar pasar los 15 segundos aplica el golpe entero.' },
    { tipo: 'cambio', texto: 'Si nadie puede reaccionar, el golpe se aplica en el acto, como antes. Escudo solo se ofrece cuando de verdad haría fallar el ataque.' },
    { tipo: 'cambio', texto: 'En el registro, el golpe pendiente dice a quién se espera; el Máster tiene «Aplicar ya» para no esperar.' },
    { tipo: 'nuevo', texto: 'Resistencia legendaria: si una criatura con ese rasgo falla la salvación de un conjuro, al Máster le sale en la tarjeta un botón con los usos que le quedan. Un clic y la supera: se gasta el uso, se le quita lo que le había puesto el conjuro y el daño le llega como a quien la supera.' },
    { tipo: 'nuevo', texto: 'En Ajustes, «Reacciones» tiene tres modos: Sola (el golpe espera solo si alguien puede reaccionar), Preguntando (todo golpe de criatura espera a que el Máster pulse «Aplicar ya», para meter a mano rasgos caseros) y Nada.' },
    { tipo: 'cambio', texto: 'El golpe contra quien puede usar Escudo ya no pide «Recibir el golpe» después: sale el aviso de reacción, con un clic usas Escudo y el golpe se mira contra tu CA nueva, sin más botones.' },
  ],
} satisfies Novedad;
