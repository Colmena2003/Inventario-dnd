import type { Novedad } from '../novedades';

export default {
  id: '2027-01-01-1000',
  titulo: 'Tiendas: detalles que faltaban',
  cambios: [
    { tipo: 'arreglo', texto: 'La cesta de la tienda ya no se vacía si recargas la página.' },
    { tipo: 'arreglo', texto: 'Si el Máster cierra la tienda mientras la miras, ahora se te dice.' },
    { tipo: 'arreglo', texto: 'Si entras en el trueque y sales sin poner nada, ya no se queda «en marcha» para el Máster.' },
    { tipo: 'arreglo', texto: '«Tirar Persuasión» del trueque cuenta la ventaja, la desventaja y los dados extra de tu ficha.' },
  ],
} satisfies Novedad;
