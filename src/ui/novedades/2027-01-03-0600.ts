import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0600',
  titulo: 'Artífice, monje místico y bardo de la Creación',
  cambios: [
    { tipo: 'nuevo', texto: 'Artífice de 2024 (nivel 6): Magic Item Tinker carga con un espacio los objetos que has creado, los convierte en un espacio o los cambia por otro de tus planos. El objeto se actualiza solo.' },
    { tipo: 'cambio', texto: 'Soul of Artifice: al caer a 0 PV eliges qué objetos deshaces (2024) o qué infusión acabas (2014), y desaparecen o acaban solos.' },
    { tipo: 'nuevo', texto: 'Monje de las artes místicas (2024): en Monk\'s Focus puedes cambiar espacios por puntos de foco y puntos por un espacio gastado.' },
    { tipo: 'nuevo', texto: 'Bardo de la Creación: la Inspiración que da lleva su mota. En una prueba tira dos dados y cuenta el mejor, en una salvación da PV temporales y en un ataque dice la CD y el daño de trueno.' },
    { tipo: 'arreglo', texto: 'Al monje de 2024 no le salía el botón de repetir una salvación fallada con 1 punto de foco (Disciplined Survivor, nivel 14).' },
  ],
} satisfies Novedad;
