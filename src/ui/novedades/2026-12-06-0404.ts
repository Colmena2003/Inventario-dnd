import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0404',
  titulo: 'Los conjuros de control ponen su condición de verdad',
  cambios: [
    { tipo: 'nuevo', texto: 'Quien falla la salvación de Inmovilizar persona o monstruo queda Paralizado, de verdad, con su insignia y sus reglas. Igual con Causar miedo y Miedo (Asustado), Corona de la locura y las Dominar (Hechizado), Risa horrible de Tasha (Derribado e Incapacitado), Patrón hipnótico (Hechizado e Incapacitado) y Enmarañar (Apresado).' },
    { tipo: 'nuevo', texto: 'Las que repiten la salvación al final de cada turno (Inmovilizar, Causar miedo, Corona de la locura, Risa horrible) la piden solas en su turno. Al superarla se va todo lo del conjuro en esa criatura.' },
    { tipo: 'nuevo', texto: 'Al acabar la concentración o la duración del conjuro, sus condiciones se quitan solas en todos los objetivos.' },
  ],
} satisfies Novedad;
