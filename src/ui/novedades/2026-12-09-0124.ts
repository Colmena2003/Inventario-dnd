import type { Novedad } from '../novedades';

export default {
  id: '2026-12-09-0124',
  titulo: 'Arreglos en las fichas de criaturas',
  cambios: [
    { tipo: 'arreglo', texto: 'Una criatura incapacitada o a 0 PV ya no puede usar sus acciones ni lanzar conjuros.' },
    { tipo: 'arreglo', texto: 'El crítico automático contra criaturas paralizadas o inconscientes ahora comprueba que estén a 5 pies en el tablero.' },
    { tipo: 'nuevo', texto: 'El Máster puede marcar un ataque de criatura como mágico para que atraviese resistencias a ataques no mágicos.' },
    { tipo: 'arreglo', texto: 'Las resistencias de criaturas a armas no mágicas o no plateadas ahora se respetan al aplicar daño; el Máster puede marcar un arma como plateada.' },
    { tipo: 'arreglo', texto: 'Los conjuros de curación y los PV temporales también se aplican a criaturas aliadas elegidas como objetivo.' },
    { tipo: 'arreglo', texto: 'Las defensas de criatura que no tienen un icono específico conservan un indicador y muestran su texto al pasar el ratón.' },
  ],
} satisfies Novedad;
