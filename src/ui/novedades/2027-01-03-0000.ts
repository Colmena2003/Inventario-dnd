import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0000',
  titulo: 'Eldritch Smite ya pega',
  cambios: [
    { tipo: 'arreglo', texto: 'Brujo: Eldritch Smite gasta un espacio de pacto, tira su daño de fuerza y derriba a la criatura si es Enorme o menor. Está en la barra y en la tarjeta del ataque que impacta, también a distancia.' },
    { tipo: 'cambio', texto: 'Los castigos que se usan desde la tarjeta de un ataque salen con la criatura golpeada ya marcada.' },
    { tipo: 'arreglo', texto: 'Maneuvering Attack recuerda cuánto puede moverse el aliado y que no provoca el ataque de oportunidad del objetivo.' },
  ],
} satisfies Novedad;
