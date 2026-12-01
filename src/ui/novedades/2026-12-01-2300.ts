import type { Novedad } from '../novedades';

export default {
  id: '2026-12-01-2300',
  titulo: 'Fichas de cualquier tamaño, pociones para los caídos y un tablero más cómodo',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster puede cambiar el tamaño de cualquier ficha del mapa (barrita, clic derecho → Tamaño…): de 2,5 a 100 pies por lado, cuadrada o no (por ejemplo 5 × 10). Si no es cuadrada, la imagen se estira; la CA y la vida no se deforman. «Su tamaño» la devuelve al de su criatura.' },
    { tipo: 'nuevo', texto: 'Una poción de curación de la barra de mano se puede beber o dar a un compañero, también si está caído: se levanta con lo que cure.' },
    { tipo: 'arreglo', texto: 'Curar a alguien que ha muerto (tres fallos de muerte o daño masivo) ya no hace nada en silencio: avisa de que ha muerto, y la poción no se gasta. Si fue un error, se le quitan los fallos en su ficha.' },
    { tipo: 'nuevo', texto: 'Junto al retrato de un personaje caído salen sus salvaciones de muerte (éxitos y fallos), o si está estable o ha muerto.' },
    { tipo: 'arreglo', texto: 'Las condiciones sobre las fichas del mapa miden siempre lo mismo en pantalla, hagas el zoom que hagas, sin comerse nunca el token.' },
    { tipo: 'arreglo', texto: 'Un token con imagen llena su casilla del mapa como el que no tiene imagen.' },
    { tipo: 'cambio', texto: 'Los retratos del grupo, arriba a la izquierda, son algo más grandes y ya no se cortan contra los bordes al elegirlos, pasar el ratón o cuando les toca; tampoco los tapan los efectos de la barra de mano.' },
    { tipo: 'arreglo', texto: 'Los cuadros junto a las fichas (tamaño, altura, criaturas, el menú del clic derecho) y los menús de la barra ya no se salen por el borde de la pantalla.' },
  ],
} satisfies Novedad;
