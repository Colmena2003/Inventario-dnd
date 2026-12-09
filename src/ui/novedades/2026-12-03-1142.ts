import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-1142',
  titulo: 'Tablero de investigación: pergaminos, sellos de lacre y cordel',
  cambios: [
    { tipo: 'nuevo', texto: 'En el cofre, «Investigación»: una mesa de madera donde la party y el Máster clavan pistas. Varios tableros (la trama principal, las facciones, un misterio…), cada uno con su cinta de color arriba.' },
    { tipo: 'nuevo', texto: 'Se clavan imágenes con marco, notas cortas, pistas largas, sellos sueltos y cosas de la campaña (un personaje, un PNJ conocido, una criatura del bestiario de la party o un objeto de la biblioteca) que abren su ficha. Una imagen también se puede pegar con Ctrl+V.' },
    { tipo: 'nuevo', texto: 'Cada cosa va sujeta con un sello de lacre: eliges su color y el dibujo grabado (calavera, ojo, corona, interrogación…).' },
    { tipo: 'nuevo', texto: 'Todo se mueve igual: clic y arrastrar, sea un papel o un sello. Un clic suelto en un sello saca un cordel que sigue al ratón; con un clic en otra cosa quedan atadas, y con un clic en la mesa vacía clavas algo nuevo ya atado (Esc lo suelta). El cordel tiene color, puede ir a trazos (una sospecha) y lleva una etiqueta atada.' },
    { tipo: 'nuevo', texto: 'Mientras llevas el cordel, lo que hay debajo se ilumina si se puede atar (en rojo si ya están atadas), y el cordel va por encima de todo hasta que lo atas. En la barra de la izquierda, «Cordel» elige el color y el trazo con que salen los cordeles nuevos.' },
    { tipo: 'nuevo', texto: 'Para cambiar de sitio un cordel, aprieta la rueda del ratón sobre él: coges el extremo más cercano y lo llevas a otra cosa.' },
    { tipo: 'nuevo', texto: 'Todo lo de la barra (imagen, nota, pista, sello o algo de la campaña) se coge con un clic, sigue al ratón y se clava con otro clic donde quieras; entonces se abre su editor (Esc para dejarlo). Con doble clic en un sello suelto le pones nombre, color y tamaño (pequeño, mediano o grande).' },
    { tipo: 'nuevo', texto: 'La etiqueta de cada cordel cuelga de él, con el agujero justo sobre el cordel. Sale en el medio, y arrastrándola la llevas a la altura del cordel que quieras.' },
    { tipo: 'nuevo', texto: 'Lo último que mueves queda encima de los demás papeles.' },
    { tipo: 'nuevo', texto: 'Pulsa dos veces seguidas la barra espaciadora para ver todo el tablero en la pantalla (lo mismo que «Centrar»).' },
    { tipo: 'nuevo', texto: 'Un clic marca un papel, un sello o un cordel (brilla en dorado); la tecla Supr lo borra, igual que clic derecho › Borrar. Si te equivocas, Ctrl+Z lo devuelve.' },
    { tipo: 'nuevo', texto: 'Clic derecho en cualquier cosa para sus opciones (editar, bloquear para que nadie la mueva, cortar el cordel, quitar). Doble clic en un pergamino para leerlo en grande. Cada cosa lleva el nombre de quien la puso: la cambia solo él (o el Máster); moverla, cualquiera.' },
  ],
} satisfies Novedad;
