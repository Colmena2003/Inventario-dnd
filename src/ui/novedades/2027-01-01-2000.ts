import type { Novedad } from '../novedades';

export default {
  id: '2027-01-01-2000',
  titulo: 'Botones que no se alcanzaban',
  cambios: [
    { tipo: 'arreglo', texto: 'Crear un rasgo desde el registro: el formulario se desplaza y ya se llega al botón «Añadir».' },
    { tipo: 'arreglo', texto: 'En el móvil, la ficha grande de un objeto enseña el texto y los botones, no solo la imagen.' },
    { tipo: 'arreglo', texto: 'En la tableta, «¿Quién tira?» enseña a todos los personajes y «Desglose», todas las habilidades.' },
    { tipo: 'arreglo', texto: 'En la tableta y el móvil se pueden tocar todas las «Herramientas de la campaña», y «Buscar» y «Ajustes» ya no quedan fuera de la pantalla.' },
  ],
} satisfies Novedad;
