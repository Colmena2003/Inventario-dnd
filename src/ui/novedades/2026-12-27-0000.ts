import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0000',
  titulo: 'Las criaturas embisten',
  cambios: [
    { tipo: 'arreglo', texto: 'Las criaturas que corren en línea recta hacia ti y te golpean hacen su daño de más y te derriban, como dicen Charge, Pounce y parecidas: jabalíes, minotauros, centauros, leones y otras. Hay que estar en combate.' },
    { tipo: 'arreglo', texto: 'Los hobgoblins, espías y asesinos (2014) suman su daño de más cuando toca y una vez por turno. Los goblins de 2024 solo suman el suyo si atacan con ventaja: antes lo sumaban siempre.' },
    { tipo: 'arreglo', texto: 'El caballero de la muerte, la erinia y otras criaturas hacen su segundo daño, que se perdía. Dos orcos no hacían ninguno con su lanza. Los enjambres pegan la mitad cuando están a media vida.' },
  ],
} satisfies Novedad;
