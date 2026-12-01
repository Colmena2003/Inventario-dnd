import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-1500',
  titulo: 'Escenas: escena principal, carpetas que se pliegan y la cuadrícula a medida',
  cambios: [
    { tipo: 'nuevo', texto: 'Escena principal: cada campaña tiene una, siempre a la vista y que no se puede borrar. Es la que veis cuando el Máster no os ha llevado a ningún mapa, y adonde volvéis cuando os retira de uno (menú «⋯» de la escena › «Retirar de aquí»), sin tener que mandaros a otro.' },
    { tipo: 'nuevo', texto: 'Para el Máster, «Cuadrícula de la escena» tiene su propio engranaje junto a los «⋯» de cada escena: tamaño y posición de las casillas, tamaño del lienzo (ancho y alto en casillas enteras, sin deformarlas), color de la cuadrícula y color del fondo del tablero, cualquiera en RGB. El engranaje de arriba a la derecha queda para lo que se usa jugando.' },
    { tipo: 'cambio', texto: '«Alinear con el mapa» ya no se fía de una sola casilla: marcas varios rectángulos de varias casillas (en el centro y en las esquinas) y calcula la cuadrícula que mejor casa con todos. Te dice qué zonas faltan por comprobar y avisa si el dibujo del mapa no es regular y no puede casar perfecto.' },
    { tipo: 'nuevo', texto: 'Las carpetas de escenas se pliegan y despliegan (y hay «Plegar todas»); cada navegador recuerda cuáles dejaste cerradas.' },
    { tipo: 'arreglo', texto: 'El cajón de escenas ya no se vuelve transparente al pasar el ratón, y «Escena nueva» está arriba, siempre a mano aunque haya muchas escenas.' },
    { tipo: 'arreglo', texto: 'El menú «⋯» de las escenas del final de la lista ya no se sale de la pantalla: sube para caber (también al desplegar «Llevar a…»).' },
  ],
} satisfies Novedad;
