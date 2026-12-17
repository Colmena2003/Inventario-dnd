import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-2059',
  titulo: 'Compendio de criaturas para el Máster: 1.300 criaturas oficiales, listas para jugar',
  cambios: [
    { tipo: 'nuevo', texto: 'En la Mesa, el Máster tiene una herramienta nueva, «Compendio»: busca entre las criaturas oficiales de 2014 y de 2024 (cada edición con su ficha) por nombre, tipo, desafío y de dónde salen, con su imagen y su token.' },
    { tipo: 'nuevo', texto: 'Están todas las bestias (formas del druida, Polymorph, la bestia del Beast Master), los dos Monster Manual enteros, y las criaturas que traen Summon Lesser y Greater Demon, Infernal Calling y los Conjure de 2014.' },
    { tipo: 'nuevo', texto: 'Al añadir una al bestiario del Máster llega con todo: ataques, salvaciones, resistencias, inmunidades, pasivas y su magia. En el tablero se juega solo con su barra: el mordisco tira, aplica el daño y derriba o agarra cuando toca, y sus conjuros se lanzan como los de un personaje.' },
    { tipo: 'nuevo', texto: 'Invocaciones que cambian con el conjuro (Summon Beast, Summon Fey, Summon Dragon…) y compañeros de clase (la bestia del explorador, el defensor de acero, el espíritu de fuego salvaje…): al añadirlos se elige quién los trae y el nivel, y salen con sus números de ataque, CD, competencia y vida. Llegan como aliados.' },
    { tipo: 'nuevo', texto: 'Filtro «Formas del druida»: elige el nivel (y si es del Círculo de la Luna) y solo salen las bestias en las que puede transformarse con Forma salvaje, según la edición.' },
    { tipo: 'cambio', texto: 'Las criaturas con Ataque múltiple hacen todos sus ataques con una sola acción (el oso: mordisco y zarpazo), y un ataque puede dejar al objetivo agarrado o derribado al impactar, sin salvación, como dicen los libros de 2024.' },
    { tipo: 'cambio', texto: 'Los conjuros innatos de una criatura («3 al día») llevan la cuenta en cada criatura del tablero y se recuperan al reponerla.' },
  ],
} satisfies Novedad;
