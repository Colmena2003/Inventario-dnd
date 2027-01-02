import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-2100',
  titulo: 'Las criaturas se mueven con sus acciones',
  cambios: [
    { tipo: 'nuevo', texto: 'Una acción con la que una criatura se mueve (la legendaria del vampiro, Charge, Leap, Pounce, las alas de un dragón…) pide su casilla en el mapa, sin gastar su movimiento. El cartel avisa si provoca ataques de oportunidad.' },
    { tipo: 'nuevo', texto: 'Rampage: el gnoll se mueve y hace su ataque con la acción adicional.' },
  ],
} satisfies Novedad;
