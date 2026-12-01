import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-0030',
  titulo: 'Mover y medir en la Mesa',
  cambios: [
    { tipo: 'nuevo', texto: 'Al arrastrar tu ficha ves la ruta casilla a casilla y lo que cuesta en pies. En combate, también lo que te queda («25 de 30 pies»), y en rojo lo que te pasas.' },
    { tipo: 'nuevo', texto: 'Mientras arrastras, clic derecho o P dejan un punto intermedio para rodear algo; Retroceso lo quita y Esc deja la ficha donde estaba.' },
    { tipo: 'nuevo', texto: 'Aviso de ataque de oportunidad: si tu ruta sale del alcance de un enemigo que aún tiene su reacción, lo ves en rojo y, al soltar, queda en el registro para que el Máster decida.' },
    { tipo: 'nuevo', texto: 'Regla para medir (tecla M o en las herramientas del mapa): todos ven la medida con tu color mientras la haces.' },
    { tipo: 'nuevo', texto: 'Terreno difícil: el Máster lo pinta por casillas, se ve rayado y moverse por él cuesta el doble.' },
    { tipo: 'nuevo', texto: 'En combate, la barra de mano enseña tu movimiento con una tira de latón, con qué velocidad te mueves (andar, volar…) y las acciones comunes: Correr, Retirarse, Esquivar, Esconderse, Ayudar, Empujar y Agarrar.' },
    { tipo: 'nuevo', texto: 'Los demás ven en directo el fantasma de la ficha que estás moviendo; la partida solo se guarda al soltarla.' },
  ],
} satisfies Novedad;
