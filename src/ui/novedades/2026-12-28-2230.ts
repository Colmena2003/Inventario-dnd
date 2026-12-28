import type { Novedad } from '../novedades';

export default {
  id: '2026-12-28-2230',
  titulo: 'Tu hoja, encima del mapa',
  cambios: [
    { tipo: 'nuevo', texto: 'En el tablero, tu hoja se abre en una ventana sin salir del mapa: un clic en tu retrato (en Grupo o en la barra de mano) o doble clic en tu token.' },
    { tipo: 'nuevo', texto: 'Muévela, estírala por cualquier borde y, con doble clic en su barra, redúcela a un bloque pequeño con tu nombre. Recuerda su sitio y su tamaño.' },
    { tipo: 'nuevo', texto: 'Pestaña Tiradas: iniciativa, pruebas, salvaciones y las 18 habilidades a un clic, con ventaja (Mayús) o desventaja (Alt). Si el Máster te pide una tirada, la tienes arriba.' },
    { tipo: 'nuevo', texto: 'Pestaña Inventario: tu equipo, tu mochila con buscador, la sintonización y las monedas, arrastrando como en el Cofre.' },
    { tipo: 'nuevo', texto: 'Para el Máster: abre la de cualquiera, varias a la vez. Si tiras por un personaje, la tarjeta lo dice; en las reglas de la mesa eliges si esas tiradas se ven u ocultan.' },
    { tipo: 'cambio', texto: 'Pasa el ratón por cualquier número de la hoja para ver de dónde sale.' },
  ],
} satisfies Novedad;
