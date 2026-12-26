import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1500',
  titulo: 'Cofres: más pulidos',
  cambios: [
    { tipo: 'arreglo', texto: 'Un cofre que lleva siempre una poción ya la lleva aunque tu biblioteca no tuviera ninguna: al añadir un tipo de objeto que te falta, se trae solo del compendio y llega a los cofres que ya habías hecho.' },
    { tipo: 'nuevo', texto: 'Máster: en el mapa, «Botín y tiendas» saca un cofre nuevo de cualquier categoría sin salir del tablero.' },
    { tipo: 'cambio', texto: 'Preparar cofres va fluido con bibliotecas de miles de objetos, y las cantidades y porcentajes se guardan al terminar de escribirlos.' },
  ],
} satisfies Novedad;
