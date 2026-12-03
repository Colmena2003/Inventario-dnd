import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-2130',
  titulo: 'Tiendas: regateo en directo',
  cambios: [
    { tipo: 'cambio', texto: 'Cada tienda la atiende un vendedor de «Personajes conocidos», y se ve su retrato al entrar.' },
    { tipo: 'nuevo', texto: 'Al vender puedes no poner precio: marca «Que el vendedor ponga el precio» y el Máster te dirá cuánto te da. Si te parece bien, pulsas «De acuerdo» y el oro y los objetos cambian de mano solos.' },
    { tipo: 'nuevo', texto: 'El trato se sigue en directo: abajo a la derecha se abre una ventanita con la oferta en cuanto el otro responde, estés en la pantalla que estés del cofre. «Luego» la esconde hasta la siguiente respuesta.' },
  ],
} satisfies Novedad;
