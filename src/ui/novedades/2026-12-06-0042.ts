import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0042',
  titulo: 'La concentración se tira sola con cualquier daño',
  cambios: [
    { tipo: 'arreglo', texto: 'Si te concentras en un conjuro y te hace daño un conjuro o una criatura del tablero, la salvación de Constitución se tira sola (antes solo salía la CD en la tarjeta). Con «pedir confirmación» en las reglas automáticas, te la pide para que la tires tú.' },
    { tipo: 'nuevo', texto: 'Las criaturas del Máster también hacen su salvación de concentración al recibir daño, y pierden la concentración al caer a 0 PV o quedar incapacitadas.' },
  ],
} satisfies Novedad;
