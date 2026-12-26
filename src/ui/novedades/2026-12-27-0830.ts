import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0830',
  titulo: 'Elegir al crear y al subir de nivel',
  cambios: [
    { tipo: 'arreglo', texto: 'Los menús de habilidades de clase y subclase ya no dejan perder una elección: ni la misma habilidad dos veces (dominio del Conocimiento), ni un Experto en algo en lo que no eres competente (Erudito del mago, Explorador hábil), ni el mismo terreno o enemigo predilecto otra vez. La carta dice por qué no se puede.' },
    { tipo: 'arreglo', texto: 'El truco que eligen el arquero arcano (2014 y 2024) y la Senda del gigante llega a la ficha listo para lanzarlo. Antes había que añadirlo desde el compendio.' },
    { tipo: 'arreglo', texto: 'En el asistente, si cambias de subclase y uno de los conjuros elegidos ya te lo da ella, avisa para que elijas otro en vez de perder el hueco.' },
  ],
} satisfies Novedad;
