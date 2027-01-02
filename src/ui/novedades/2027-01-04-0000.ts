import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-0000',
  titulo: 'El Máster no pierde las reacciones de sus criaturas',
  cambios: [
    { tipo: 'arreglo', texto: 'Si quien ataca pulsaba «Impacta» enseguida, o el golpe era crítico, el Máster perdía el botón de Parry, Uncanny Dodge y parecidas. Ahora lo tiene hasta que entra el daño.' },
    { tipo: 'nuevo', texto: 'Al Máster le sale esa reacción encima de la barra, sin abrir el registro.' },
    { tipo: 'cambio', texto: 'El daño que propone un jugador dice si la criatura ha reaccionado y le entra la mitad o menos.' },
  ],
} satisfies Novedad;
