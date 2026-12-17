import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1619',
  titulo: 'Curar a un personaje muerto avisa',
  cambios: [
    { tipo: 'arreglo', texto: 'Si intentas curar a un personaje muerto (tres fallos de muerte) desde la barra de vida de su columna o desde la Mesa, ahora te avisa de que una curación normal no le hace efecto, como ya pasaba en su ficha. Si murió por error, quítale los fallos de muerte en su ficha y ya se puede curar.' },
  ],
} satisfies Novedad;
