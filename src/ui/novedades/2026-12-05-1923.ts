import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1923',
  titulo: 'Arreglos del inventario y del combate',
  cambios: [
    { tipo: 'arreglo', texto: 'Una bolsa llena ya no admite un objeto de más al soltarlo encima de otro: si es igual a algo de dentro se junta con su pila, y si no, no cabe.' },
    { tipo: 'arreglo', texto: 'Separar una pila de objetos sintonizados ya no sintoniza también el trozo separado (no te pasas del máximo).' },
    { tipo: 'arreglo', texto: 'Dar una bolsa privada a otro desde el editor la deja abierta para su nuevo dueño, como al arrastrarla.' },
    { tipo: 'arreglo', texto: 'Abrir una copia .json dañada avisa de qué le pasa en vez de quedarse cargando para siempre.' },
    { tipo: 'arreglo', texto: 'Quien está Paralizado, Aturdido, Inconsciente o Petrificado falla solo las salvaciones de Fuerza y Destreza, también las criaturas.' },
    { tipo: 'arreglo', texto: 'En 2024, el agotamiento de las criaturas resta 2 por nivel a sus ataques y salvaciones.' },
    { tipo: 'arreglo', texto: 'Lo que se acaba en una criatura oculta (un efecto, una condición) ya no se anuncia a los jugadores con su nombre.' },
    { tipo: 'arreglo', texto: 'Deshacer una curación a alguien que estaba a 0 PV le devuelve también sus salvaciones de muerte.' },
  ],
} satisfies Novedad;
