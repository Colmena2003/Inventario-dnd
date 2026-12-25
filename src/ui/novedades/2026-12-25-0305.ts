import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0305',
  titulo: 'Tu clase homebrew, de principio a fin',
  cambios: [
    { tipo: 'nuevo', texto: 'En «Quién es» eliges el equipo inicial de tu clase homebrew: el de cualquier clase del manual, con sus opciones y su oro.' },
    { tipo: 'nuevo', texto: 'Al dar un golpe, lo que solo suma a veces (una vez por turno, contra no muertos, Ataque furtivo…) sale junto al botón del daño: lo marcas y entra en la tirada. Vale para todas las clases.' },
    { tipo: 'cambio', texto: 'Si cambias el dado de golpe de tu clase homebrew, tus PV se rehacen solos. Lo que tiraste al subir se respeta.' },
    { tipo: 'arreglo', texto: 'Lo que tu rasgo homebrew hace al impactar funciona también con sus garras y demás ataques propios, pide la salvación solo y deja puesta la condición.' },
    { tipo: 'arreglo', texto: '«Gastar los puntos que quieras» ya se lanza contra una criatura y le hace el daño.' },
    { tipo: 'arreglo', texto: 'El resumen del creador enseña el equipo y el oro elegidos aunque falte algo por decidir.' },
  ],
} satisfies Novedad;
