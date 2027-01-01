import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-1900',
  titulo: 'Más conjuros con sus botones',
  cambios: [
    { tipo: 'nuevo', texto: 'Mientras duran, salen en la barra: el mordisco de Mordenkainen’s Faithful Hound, Desterrar y Romper hechizo de Dispel Evil and Good, los dos disparos de Swift Quiver, el remolino de Control Water y la ceguera de Fount of Moonlight y Holy Aura.' },
    { tipo: 'nuevo', texto: 'Plane Shift de 2014 pregunta si viajas o destierras. Si destierras y falla la salvación, la ficha deja el mapa y no vuelve al acabar.' },
    { tipo: 'arreglo', texto: 'Plane Shift de 2024 ya no apunta a un enemigo: en esa edición solo sirve para viajar. El perro de 2024 hace daño de fuerza, no perforante.' },
  ],
} satisfies Novedad;
