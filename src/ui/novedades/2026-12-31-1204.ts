import type { Novedad } from '../novedades';

export default {
  id: '2026-12-31-1204',
  titulo: 'Segundo repaso jugando: combate, fichas, creador y tiendas',
  cambios: [
    { tipo: 'arreglo', texto: 'Las clérigas y paladines de 2024 que se crean con el equipo del escudo ya salen con el arma en la mano: antes se quedaban sin ataque cuerpo a cuerpo.' },
    { tipo: 'arreglo', texto: 'Las criaturas que aún no conocéis ocupan en vuestro mapa lo que de verdad miden: un ogro ya no parece mediano y se le puede atacar pegada a él.' },
    { tipo: 'arreglo', texto: 'Escudo (Shield) ya para del todo los Proyectiles mágicos (Magic Missile), como dice el conjuro, y el Broche de escudo da resistencia al daño de fuerza.' },
    { tipo: 'arreglo', texto: 'El registro ya no deja ver el nombre de una criatura desconocida al tirar su iniciativa.' },
    { tipo: 'arreglo', texto: 'Las salvaciones que se repiten al acabar el turno (Hold Person…) lo dicen en su tarjeta.' },
    { tipo: 'arreglo', texto: 'Al pasar a pícaro en multiclase, la pericia ya puede ir a la habilidad que eliges en ese nivel, y no se ofrecen habilidades que ya tenías.' },
    { tipo: 'arreglo', texto: 'El creador ya no deja coger como conjuro de clase uno que te da tu especie o una dote, y las cartas de conjuros de ataque enseñan su daño, no «1d20».' },
    { tipo: 'arreglo', texto: 'Tiendas: si llegas tarde a lo último, ya no sale «Compra hecha» sin haber comprado; la cesta sigue llena al recargar; si el Máster cierra la tienda contigo dentro, te avisa; y un trueque vacío se cierra solo.' },
    { tipo: 'arreglo', texto: 'Diario: lo que estabas escribiendo ya no se pierde si recargas o cierras la pestaña.' },
    { tipo: 'arreglo', texto: 'Mesa: «Al mapa» deja el cofre o el montón en una casilla libre en vez de encima de una ficha.' },
    { tipo: 'arreglo', texto: 'Las clérigas y paladines ya creados con el escudo en la mano del arma se corrigen solos al abrir la campaña.' },
    { tipo: 'cambio', texto: 'Registro: con «Para: Solo el DM» (o solo otra jugadora), tus tiradas también son privadas: solo las ves tú y a quien van.' },
    { tipo: 'cambio', texto: 'Tiendas: el aviso de la trastienda dice que se abre para toda la party, y al regatear solo ves si lo consigues, no la dificultad.' },
    { tipo: 'arreglo', texto: 'Textos: el registro de los cofres dice que las monedas van a la bolsa común, los avisos de la tienda usan el nombre entero del vendedor y quien solo mira ve «Modo espectador».' },
  ],
} satisfies Novedad;
