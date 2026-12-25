import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0940',
  titulo: 'Las criaturas paran golpes',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando una criatura puede parar un golpe con su reacción (Parry), el Máster ve si con ella el ataque falla; al usarla sube su CA contra ese ataque y el resultado cambia solo.' },
    { tipo: 'arreglo', texto: 'Las reacciones de las criaturas de 2024 avisan cuando toca: antes su texto no se entendía y casi ninguna salía.' },
    { tipo: 'arreglo', texto: 'En la tableta, el primer toque a una poción u otro objeto de la barra dice que hay que tocar otra vez para usarlo. Antes no pasaba nada.' },
  ],
} satisfies Novedad;
