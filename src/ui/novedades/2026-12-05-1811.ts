import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1811',
  titulo: 'Arreglos varios',
  cambios: [
    { tipo: 'arreglo', texto: 'Mover un objeto ya no dice a veces «Otro jugador lo ha movido antes» sin que nadie lo haya tocado, y «Deshacer» ya no se queja de cambios que no han pasado.' },
    { tipo: 'arreglo', texto: 'Repartir el botín convirtiendo a la moneda más alta ya no pierde monedas: lo que no llega para todos va al tesoro común.' },
    { tipo: 'arreglo', texto: 'Un objeto maldito que llevas puesto ya no se puede vender en una tienda para librarte de él.' },
    { tipo: 'arreglo', texto: 'La lista de quién está conectado y los avisos del tablero ya no se quedan parados al entrar en una campaña.' },
    { tipo: 'arreglo', texto: 'Al elegir otro personaje, la web ya no te devuelve por un momento al que tenías antes.' },
    { tipo: 'arreglo', texto: 'La carga de monedas de una campaña sin personajes pone 0 % en vez de «NaN %».' },
  ],
} satisfies Novedad;
