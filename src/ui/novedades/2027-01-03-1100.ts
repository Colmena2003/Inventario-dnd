import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1100',
  titulo: 'Combatir desde la tableta y el móvil',
  cambios: [
    { tipo: 'arreglo', texto: 'Con la tableta en vertical, el Registro ya no se abre solo al lanzar o atacar: tapaba el mapa, tu salvación y los niveles del conjuro. Tumbada, todo se aparta a un lado cuando está abierto.' },
    { tipo: 'cambio', texto: 'El Máster ve el orden de turnos entero en una tableta en vertical: sus mandos van debajo de los retratos.' },
    { tipo: 'arreglo', texto: 'En el móvil, el letrero de a quién atacas ya no tapa los mandos del turno.' },
  ],
} satisfies Novedad;
