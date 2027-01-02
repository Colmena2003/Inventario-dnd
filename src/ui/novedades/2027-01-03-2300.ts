import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-2300',
  titulo: 'Las reacciones de las criaturas cambian el golpe',
  cambios: [
    { tipo: 'nuevo', texto: 'Uncanny Dodge y Toxic Escape de una criatura dejan en la mitad el daño de ese ataque, Deflect Missile le resta su dado y Limited Foresight le da desventaja. Antes solo salía su texto.' },
    { tipo: 'nuevo', texto: 'El Steel Defender del Herrero de batalla usa Deflect Attack: si está a 5 pies de quien ataca, a su dueño le sale el botón para darle desventaja, sin gastar su propia reacción.' },
    { tipo: 'arreglo', texto: 'Riposte, Counterattack y Whirlwind of Sand dicen también lo que viene después de subir la CA.' },
  ],
} satisfies Novedad;
