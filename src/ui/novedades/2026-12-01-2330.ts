import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-2330',
  titulo: 'Estirar y girar fichas como en Roll20',
  cambios: [
    { tipo: 'cambio', texto: 'El Máster ya no cambia el tamaño de una ficha con un cuadro: al elegir una sola ficha salen sus asas, como en Roll20. Las esquinas y los lados la estiran por donde quieras (de media casilla en media casilla; la esquina contraria no se mueve), y se ve la medida en pies mientras arrastras.' },
    { tipo: 'nuevo', texto: 'El botón azul de arriba a la derecha de la ficha la gira (con Mayús, de 45 en 45; doble clic para ponerla derecha). Gira la imagen: la vida y la CA se quedan derechas.' },
    { tipo: 'nuevo', texto: 'En el clic derecho de una ficha estirada o girada: «Volver a su tamaño» y «Quitar el giro».' },
    { tipo: 'arreglo', texto: 'La barrita bajo la ficha elegida ya no tapa su nombre.' },
  ],
} satisfies Novedad;
