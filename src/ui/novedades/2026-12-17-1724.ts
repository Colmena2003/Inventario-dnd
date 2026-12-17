import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1724',
  titulo: 'Crear espacios de más con puntos de hechicería',
  cambios: [
    { tipo: 'arreglo', texto: 'Con los puntos de hechicería ya se puede crear un espacio aunque no tengas ninguno gastado de ese nivel: sale un espacio de más, en violeta, que se gasta el primero y desaparece con el descanso largo. Si tienes uno gastado, lo recupera como antes.' },
    { tipo: 'arreglo', texto: 'Crear espacio sale solo para los niveles que permite tu nivel de hechicero (nivel 1 de espacio desde hechicero 2, nivel 2 desde 3, nivel 3 desde 5, nivel 4 desde 7 y nivel 5 desde 9), también si eres multiclase.' },
  ],
} satisfies Novedad;
