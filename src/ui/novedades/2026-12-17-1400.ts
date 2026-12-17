import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1400',
  titulo: 'Ve hasta dónde llegas, y tira cualquier cosa con Ctrl + K',
  cambios: [
    { tipo: 'nuevo', texto: 'En combate, al pasar el ratón por tu ficha en tu turno, o al arrastrarla, el mapa enseña hasta dónde llegas con el movimiento que te queda. Cuenta los muros y el terreno difícil.' },
    { tipo: 'nuevo', texto: 'Buscador rápido con Ctrl + K, en el cofre y en la Mesa (en el móvil, la lupa del menú de la Mesa). Escribe «sigilo», «salvación de destreza» o «2d6+3» y se tira; o el nombre de una ficha, un objeto, un personaje, una sección o un conjuro y se abre. Con Mayús + Intro tiras con ventaja y con Alt + Intro, con desventaja.' },
    { tipo: 'nuevo', texto: 'Pasa el ratón por cualquier ficha y verás a cuántos pies está de la tuya, sin sacar la regla.' },
    { tipo: 'nuevo', texto: 'Al pasar el ratón por un retrato de la iniciativa o del grupo se ilumina su ficha en el mapa, y al revés.' },
    { tipo: 'nuevo', texto: 'La tecla D hace lo que sale encima de la barra de mano: tirar el daño, aplicarlo, la salvación… Un ataque entero son tres teclas: Mayús + 1, D y D.' },
    { tipo: 'nuevo', texto: 'La tecla E te deja escribiendo en el registro; con la flecha ↑ recuperas lo último que escribiste, para repetir una tirada.' },
    { tipo: 'nuevo', texto: 'En la bandeja de dados eliges cómo caen: normal, rápido o al momento. Cada jugador, lo suyo.' },
    { tipo: 'nuevo', texto: 'Cuando ya has gastado la acción y el movimiento, el reloj de la barra late para que termines tu turno.' },
    { tipo: 'nuevo', texto: 'Máster: si algún jugador no contesta, un botón tira la iniciativa de todos los que faltan.' },
    { tipo: 'cambio', texto: 'Si solo hay un enemigo a tu alcance, el arma cuerpo a cuerpo va a él sin preguntar. También los ataques de las criaturas. Y una criatura derrotada deja de ser tu objetivo.' },
    { tipo: 'cambio', texto: 'Cuando hay varias tiradas seguidas, los dados ruedan más deprisa. Un clic acelera los que están rodando y quita el resultado cuando ya lo has visto.' },
  ],
} satisfies Novedad;
