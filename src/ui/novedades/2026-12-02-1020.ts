import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1020',
  titulo: 'Desplegables que enseñan todas las opciones',
  cambios: [
    { tipo: 'arreglo', texto: 'Los campos con lista (la clase del personaje, tipos de daño, condiciones, dados, coste o uso de una habilidad, el botín del bestiario y las carpetas del diario, los recursos y las escenas) ya enseñan todas sus opciones al pulsarlos, aunque tengan algo escrito. Antes solo salía lo que ya había puesto. Si escribes, la lista se filtra; con las flechas y Intro también se elige, y puedes seguir escribiendo algo que no esté en la lista.' },
  ],
} satisfies Novedad;
