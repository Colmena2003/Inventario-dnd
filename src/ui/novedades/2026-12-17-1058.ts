import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1058',
  titulo: 'Menos clics en la Mesa, y por fin cómoda en el móvil',
  cambios: [
    { tipo: 'nuevo', texto: 'Lo que toca después de una tirada sale encima de la barra de mano: tirar el daño, aplicarlo y, para el Máster, confirmar lo que proponen los jugadores. El botón está siempre en el mismo sitio, así que no hace falta abrir el Registro ni mover el ratón.' },
    { tipo: 'nuevo', texto: 'La barra de mano se usa con el teclado: del 1 al 0, las primeras casillas de la fila de arriba; con Mayús, las armas. Los objetos piden la tecla dos veces, para no gastarlos sin querer.' },
    { tipo: 'nuevo', texto: 'Máster: clic derecho en una ficha, escribe una cifra e Intro para quitarle vida (con + delante, curar). Vale para varias fichas a la vez y se deshace con Ctrl + Z. Las condiciones se ponen desde el mismo menú.' },
    { tipo: 'nuevo', texto: 'Máster: al pulsar una ficha, la barra de mano pasa a ser la suya, dentro y fuera de combate. Al cambiar el turno vuelve sola a quien actúa.' },
    { tipo: 'cambio', texto: 'Los ataques de las criaturas se apuntan en el mapa, como los de los personajes. Con clic derecho se tiran con ventaja o desventaja, o se elige el objetivo de la lista.' },
    { tipo: 'cambio', texto: 'Al entrar en una escena, cada jugador la ve centrada en su personaje y de cerca. La F acerca el mapa a tu ficha también fuera de combate.' },
    { tipo: 'arreglo', texto: 'En el móvil, la ficha de la campaña tapaba la lista y no se podía entrar. Ahora la lista, «¿Quién eres?» y la creación de campañas caben en la pantalla.' },
    { tipo: 'arreglo', texto: 'En el móvil, la barra de mano ya no se monta sobre sí misma, y al elegir a quién atacas hay una × para dejarlo.' },
    { tipo: 'arreglo', texto: 'Los avisos, el resultado de los dados y el botón de los dados ya no tapan las casillas de la barra de mano, y pulsar Intro después de atacar no repite el ataque.' },
    { tipo: 'quitado', texto: 'Los tres botones de herramientas del mapa que no hacían nada.' },
  ],
} satisfies Novedad;
