import type { Novedad } from '../novedades';

export default {
  id: '2026-12-18-0100',
  titulo: 'Más cosas que la app hace sola, como en Baldur\'s Gate 3',
  cambios: [
    { tipo: 'nuevo', texto: 'Explosión repulsiva, la maestría Empujar y Garra de Hadar: al impactar, pasa el ratón por «Empujar 10 pies» en la tarjeta del ataque y el mapa enseña por qué casillas iría y dónde acabaría (se para en paredes y en otras criaturas). El Máster lo aplica con un clic.' },
    { tipo: 'nuevo', texto: 'Explosión agonizante suma tu Carisma a cada rayo de Eldritch Blast sin que tengas que acordarte.' },
    { tipo: 'nuevo', texto: 'Los estilos de combate se aplican solos: Defensa (+1 a la CA con armadura), Duelo (+2 al daño con un arma en una mano), Dos armas y Armas arrojadizas. Si habías sumado a mano el +1 de Defensa en «CA extra», quítalo.' },
    { tipo: 'arreglo', texto: 'El aliento del dracónido sube con el nivel (de 2d6 a 5d6, o de 1d10 a 4d10) y las Manos sanadoras del aasimar tiran tantos d4 como tu competencia. Se pone al día al subir de nivel o al descansar.' },
  ],
} satisfies Novedad;
