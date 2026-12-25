import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0830',
  titulo: 'Alientos, conjuros de criaturas y espectadores',
  cambios: [
    { tipo: 'nuevo', texto: 'Los alientos y las explosiones de las criaturas se apuntan en el mapa con su forma, como los conjuros. Con el clic derecho se puede elegir a quién alcanzan de una lista.' },
    { tipo: 'arreglo', texto: 'El daño de un aliento o una explosión se tira una sola vez para todos los que alcanza, como dicen las reglas. Antes se tiraba uno por cada objetivo.' },
    { tipo: 'arreglo', texto: 'Lo que se recarga con un d6 (el aliento de un dragón) ya no puede volver en el mismo turno en que se usa: se tira al empezar el siguiente.' },
    { tipo: 'arreglo', texto: 'Los conjuros que una criatura lanza a más nivel tiran sus dados de verdad: el Cone of Cold del archimago de 2024 hace 12d8, no 8d8. Los que tienen usos propios ya no salen apagados.' },
    { tipo: 'cambio', texto: 'Si lanzas un conjuro sin haber elegido a nadie, te avisa antes de gastar el espacio. Si vuelves a pulsar, lo lanza así.' },
    { tipo: 'cambio', texto: 'Quien entra como espectador ya no ve una barra vacía ni botones de añadir y descansar que no puede usar.' },
  ],
} satisfies Novedad;
