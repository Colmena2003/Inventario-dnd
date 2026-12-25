import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0730',
  titulo: 'Conjuros de raza y de clase a la vez',
  cambios: [
    { tipo: 'arreglo', texto: 'En 2014, si tu raza da un conjuro una vez al día y tu clase o subclase también lo tiene (el Darkness de un tiefling Oathbreaker, el Faerie Fire de un drow druida), ahora tienes los dos: el gratis de la raza y el que se lanza con espacios. Antes solo salía el de la raza.' },
    { tipo: 'arreglo', texto: 'Ese conjuro ya se puede aprender con la clase al subir de nivel y en «Elegir conjuros disponibles». A los personajes ya creados les llega solo el que les falte de la subclase.' },
  ],
} satisfies Novedad;
