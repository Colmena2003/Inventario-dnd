import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-0815',
  titulo: 'Conjuros que hacen lo que dicen',
  cambios: [
    { tipo: 'nuevo', texto: 'Lo que dejan los conjuros se aplica solo a quien falla: condiciones, velocidad, desventajas y la salvación que se repite cada turno. Y lo que puedes hacer después (otro rayo, el puño de Bigby, el aliento) sale como botón en tu barra.' },
    { tipo: 'nuevo', texto: 'Las criaturas invocadas aparecen en el mapa, con su iniciativa y sus ataques. Las coloca la mesa del Máster, así que tiene que tenerla abierta.' },
    { tipo: 'nuevo', texto: 'Misty Step, Dimension Door y los demás teletransportes: eliges la casilla en el mapa y tu ficha salta, sin gastar movimiento.' },
    { tipo: 'nuevo', texto: 'Los muros se dibujan: un clic donde empieza y otro donde acaba. Las áreas avisan también a quien acaba su turno dentro.' },
    { tipo: 'nuevo', texto: 'Si te atrapan Web, Entangle o Black Tentacles, tienes el botón de librarte, con la prueba de tu edición.' },
    { tipo: 'nuevo', texto: 'Los castigos del paladín y los demás conjuros de «tu siguiente golpe» esperan a que aciertes y entonces hacen lo suyo.' },
    { tipo: 'arreglo', texto: 'Los conjuros con dos daños que no van a la vez (Vitriolic Sphere, Hunger of Hadar) ya no los suman de golpe.' },
  ],
} satisfies Novedad;
