import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-2032',
  titulo: 'Pequeños arreglos de pantalla',
  cambios: [
    { tipo: 'arreglo', texto: 'Las teclas + y − ya no cambian la cantidad de un objeto que ya no tienes delante (tras cambiar de pantalla) ni con una ventana abierta encima.' },
    { tipo: 'arreglo', texto: 'El personaje a medio crear se guarda por campaña: ya no aparece el de otra campaña al crear uno nuevo.' },
    { tipo: 'arreglo', texto: 'Arrastrar la ventana de una bolsa ya no se queda pegada al ratón si sueltas fuera del navegador.' },
    { tipo: 'arreglo', texto: 'El menú de la izquierda solo enseña los atajos de teclado que existen (del 1 al 9).' },
    { tipo: 'arreglo', texto: 'Repartir botín: un personaje que llega con la pantalla abierta entra marcado en el reparto.' },
    { tipo: 'arreglo', texto: 'Estadísticas: cambiar el color de un personaje se guarda aunque pases enseguida a otro.' },
  ],
} satisfies Novedad;
