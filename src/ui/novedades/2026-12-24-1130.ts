import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-1130',
  titulo: 'Encuentros preparados para el Máster',
  cambios: [
    { tipo: 'nuevo', texto: 'Para el Máster: en la Mesa, «Criaturas» › «Encuentros» guarda los combates antes de la sesión. Monta las criaturas en el mapa y pulsa «Copiar del mapa», o haz uno nuevo eligiéndolas del bestiario y del compendio.' },
    { tipo: 'nuevo', texto: '«Al mapa» las saca todas de una vez: cada una en su sitio, a la vista o escondida. En otra escena salen con la misma formación, en el centro de lo que estás viendo.' },
    { tipo: 'nuevo', texto: 'Cada encuentro dice lo difícil que es para la party, con las reglas de 2014 o de 2024. Si alguien falta ese día, pulsa en su retrato y no cuenta.' },
    { tipo: 'nuevo', texto: 'También desde el mapa: elige varias criaturas, clic derecho y «Guardar como encuentro».' },
  ],
} satisfies Novedad;
