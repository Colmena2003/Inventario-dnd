import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1609',
  titulo: 'Reglas de combate más fieles al manual',
  cambios: [
    { tipo: 'arreglo', texto: 'Un crítico a quien está a 0 PV suma dos fallos de salvación de muerte, no uno.' },
    { tipo: 'arreglo', texto: 'Quien cae inconsciente queda también derribado, y sigue en el suelo al despertar.' },
    { tipo: 'arreglo', texto: 'En 2014, un personaje sorprendido no puede reaccionar hasta que pase su primer turno.' },
    { tipo: 'arreglo', texto: 'Las criaturas envenenadas, asustadas o agotadas tiran peor la iniciativa.' },
    { tipo: 'arreglo', texto: 'El trol a 0 PV ya llega a su turno para regenerarse.' },
    { tipo: 'arreglo', texto: 'Los aliados del Máster ya no cuentan como enemigos (ni dan desventaja al disparar ni ataques de oportunidad).' },
    { tipo: 'arreglo', texto: 'Solo hay ataque de oportunidad si quien ataca te ve; y un enemigo pegado que no te ve no estorba tus disparos.' },
  ],
} satisfies Novedad;
