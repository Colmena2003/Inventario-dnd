import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1015',
  titulo: 'Razas, dotes y maniobras que hacen lo suyo',
  cambios: [
    { tipo: 'nuevo', texto: 'Unos 70 rasgos de raza, dotes, maniobras, runas e invocaciones aplican su efecto al usarlos: Adrenaline Rush, Durable, Healer, Menacing Attack, Fey Step… En 2014 y en 2024.' },
    { tipo: 'nuevo', texto: 'Si un rasgo va a una sola criatura (una maniobra, Inspiración bárdica), pulsas en el mapa a quién, sin ventana.' },
    { tipo: 'nuevo', texto: 'Polearm Master, Great Weapon Master, Ráfaga de golpes y los demás que dan un ataque: usas el rasgo y tu siguiente ataque no gasta la acción.' },
    { tipo: 'nuevo', texto: 'Los rasgos que cambian una tirada (las marcas del dragón, Boon of Fate, los talismanes…) salen como botón en su tarjeta.' },
    { tipo: 'nuevo', texto: 'Los rasgos de raza que se usan sin límite, como Nimble Escape, tienen su propio botón. En un personaje ya hecho aparecen tras su próximo descanso o al subir de nivel.' },
    { tipo: 'arreglo', texto: 'Las maniobras, las runas y varias dotes no sabían su CD y dejaban la salvación a mano. Golpe aturdidor ya deja aturdido, y las disciplinas elementales gastan ki.' },
  ],
} satisfies Novedad;
