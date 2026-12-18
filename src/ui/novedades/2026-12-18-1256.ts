import type { Novedad } from '../novedades';

export default {
  id: '2026-12-18-1256',
  titulo: 'Forma salvaje: el Círculo de la Luna al completo y las acciones de cada bestia',
  cambios: [
    { tipo: 'nuevo', texto: 'Las acciones de la bestia que no son un ataque también salen en la barra del druida transformado: el Rugido del león, la Constricción de la serpiente, el Pisotón del elefante, el Remolino del elemental de aire… con su salvación, su CD y su daño.' },
    { tipo: 'nuevo', texto: 'Círculo de la Luna (2014): transformado, puede curarse gastando un espacio de conjuro con su acción adicional (1d8 por nivel del espacio), desde la misma ventana de Forma salvaje. Desde el nivel 6, sus ataques de bestia cuentan como mágicos contra las resistencias.' },
    { tipo: 'nuevo', texto: 'Círculo de la Luna (2024): desde el nivel 6, cada ataque de la bestia puede hacer daño radiante (sale como otra casilla, «(radiante)») y suma su Sabiduría a las salvaciones de Constitución; desde el 14, una vez por turno, 2d10 radiante de más al impactar.' },
    { tipo: 'arreglo', texto: 'Desde el nivel 18 de druida (Beast Spells), transformado sí puede lanzar sus conjuros.' },
  ],
} satisfies Novedad;
