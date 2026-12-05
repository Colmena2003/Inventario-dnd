import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-2308',
  titulo: 'Ataque extra, Empujar y Agarrar como en las reglas, y acciones de cada edición',
  cambios: [
    { tipo: 'nuevo', texto: 'La barra sabe cuántos ataques te da cada acción de Atacar (Ataque extra: 2; guerrero de nivel 11: 3; de nivel 20: 4). Las armas siguen encendidas hasta que los haces todos.' },
    { tipo: 'arreglo', texto: 'Empujar y Agarrar ya no gastan una acción entera: sustituyen a uno de los ataques de tu acción de Atacar. En 2024 no tiras tú: el registro dice la CD y quien la recibe salva con Fuerza o Destreza.' },
    { tipo: 'arreglo', texto: 'Correr, Retirarse y Esconderse con la acción adicional (clic derecho) solo salen si tienes un rasgo que lo permita, como la Acción astuta.' },
    { tipo: 'nuevo', texto: 'Acciones comunes nuevas: Buscar y Preparar; Usar un objeto en 2014; Utilizar, Estudiar e Influir en 2024. Cada personaje ve las de su edición.' },
    { tipo: 'arreglo', texto: 'La ficha de una poción de 2024 dice que cuesta la acción adicional.' },
  ],
} satisfies Novedad;
