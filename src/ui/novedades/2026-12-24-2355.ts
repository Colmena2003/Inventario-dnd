import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2355',
  titulo: 'Preguntas con el aspecto del juego',
  cambios: [
    { tipo: 'cambio', texto: 'Antes de borrar algo, la web pregunta con su propia ventana y dice qué se pierde, en vez de sacar el aviso del navegador. Las carpetas de escenas se crean escribiendo el nombre ahí mismo.' },
    { tipo: 'arreglo', texto: 'Atlas: al pulsar una marca, su resumen sale en el menú en vez de quedar tapado, y el zoom marca el valor de verdad desde el principio.' },
    { tipo: 'arreglo', texto: 'Tiendas: la ficha de un objeto a la venta ya no dice que está en el alijo de la party ni que está sin equipar.' },
    { tipo: 'arreglo', texto: 'En la tienda del creador, Escape cierra la tienda y no el creador entero.' },
    { tipo: 'cambio', texto: 'Las casillas sin marcar dejan de salir en blanco, y los candados del creador y de la trastienda usan el icono de la web. En el creador, el número de decisiones que faltan ya no se pega a la etapa siguiente.' },
  ],
} satisfies Novedad;
