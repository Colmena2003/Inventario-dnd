import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-1900',
  titulo: 'Dispel Magic acaba con los conjuros',
  cambios: [
    { tipo: 'arreglo', texto: 'Dispel Magic acaba con los conjuros que lleva encima quien marques, y tira la prueba si alguno es de nivel mayor. Remove Curse hace lo mismo con las maldiciones.' },
    { tipo: 'nuevo', texto: 'Guerrero de 2024, nivel 9: tres interruptores en la barra cambian la maestría de tu arma por Push, Sap o Slow (Tactical Master).' },
    { tipo: 'arreglo', texto: "Hunter's Sense y Know Your Enemy (2024) te dicen las resistencias, inmunidades y vulnerabilidades de la criatura." },
    { tipo: 'arreglo', texto: 'Split Enchantment y Empowered Transmutation (2024) suben un nivel tu próximo conjuro, y Hidden Paths puede llevar a otro.' },
    { tipo: 'arreglo', texto: 'La prueba de Counterspell cuenta Jack of All Trades e Improved Abjuration, y Spell Breaker (2024) no gasta el espacio si falla.' },
  ],
} satisfies Novedad;
