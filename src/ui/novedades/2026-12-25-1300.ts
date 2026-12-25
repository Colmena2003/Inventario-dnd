import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1300',
  titulo: 'Cada rayo, a quien tú digas',
  cambios: [
    { tipo: 'nuevo', texto: 'Con Scorching Ray, Eldritch Blast y Magic Missile, cada toque en el mapa manda un rayo o un dardo. Puedes repetir objetivo, y cada ficha enseña cuántos le tocan.' },
    { tipo: 'arreglo', texto: 'Eldritch Blast con varios haces ya se puede repartir entre varios enemigos. Antes iban todos al mismo.' },
    { tipo: 'arreglo', texto: 'Magic Missile contra varios hace a cada uno el daño de sus dardos. Antes cada uno recibía el de todos.' },
    { tipo: 'arreglo', texto: 'Si solo hay un enemigo y ya sale elegido, tocarlo ya no lo quita.' },
  ],
} satisfies Novedad;
