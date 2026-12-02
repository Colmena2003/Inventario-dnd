import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1950',
  titulo: 'Plantillas de área en el mapa y salvaciones que se tiran solas',
  cambios: [
    { tipo: 'nuevo', texto: 'Los conjuros de área (Manos ardientes, Bola de fuego, Ola atronadora, Relámpago…) se colocan en el mapa: el cono, la línea y el cubo salen de quien lanza y giran con el ratón; la esfera va donde apuntes, sin pasar de su alcance. Lo que queda dentro brilla con el color del conjuro y lo de fuera se apaga. Clic para fijarla; Esc o clic derecho para deshacerla.' },
    { tipo: 'nuevo', texto: 'Las criaturas a las que alcanza un conjuro (por el área o porque las elijas) tiran ellas solas su salvación con su propio bono. El resultado sale debajo del conjuro en el registro, el daño les llega según la hayan superado o no, y el efecto (Inmovilizar persona, Perdición…) solo se queda en las que la fallan.' },
    { tipo: 'cambio', texto: 'Los iconos de efectos y condiciones sobre los tokens ya no llevan el aro de color que tapaba el dibujo. En la pestaña Grupo se mantiene.' },
  ],
} satisfies Novedad;
