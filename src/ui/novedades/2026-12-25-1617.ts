import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1617',
  titulo: 'Fichas más fieles al manual',
  cambios: [
    { tipo: 'arreglo', texto: 'El enano de 2014 ya no pierde 10 pies con armadura pesada aunque le falte Fuerza: su raza lo evita.' },
    { tipo: 'arreglo', texto: 'Nivel 19 de 2024: además de un don épico, puedes subir características o coger otra dote.' },
    { tipo: 'arreglo', texto: 'Linaje personalizado y tiefling variante (2014): su +2 va entero a una característica, sin partirlo en +1 y +1.' },
    { tipo: 'arreglo', texto: 'Creador de 2014: si la raza y el trasfondo te dan la misma habilidad, te avisa y eliges otra en su lugar.' },
    { tipo: 'arreglo', texto: 'Una jabalina, un hacha de mano o una lanza lanzadas ya no suman Tiro con arco ni ofrecen Ataque furtivo (la daga, que es sutil, sí).' },
    { tipo: 'arreglo', texto: 'Bárbaro y monje a la vez: vale la Defensa sin armadura de la primera clase que cogiste.' },
  ],
} satisfies Novedad;
