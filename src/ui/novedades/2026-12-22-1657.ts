import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1657',
  titulo: 'Más reacciones cuando te atacan',
  cambios: [
    { tipo: 'nuevo', texto: 'Instinctive Charm (mago encantador): cuando te atacan, un botón pide la salvación al enemigo y, si la falla, su golpe va contra otro. En 2024 eliges tú contra quién; en 2014, va contra quien tenga más cerca.' },
    { tipo: 'nuevo', texto: 'Armor of Hexes (brujo Hexblade): si te da alguien bajo tu maldición, tira 1d6 y con 4 o más el golpe falla.' },
    { tipo: 'nuevo', texto: 'Cutting Words (bardo) también resta su dado al daño, no solo al ataque.' },
    { tipo: 'nuevo', texto: 'Sentinel at Death\'s Door de 2014 (clérigo de la Tumba) convierte un crítico en un golpe normal, tuyo o de un aliado a 30 pies.' },
    { tipo: 'nuevo', texto: 'Soul of Vengeance (paladín de Venganza) te ofrece el ataque de respuesta contra quien tiene tu Voto de enemistad.' },
    { tipo: 'nuevo', texto: 'Mage Slayer de 2014: atacas a quien lance un conjuro a tu lado, y tienes ventaja al salvar contra sus conjuros. En las dos ediciones, a quien dañas le cuesta más mantener la concentración.' },
    { tipo: 'arreglo', texto: 'Si una reacción como Escudo hace fallar un golpe, ya no te pide la salvación que solo tocaba si te daba.' },
  ],
} satisfies Novedad;
