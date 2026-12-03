import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-1142',
  titulo: 'Tablero de investigación: pergaminos, sellos de lacre y cordel',
  cambios: [
    { tipo: 'nuevo', texto: 'En el cofre, «Investigación»: una mesa de madera donde la party y el Máster clavan pistas. Varios tableros (la trama principal, las facciones, un misterio…), cada uno con su cinta de color arriba.' },
    { tipo: 'nuevo', texto: 'Se clavan imágenes con marco, notas cortas, pistas largas, sellos sueltos y cosas de la campaña (un personaje, un PNJ conocido, una criatura del bestiario de la party o un objeto de la biblioteca) que abren su ficha. Una imagen también se puede pegar con Ctrl+V.' },
    { tipo: 'nuevo', texto: 'Cada cosa va sujeta con un sello de lacre: eliges su color y el dibujo grabado (calavera, ojo, corona, interrogación…).' },
    { tipo: 'nuevo', texto: 'Tira del sello hasta otro sello para atarlos con cordel; si lo sueltas en la mesa vacía, clavas algo nuevo ya atado. El cordel tiene color, puede ir a trazos (una sospecha) y lleva una etiqueta atada.' },
    { tipo: 'nuevo', texto: 'Clic derecho en cualquier cosa para sus opciones (editar, bloquear para que nadie la mueva, cortar el cordel, quitar). Doble clic en un pergamino para leerlo en grande. Cada cosa lleva el nombre de quien la puso: la cambia solo él (o el Máster); moverla, cualquiera.' },
  ],
} satisfies Novedad;
