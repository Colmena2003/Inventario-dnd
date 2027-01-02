import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-0500',
  titulo: 'Aid también sube la vida de las criaturas',
  cambios: [
    { tipo: 'arreglo', texto: "Aid y Heroes' Feast lanzados sobre una criatura o un compañero le suben los PV y los PV máximos. Al acabar el conjuro, vuelven a los suyos." },
    { tipo: 'arreglo', texto: 'Los mordiscos que drenan (un vampiro, un wight) y Harm bajan los PV máximos de las criaturas igual que los de un personaje.' },
    { tipo: 'arreglo', texto: 'Ray of Enfeeblement de 2014: la criatura afectada hace la mitad de daño con sus armas de Fuerza, sin restarlo a mano.' },
    { tipo: 'arreglo', texto: 'Lo que dura «hasta un descanso» también se acaba en las criaturas.' },
  ],
} satisfies Novedad;
