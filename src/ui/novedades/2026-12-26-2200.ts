import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-2200',
  titulo: 'Quien golpea, se quema',
  cambios: [
    { tipo: 'arreglo', texto: 'Fire Shield, Armor of Agathys, Shadow of Moil y Death Armor hacen solos su daño a quien te golpea, con su distancia y sus límites. Armor of Agathys se acaba al quedarte sin sus PV temporales.' },
    { tipo: 'arreglo', texto: 'Las criaturas que queman a quien las golpea (azer, balor, elemental de fuego, salamandra, remorhaz, pudin negro…) también: si aciertas cuerpo a cuerpo a 5 pies, recibes el daño y sale en el registro.' },
    { tipo: 'arreglo', texto: 'Lo mismo con las llamas de Phlegethos, la represalia de la magia salvaje (2014) y Shadowmoor Hexer.' },
  ],
} satisfies Novedad;
