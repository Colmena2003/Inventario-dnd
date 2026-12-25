import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0620',
  titulo: 'Crear un personaje, más claro y con todo su equipo',
  cambios: [
    { tipo: 'arreglo', texto: 'Los trasfondos de todos los libros dan ya su equipo inicial y su oro. Antes solo lo daban los del Manual del Jugador: 136 decían que no traían nada.' },
    { tipo: 'arreglo', texto: 'Cada clase enseña sus características principales del Manual: el monje es de Destreza y Sabiduría, no de Fuerza; el guerrero, de Fuerza o Destreza.' },
    { tipo: 'cambio', texto: 'La matriz estándar empieza con los valores más altos en lo que usa tu clase, y las características principales van marcadas. Puedes cambiarla como quieras.' },
    { tipo: 'cambio', texto: 'Los trasfondos salen ordenados por libro, con el Manual primero, y al pulsar «decisiones pendientes» vas a la etapa donde falta algo.' },
  ],
} satisfies Novedad;
