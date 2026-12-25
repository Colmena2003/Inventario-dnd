import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0410',
  titulo: 'Cuando algo no carga, se dice y se puede reintentar',
  cambios: [
    { tipo: 'arreglo', texto: 'Un retrato, un token o un icono que no se puede bajar ya no deja el dibujo de imagen rota: sale la inicial o el icono de siempre, en el inventario, en la barra y en el mapa.' },
    { tipo: 'arreglo', texto: 'Si el compendio no llega al crear un personaje o subir de nivel, ya no se queda «Abriendo el compendio…» para siempre: lo dice y hay un botón para reintentar.' },
    { tipo: 'arreglo', texto: 'Sin internet, la página ya no se recarga sola al abrir una ventana nueva.' },
  ],
} satisfies Novedad;
