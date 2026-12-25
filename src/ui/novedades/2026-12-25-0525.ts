import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0525',
  titulo: 'Grupos y combates grandes, sin nadie escondido',
  cambios: [
    { tipo: 'nuevo', texto: 'Si en el inventario grupal o en la iniciativa hay más gente de la que cabe, un botón dice cuántos faltan («+3») y lleva hasta ellos.' },
    { tipo: 'arreglo', texto: 'Los tokens de las criaturas numeradas se distinguen: «Lobo 12» sale como L12, no como L1.' },
    { tipo: 'arreglo', texto: 'La bolsa de monedas ya no tapa el nombre del personaje, y con seis o más en Estadísticas los nombres se leen.' },
  ],
} satisfies Novedad;
