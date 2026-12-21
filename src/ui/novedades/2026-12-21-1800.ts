import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1800',
  titulo: 'Elegir al lanzar: formas, tipos de daño y características',
  cambios: [
    { tipo: 'nuevo', texto: 'Los conjuros que se lanzan de una forma u otra lo preguntan con una carta por forma, y cada una hace lo suyo: Agrandar/Reducir (Agrandar va a un aliado; Reducir, a un enemigo con su salvación), Ceguera/Sordera, Imponer maldición (con la característica si eliges esa maldición), Mirada siniestra (dormido, aterrado o enfermo, con su condición), Alterar el propio aspecto y Guardián de la naturaleza.' },
    { tipo: 'nuevo', texto: 'Piden el tipo de daño al lanzarlos y lo ponen en sus dados y en su efecto: Aliento de dragón, Absorber elementos, Mortaja espiritual, Perdición elemental, Prohibición, Dragón ilusorio, Estrella sagrada de Mystra y Saturación elemental de Songal. Maleficio y Contagio (2024) piden la característica. Los conjuros de invocar piden qué criatura aparece.' },
    { tipo: 'cambio', texto: 'Las elecciones del diálogo de lanzar son cartas con el icono y el color de cada tipo de daño (o la abreviatura de la característica), y lo que elegiste la última vez sale ya marcado: basta con pulsar Lanzar. En la tarjeta del registro se ve lo elegido.' },
  ],
} satisfies Novedad;
