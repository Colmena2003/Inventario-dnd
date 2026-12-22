import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1730',
  titulo: 'La Mesa, en el móvil',
  cambios: [
    { tipo: 'arreglo', texto: 'En tableta y móvil, Ajustes y Diario del menú de la Mesa ya se abren: antes los pulsabas y no salía nada.' },
    { tipo: 'arreglo', texto: 'Al usar un rasgo que gasta un espacio de conjuro (Castigo divino, por ejemplo), los espacios se ven como los demás botones y se nota cuál has elegido.' },
    { tipo: 'cambio', texto: 'En el móvil, la ficha abierta desde el tablero se lee: los datos ocupan el ancho y el equipo y el inventario salen al arrastrar.' },
    { tipo: 'arreglo', texto: 'En el móvil caben enteras las ventanas de usar rasgos, la bandeja de dados con el registro abierto, la iniciativa y las herramientas del Máster.' },
    { tipo: 'arreglo', texto: 'En el Diario, el botón de los dados ya no tapa «Guardar».' },
  ],
} satisfies Novedad;
