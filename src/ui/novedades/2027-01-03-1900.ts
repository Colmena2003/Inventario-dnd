import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1900',
  titulo: 'Las criaturas curan, se teletransportan y usan sus acciones astutas',
  cambios: [
    { tipo: 'arreglo', texto: 'Las curas de las criaturas (Healing Touch, Heal Self, Repair…) curan: antes le quitaban esos puntos a quien tocaban. War Cry y parecidas dan sus PV temporales.' },
    { tipo: 'nuevo', texto: 'Una criatura que se teletransporta elige su casilla en el mapa, como un personaje.' },
    { tipo: 'nuevo', texto: 'Cunning Action, Nimble Escape y parecidas abren un menú para Correr, Retirarse o Esconderse como acción adicional.' },
    { tipo: 'nuevo', texto: 'Shell Defense, el Haste del gólem de arcilla y el Shimmering Shield del unicornio suben la CA.' },
  ],
} satisfies Novedad;
