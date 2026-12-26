import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1400',
  titulo: 'Cofres a gusto del Máster',
  cambios: [
    { tipo: 'nuevo', texto: 'Máster: en Cofres de botín hay una pestaña «Categorías». Crea las tuyas («Baúl del pirata»), con su imagen, sus porcentajes de rareza y lo que llevan siempre.' },
    { tipo: 'nuevo', texto: 'Lo que añades a una categoría, un objeto concreto o un tipo de objeto, llega a todos sus cofres sin abrir y a los que hagas después.' },
    { tipo: 'nuevo', texto: 'Cada cofre puede tener su propia imagen, cerrado y abierto. Se ve en el aviso, en el mapa y en la apertura.' },
    { tipo: 'nuevo', texto: 'Cada cosa de un cofre puede tener su probabilidad: «sale el 30 %».' },
    { tipo: 'cambio', texto: 'Los porcentajes de rareza se cumplen tengas los objetos que tengas. Antes, con muchos legendarios en la biblioteca salían legendarios de más.' },
    { tipo: 'nuevo', texto: 'Los cinco cofres de siempre siguen ahí. También se pueden retocar, y vuelven a ser los de serie con un clic.' },
  ],
} satisfies Novedad;
