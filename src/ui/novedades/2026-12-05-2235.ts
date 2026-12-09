import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-2235',
  titulo: 'La barra del tablero enseña lo que cuesta cada cosa',
  cambios: [
    { tipo: 'nuevo', texto: 'Cada icono de la barra (rasgos, conjuros, objetos, armas y acciones comunes) lleva abajo sus costes: un círculo verde si gasta la acción, un triángulo naranja si gasta la acción adicional y un rombo violeta si gasta la reacción.' },
    { tipo: 'nuevo', texto: 'En combate, cuando gastas un recurso, se oscurece todo lo que lo necesita. Si tienes varias (dos acciones con la Oleada de acción, por ejemplo), no se oscurece hasta que gastas la última.' },
    { tipo: 'nuevo', texto: 'Las armas siguen encendidas mientras dura tu acción de Atacar, para que puedas hacer los ataques que te quedan.' },
    { tipo: 'nuevo', texto: 'Las acciones de las criaturas del Máster también llevan sus costes.' },
  ],
} satisfies Novedad;
