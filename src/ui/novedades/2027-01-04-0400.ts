import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-0400',
  titulo: 'Moverte y caer a 0 ya no se deshace',
  cambios: [
    { tipo: 'arreglo', texto: 'Si caes a 0 PV al caerte o al pisar un área mientras mantienes un conjuro en una criatura, tu movimiento y el daño ya se guardan, y el conjuro se acaba.' },
  ],
} satisfies Novedad;
