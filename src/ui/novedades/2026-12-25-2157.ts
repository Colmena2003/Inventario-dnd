import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-2157',
  titulo: 'Las criaturas se descubren poco a poco en la niebla y la oscuridad',
  cambios: [
    { tipo: 'cambio', texto: 'Una criatura medio tapada por la niebla, medio a oscuras o medio detrás de un muro ya no desaparece entera ni sale entera: ves solo el trozo que asoma, y desde ese momento ya puedes elegirla, atacarla o lanzarle un conjuro. Según se destapa o se ilumina, se va viendo más.' },
    { tipo: 'arreglo', texto: 'Al colocar el área de un conjuro, el cartel ya no cuenta a las criaturas que no ves. El conjuro les da igual; en el registro, la que el Máster tiene escondida sale como «Criatura desconocida».' },
    { tipo: 'arreglo', texto: 'Mientras colocas el área de un conjuro, la rueda del ratón pulsada vuelve a mover el mapa.' },
  ],
} satisfies Novedad;
