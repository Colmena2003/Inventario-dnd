import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-1606',
  titulo: 'Fichas de monstruos nuevas',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster crea y edita sus criaturas en un taller nuevo: a la izquierda, el editor por partes (características, defensas, ataques, acciones, pasivas, recursos, conjuros y botín); a la derecha, su ficha tal como se verá en la mesa. Todo se guarda solo.' },
    { tipo: 'nuevo', texto: 'En combate, la barra de una criatura enseña sus ataques, acciones, reacciones, legendarias, pasivas y conjuros como iconos. Al pulsar uno se resuelve entero: tirada de ataque, daño con sus resistencias, salvaciones, estados y vida.' },
    { tipo: 'nuevo', texto: 'Las criaturas lanzan conjuros con el mismo diálogo que los personajes, gastando sus propios espacios.' },
    { tipo: 'nuevo', texto: 'Las resistencias e inmunidades de una criatura salen con sus iconos bajo su ficha del tablero al pasar el ratón (los jugadores ven solo las que ya conocen).' },
  ],
} satisfies Novedad;
