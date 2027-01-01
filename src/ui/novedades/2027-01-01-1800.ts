import type { Novedad } from '../novedades';

export default {
  id: '2027-01-01-1800',
  titulo: 'Tiendas en el móvil y fichas de los demás',
  cambios: [
    { tipo: 'arreglo', texto: 'La tienda abierta sobre el tablero cabe en la tableta y en el móvil: escaparate, cesta y trueque.' },
    { tipo: 'arreglo', texto: 'Crear un objeto desde el móvil: la rareza, el icono y el valor ya no se salen de la pantalla.' },
    { tipo: 'cambio', texto: 'En la ficha de otro jugador ya no salen los botones que no puedes usar. Sus conjuros se abren para leerlos.' },
  ],
} satisfies Novedad;
