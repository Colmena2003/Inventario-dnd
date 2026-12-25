import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1900',
  titulo: 'Healer\'s Kit, abrojos y trampas',
  cambios: [
    { tipo: 'nuevo', texto: 'El Healer\'s Kit se usa desde la barra: estabiliza a quien esté a 0 puntos de golpe y lleva la cuenta de sus diez usos.' },
    { tipo: 'nuevo', texto: 'Los abrojos, las bolas de metal y la trampa de caza se colocan en el mapa y se quedan ahí. Cuando alguien entre, pulsa su icono y «Tirar para los de dentro»: salva, y si falla le hacen lo suyo.' },
  ],
} satisfies Novedad;
