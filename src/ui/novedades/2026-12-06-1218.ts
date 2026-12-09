import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-1218',
  titulo: 'Arreglos de cómo se ve el tablero',
  cambios: [
    { tipo: 'arreglo', texto: 'Guardianes espirituales (y los conjuros que dejan elegir a quién no afectan): al ponerlos en el mapa ya no se iluminan ni cuentan los compañeros, y al lanzarlos no les toca tirar ni recibir daño.' },
    { tipo: 'arreglo', texto: 'La salvación de una criatura ya no repite su nombre al final («Ogro · Salvación de DES · Telaraña (CD 16)»).' },
    { tipo: 'arreglo', texto: 'En el turno de una criatura, la tira de Movimiento ya no tapa la primera fila de iconos de la barra del Máster.' },
    { tipo: 'arreglo', texto: 'Una criatura que entra escondida en el mapa: su menú dice «Enseñar a los jugadores» y al pulsarlo se enseña de verdad.' },
    { tipo: 'arreglo', texto: 'Con el menú de un área abierto (mover, tirar para los de dentro, acabar), la ayuda y el nombre del área ya no lo tapan.' },
    { tipo: 'arreglo', texto: 'Al lanzar un conjuro, la línea de debajo del nombre sale bien alineada y el botón «Colocar el área en el mapa» cabe en una línea.' },
  ],
} satisfies Novedad;
