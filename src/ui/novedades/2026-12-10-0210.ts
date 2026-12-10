import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-0210',
  titulo: 'Reaccionar antes de que te den',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando una criatura te ataca y tienes una reacción que sirve (Escudo, Esquiva asombrosa, Desviar proyectiles o Absorber elementos), el golpe espera: te sale un aviso encima de la barra con la tirada, el daño y lo que quedaría con cada reacción. Un clic y listo; «Nada» o dejar pasar los 15 segundos aplica el golpe entero.' },
    { tipo: 'cambio', texto: 'Si nadie puede reaccionar, el golpe se aplica en el acto, como antes. Escudo solo se ofrece cuando de verdad haría fallar el ataque.' },
    { tipo: 'cambio', texto: 'En el registro, el golpe pendiente dice a quién se espera; el Máster tiene «Aplicar ya» para no esperar.' },
  ],
} satisfies Novedad;
