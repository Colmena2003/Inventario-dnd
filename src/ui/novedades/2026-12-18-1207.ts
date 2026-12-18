import type { Novedad } from '../novedades';

export default {
  id: '2026-12-18-1207',
  titulo: 'Forma salvaje: el druida se transforma en una bestia, como en Baldur’s Gate 3',
  cambios: [
    { tipo: 'nuevo', texto: 'El druida pulsa Forma salvaje en su barra (o «Usar» en su ficha) y elige la bestia en una ventana con su imagen: solo salen las que puede tomar según su nivel, su edición y si es del Círculo de la Luna. Antes de transformarse ve cómo quedaría: CA, vida, velocidad y ataques.' },
    { tipo: 'nuevo', texto: 'Transformado, su ficha del tablero pasa a ser la de la bestia (imagen y tamaño) y su barra lleva los ataques de la bestia, que tira él mismo: el mordisco del lobo derriba, el oso hace sus dos ataques con una acción. Usa la FUE, DES y CON de la bestia, su CA, sus velocidades y sus sentidos, y conserva su INT, SAB y CAR, sus competencias y sus rasgos. No puede lanzar conjuros, pero no pierde la concentración.' },
    { tipo: 'nuevo', texto: 'Reglas de 2014: usa los PV de la bestia; al volver recupera los suyos, y si vuelve por llegar a 0, el daño que sobra le llega a él (sin caer, si le quedan PV). Reglas de 2024: conserva sus PV y gana PV temporales igual a su nivel de druida (el triple con el Círculo de la Luna, que además tiene CA 13 + SAB si es mejor).' },
    { tipo: 'nuevo', texto: 'Druida de 2024: apunta sus formas conocidas en la pestaña «Formas conocidas» de la misma ventana (4, 6 u 8 según su nivel). Los huecos libres se llenan cuando quiera; cambiar una que ya tenía, solo una tras cada descanso largo.' },
    { tipo: 'nuevo', texto: 'Para volver a su forma pulsa otra vez Forma salvaje (lleva la cara de la bestia): gasta la acción adicional. También vuelve solo al acabarse sus horas, al caer a 0 PV o al quedar inconsciente o incapacitado. La Forma salvaje lleva sus usos en la cresta de la barra y vuelve con los descansos.' },
    { tipo: 'arreglo', texto: 'Compendio de criaturas del Máster: en pantallas estrechas (un portátil pequeño) los nombres de las criaturas ya se leen enteros.' },
  ],
} satisfies Novedad;
