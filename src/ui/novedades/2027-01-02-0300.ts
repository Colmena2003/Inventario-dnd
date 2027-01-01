import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0300',
  titulo: 'Nombres largos y espectadores',
  cambios: [
    { tipo: 'arreglo', texto: 'Un enlace largo en el diario, en una criatura o en una tienda pasa a la línea de abajo. Antes se salía del panel y no se leía entero.' },
    { tipo: 'arreglo', texto: 'El nombre de la campaña, si es largo, ya no se monta sobre el título de la pantalla.' },
    { tipo: 'cambio', texto: 'Quien entra como espectador en mitad de un combate ve de cerca a quien actúa, no el mapa entero, y ya no tiene un reloj de turno que no podía usar.' },
  ],
} satisfies Novedad;
