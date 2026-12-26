import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1030',
  titulo: 'Grupos grandes',
  cambios: [
    { tipo: 'arreglo', texto: 'Con siete u ocho personajes, las Estadísticas caben en la pantalla: antes las barras se pisaban y las tablas se cortaban.' },
    { tipo: 'arreglo', texto: 'En la Despensa se puede llegar a todos los personajes de un grupo grande, y al botón de pasar el tiempo.' },
    { tipo: 'cambio', texto: 'El aviso de cofres a la vista ya no tapa las ventanas abiertas: espera a que las cierres.' },
    { tipo: 'arreglo', texto: 'Los nombres largos no se salen de su carta en «¿Quién eres?», y los que salen cortados en las listas se leen enteros al pasar el ratón.' },
  ],
} satisfies Novedad;
