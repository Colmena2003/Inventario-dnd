import type { Novedad } from '../novedades';

export default {
  id: '2026-12-23-1115',
  titulo: 'Lo que tu raza te da al subir de nivel',
  cambios: [
    { tipo: 'nuevo', texto: 'Al subir de nivel hay un paso «Tu raza» (o «Tu especie») con los conjuros y rasgos que te llegan en ese nivel: la oscuridad del drow, la magia del tiefling, el vuelo del dracónido de 2024… Entran solos en la ficha.' },
    { tipo: 'nuevo', texto: 'Si tu raza deja elegir la característica con la que lanza sus conjuros, la eliges una vez al crear el personaje y queda guardada para todos, también los que lleguen después. Si tu personaje es de antes, te la pide al subir, y se cambia en Rasgos, dentro de tu raza.' },
    { tipo: 'nuevo', texto: 'Alto elfo y elfo de Lorwyn de 2024 y khoravar: el truco que se cambia al acabar un descanso largo se elige desde su rasgo en la ficha.' },
    { tipo: 'arreglo', texto: 'Los conjuros de raza que el libro deja lanzar también con tus espacios ya lo permiten, además de su uso gratis. Los personajes de antes se ponen al día al abrir su ficha.' },
    { tipo: 'arreglo', texto: '14 subrazas de 2014 (varios tieflings, dracónidos de Wildemount y marcas de Eberron) sumaban aumentos de característica de más al crear un personaje. Los ya creados conservan los suyos: revísalos con tu Máster.' },
    { tipo: 'arreglo', texto: 'Dhampir y reborn de 2014 eligen al crearse las dos habilidades de Ancestral Legacy, y los semielfos de linaje drow, lunar, solar y silvano eligen dos, no cuatro.' },
    { tipo: 'arreglo', texto: 'El verdan es pequeño hasta el nivel 5 y pasa a mediano al alcanzarlo.' },
  ],
} satisfies Novedad;
