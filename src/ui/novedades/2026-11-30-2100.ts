import type { Novedad } from '../novedades';

export default {
  id: '2026-11-30-2100',
  titulo: 'Escenas, cuadrícula y reglas de la mesa',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster tiene una pestaña de escenas en el borde izquierdo del tablero: escenas con su mapa de Recursos, en carpetas, preparadas (solo las ve él) o a la vista. Desde el menú de cada una lleva al grupo entero, o solo a algunos, a otra escena.' },
    { tipo: 'nuevo', texto: 'Cuando el Máster os lleva a otra escena, el mapa cambia solo y sale un letrero con su nombre.' },
    { tipo: 'nuevo', texto: 'En el engranaje del mapa, el Máster ajusta la cuadrícula de cada escena (tamaño, posición, grosor, opacidad y color) o la alinea marcando una casilla del dibujo. Soltar una imagen sobre el tablero la guarda como mapa y crea una escena con ella.' },
    { tipo: 'nuevo', texto: 'Reglas de la mesa: al crear la campaña (un paso más) y en Ajustes › Reglas de la partida, cada una con un ejemplo animado: diagonales, plantillas de área, golpes críticos y descansos.' },
  ],
} satisfies Novedad;
