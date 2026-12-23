import type { Novedad } from '../novedades';

export default {
  id: '2026-12-23-1155',
  titulo: 'Los conjuros de tu raza, en una tabla',
  cambios: [
    { tipo: 'nuevo', texto: 'Al mirar una raza o especie en el creador, si da conjuros los ves en una tabla con su icono: a qué nivel llega cada uno, cuántas veces se lanza y con qué característica. Al pulsar uno se lee su resumen.' },
    { tipo: 'nuevo', texto: 'Si la raza deja elegir un truco, como el alto elfo, la tabla enseña todos los posibles antes de decidirte.' },
  ],
} satisfies Novedad;
