import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0800',
  titulo: 'Conjuros con dos clases',
  cambios: [
    { tipo: 'arreglo', texto: 'Si tienes dos clases que lanzan con distinta característica (mago y clérigo, paladín y druida…), cada conjuro usa la de su clase: su CD, su ataque y su daño. Antes todos usaban la de la primera.' },
    { tipo: 'arreglo', texto: 'La ficha enseña los números de cada clase («INT/SAB», «15/13»), y cada una prepara sus conjuros con su característica. Si elegiste una característica a mano en el personaje, sigue valiendo para todos.' },
    { tipo: 'arreglo', texto: 'Los conjuros que da la raza o una dote ya cuentan lo que suma un objeto o un efecto a tu CD y tu ataque de conjuros, y las desventajas que lleves.' },
  ],
} satisfies Novedad;
