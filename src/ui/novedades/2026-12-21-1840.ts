import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1840',
  titulo: 'Conjuros que dan los rasgos: los que faltaban',
  cambios: [
    { tipo: 'nuevo', texto: 'Mago, nivel 18 (Dominio de conjuros, 2014 y 2024): al subir de nivel eliges un conjuro de nivel 1 y otro de nivel 2, y quedan en la ficha para lanzarlos a voluntad a su nivel más bajo.' },
    { tipo: 'nuevo', texto: 'Clérigo del Dominio arcano (2024), nivel 17 (Maestría mágica): eliges un conjuro de mago de cada nivel del 6 al 9 y los tienes siempre preparados.' },
    { tipo: 'nuevo', texto: 'Brujo del Vestigio (2024): el creador te pide el dominio de tus Conjuros del vestigio (Vida, Luz, Engaño o Guerra), y sus conjuros llegan solos a la ficha, siempre preparados, al alcanzar cada nivel de brujo.' },
  ],
} satisfies Novedad;
