import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1751',
  titulo: 'El ataque múltiple de las criaturas, de una vez',
  cambios: [
    { tipo: 'nuevo', texto: 'Las criaturas del Máster tienen un botón de Multiattack: con una sola acción va pidiendo a quién va cada ataque, y se puede elegir el siguiente sin esperar a los dados. Con alguien marcado, o uno solo al alcance, un botón lanza todos contra él.' },
    { tipo: 'nuevo', texto: 'La app sabe qué ataques combina cada una: el dragón rojo adulto de 2014 muerde una vez y usa dos veces la garra; el león de 2024 puede cambiar un zarpazo por su rugido.' },
    { tipo: 'arreglo', texto: 'Muchas criaturas atacaban de más o de menos: la medusa de 2014 hacía 8 ataques en vez de 3, y el contemplador de 2024, un rayo en vez de tres. También se corrige en las que ya tenías en la campaña.' },
  ],
} satisfies Novedad;
