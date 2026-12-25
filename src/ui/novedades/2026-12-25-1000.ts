import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1000',
  titulo: 'El evocador no quema a sus amigos',
  cambios: [
    { tipo: 'nuevo', texto: 'Sculpt Spells: la Fireball de un mago evocador deja a salvo a los suyos (hasta uno más que el nivel del conjuro). Superan la salvación solos y no reciben daño, en 2014 y en 2024.' },
    { tipo: 'nuevo', texto: 'Potent Cantrip: quien supera la salvación contra un truco del evocador recibe la mitad del daño; en 2024, también si falla el ataque.' },
    { tipo: 'nuevo', texto: 'Cuando fallas pero haces daño igual (Potent Cantrip, la maestría Graze), sale el botón sobre la barra, sin abrir el registro.' },
    { tipo: 'nuevo', texto: 'Con una acción preparada, fuera de tu turno la barra se enciende: lo que uses gasta la reacción. Las criaturas del Máster también pueden hacer lo que habían preparado; antes no les dejaba.' },
  ],
} satisfies Novedad;
