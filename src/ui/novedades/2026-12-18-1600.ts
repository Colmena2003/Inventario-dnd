import type { Novedad } from '../novedades';

export default {
  id: '2026-12-18-1600',
  titulo: 'Varitas y bastones que lanzan conjuros de verdad',
  cambios: [
    { tipo: 'nuevo', texto: 'Los conjuros de los objetos mágicos se lanzan como los tuyos: en el tablero pones la plantilla en el mapa, marca a quien pilla, pide las salvaciones y tira el daño. Gastan las cargas del objeto, no tus espacios. Salen en la barra y en la pestaña Conjuros de tu ficha.' },
    { tipo: 'nuevo', texto: 'Las varitas que suben de nivel con más cargas (Wand of Fireballs, Magic Missiles, Lightning Bolts…) te dejan elegir cuántas gastas al lanzar. El Staff of Healing, también.' },
    { tipo: 'nuevo', texto: 'Los Wraps of Unarmed Power y parecidos ya suman a tu golpe desarmado.' },
    { tipo: 'arreglo', texto: 'Unos 40 objetos (Staff of the Magi, Staff of Power, los instrumentos de bardo…) lanzaban sus conjuros con una CD que no era la suya. Y el Staff of Healing de 2024 curaba sin gastar cargas.' },
    { tipo: 'cambio', texto: 'Si ya habías añadido un objeto mágico que lanza conjuros, abre su «Ver ficha» y pulsa «Poner al día con el compendio» para que tenga todo esto.' },
  ],
} satisfies Novedad;
