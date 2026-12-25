import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0720',
  titulo: 'Subir de nivel y editar la ficha',
  cambios: [
    { tipo: 'arreglo', texto: 'Al subir de nivel cogiendo tu primer nivel de bardo eliges el instrumento que te da la multiclase, y sale en la ficha.' },
    { tipo: 'arreglo', texto: 'Pícaros, druidas y artífices hechos a mano o hace tiempo ya tienen en la ficha las herramientas de su clase.' },
    { tipo: 'cambio', texto: 'Al coger otra clase, el aviso de requisitos mira también los de las clases que ya tienes, como pide el manual.' },
    { tipo: 'cambio', texto: 'Si creas un personaje a mano por encima del nivel 1, un botón le pone los puntos de golpe que le tocan por sus clases.' },
  ],
} satisfies Novedad;
