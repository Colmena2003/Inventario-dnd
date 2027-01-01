import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-2000',
  titulo: 'Conjuros de mejora, según su edición',
  cambios: [
    { tipo: 'arreglo', texto: 'Enhance Ability pone sola la ventaja en las pruebas y habilidades de la característica que elijas. En 2014, Constitución da además 2d6 PV temporales.' },
    { tipo: 'nuevo', texto: 'Ceremony deja elegir el rito: la boda sube la CA, la dedicación suma 1d4 a las salvaciones y la mayoría de edad, 1d4 a las pruebas.' },
    { tipo: 'arreglo', texto: 'Mind Blank hace inmune al daño psíquico, no solo resistente. En 2024, Stoneskin resiste también los golpes mágicos, Feign Death hace inmune a envenenado y Heroes’ Feast da resistencia al veneno en lugar de ventaja en Sabiduría.' },
    { tipo: 'arreglo', texto: 'Gaseous Form y Wind Walk ponen su vuelo y sus resistencias; Spider Climb, la velocidad de trepar, y Freedom of Movement de 2024, la de nadar.' },
  ],
} satisfies Novedad;
