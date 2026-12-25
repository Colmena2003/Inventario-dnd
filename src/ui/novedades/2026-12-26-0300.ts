import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-0300',
  titulo: 'Botones que ya no se escapan',
  cambios: [
    { tipo: 'arreglo', texto: 'Dados: pulsar dos veces seguidas el mismo dado suma dos. Antes la ventana se movía y el segundo clic caía en otro.' },
    { tipo: 'arreglo', texto: 'Dados en el móvil tumbado: la bandeja vuelve a verse entera, con «Tirar» siempre a la vista.' },
    { tipo: 'arreglo', texto: 'Despensa: subir la saciedad varias veces seguidas ya no acaba bajándola.' },
    { tipo: 'arreglo', texto: 'Máster: al preparar un encuentro, la lista de criaturas no se mueve al añadirlas y cada una dice cuántas llevas.' },
  ],
} satisfies Novedad;
