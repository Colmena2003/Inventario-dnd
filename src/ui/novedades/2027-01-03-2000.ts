import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-2000',
  titulo: 'Los mordiscos que drenan, drenan',
  cambios: [
    { tipo: 'nuevo', texto: 'El mordisco de un vampiro, el Life Drain de un espectro y parecidos te bajan los PV máximos hasta tu descanso largo, como efecto de tu ficha. Si su texto pide una salvación, solo al fallarla.' },
    { tipo: 'nuevo', texto: 'Las criaturas que se curan con el daño que hacen (vampiros, demilich, aboleth…) recuperan esos PV solas.' },
  ],
} satisfies Novedad;
