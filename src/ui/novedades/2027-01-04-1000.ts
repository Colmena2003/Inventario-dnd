import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-1000',
  titulo: 'Los golpes de criatura dejan huella',
  cambios: [
    { tipo: 'arreglo', texto: 'En combate, los ataques de criatura que frenan, dejan sin reacción, impiden recuperar PV, bajan la CA o dan desventaja hasta el turno siguiente (el arco del Frost Giant, el aliento lento de un dragón de cobre, el mordisco del Worg…) ya lo ponen solos en el objetivo y se quita solo. Antes había que leerlo y acordarse.' },
    { tipo: 'arreglo', texto: 'Si tu personaje es inmune a una condición, el golpe de una criatura ya no se la pone.' },
  ],
} satisfies Novedad;
