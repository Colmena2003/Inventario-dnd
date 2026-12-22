import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-0420',
  titulo: 'Lanzar conjuros sin ventanas',
  cambios: [
    { tipo: 'nuevo', texto: 'En la Mesa, al elegir un conjuro sale una tira encima de la barra con el espacio que gasta y la metamagia. Haz clic en a quién va y se lanza.' },
    { tipo: 'nuevo', texto: 'Con varios objetivos (Bendecir), cada clic marca a uno y la tira lleva la cuenta: con el último se lanza solo, o antes con «Lanzar» o Intro.' },
    { tipo: 'nuevo', texto: 'Los conjuros de área se lanzan al colocar la plantilla en el mapa.' },
    { tipo: 'nuevo', texto: 'Al apuntar sale encima de cada ficha la probabilidad de acertar si conoces su CA. El Máster ve también la de que falle la salvación.' },
    { tipo: 'nuevo', texto: 'La tira avisa si vas a dejar de concentrarte en otro conjuro. «Más» abre la ventana de siempre, y sin mapa todo sigue igual.' },
  ],
} satisfies Novedad;
