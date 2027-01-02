import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-0200',
  titulo: 'El artífice crea los objetos de sus planos',
  cambios: [
    { tipo: 'nuevo', texto: 'Artífice, 2014 y 2024: cada plano de Replicate Magic Item crea su objeto y lo deja en tu inventario. Si va sobre un arma o una armadura, eliges cuál.' },
    { tipo: 'nuevo', texto: 'Al pasar del máximo de tu nivel desaparece el objeto más antiguo. Lo que guardaba una bolsa se queda contigo.' },
  ],
} satisfies Novedad;
