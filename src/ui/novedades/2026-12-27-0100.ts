import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0100',
  titulo: 'Criaturas que estallan y auras',
  cambios: [
    { tipo: 'arreglo', texto: 'Los mephits, los magmin, el balor y otras criaturas que estallan al morir lo hacen solas: a quien esté cerca le sale su salvación, y la explosión se ve en el mapa.' },
    { tipo: 'arreglo', texto: 'En combate, las auras tocan solas al cambiar el turno: el hedor del troglodita, el ghast y el hezrou, el fuego de las salamandras y los remorhaz, el miedo del pit fiend… Quien supera la salvación queda inmune si lo dice el rasgo.' },
    { tipo: 'nuevo', texto: 'Las auras se apagan en Ajustes, con «Daño continuo, regeneración y recarga».' },
  ],
} satisfies Novedad;
