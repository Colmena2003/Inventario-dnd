import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1330',
  titulo: 'Tu compañero, contigo en el mapa',
  cambios: [
    { tipo: 'nuevo', texto: 'El defensor de acero, el cañón arcano, la bestia del explorador, el draco, el espíritu de fuego, el vestigio, el tentáculo, el eco y los demás compañeros de clase se traen con su rasgo: eliges cuál y aparece junto a ti, con sus números para tu nivel y su turno detrás del tuyo.' },
    { tipo: 'nuevo', texto: 'Sus ataques y lo que sabe hacer (reparar, dar PV temporales, cambiarse de sitio contigo…) salen en tu barra, con lo que cuesta mandarle: la acción, la adicional o uno de tus ataques.' },
    { tipo: 'nuevo', texto: 'Con el Pacto de la cadena, Encontrar familiar deja elegir sus formas especiales y tu familiar puede atacar. Con Undead Thralls, tus muertos vivientes son más y más duros.' },
    { tipo: 'arreglo', texto: 'Las bestias que invocas ya suman su Fuerza o su Destreza al daño.' },
    { tipo: 'arreglo', texto: 'Los rasgos que no gastan acción ya no te la quitan en combate.' },
  ],
} satisfies Novedad;
