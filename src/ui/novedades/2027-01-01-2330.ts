import type { Novedad } from '../novedades';

export default {
  id: '2027-01-01-2330',
  titulo: 'Experto con pocas habilidades',
  cambios: [
    { tipo: 'arreglo', texto: 'Si al subir de nivel te quedan menos habilidades sin pericia de las que da Experto, eliges las que haya y sigues. Antes no dejaba subir.' },
    { tipo: 'arreglo', texto: 'Con el teclado, al cerrar con Escape los PV o el reloj del turno vuelves al botón en el que estabas.' },
  ],
} satisfies Novedad;
