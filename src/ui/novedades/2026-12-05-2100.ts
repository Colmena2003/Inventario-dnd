import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-2100',
  titulo: 'Afortunado, Talento fiable, Aguante de piedra y figuras de color en el mapa',
  cambios: [
    { tipo: 'nuevo', texto: 'Afortunado del mediano: un 1 natural en un ataque, una prueba o una salvación se vuelve a tirar solo, también en las que tira la app (iniciativa, salvaciones de área, pruebas pedidas, muerte). La tirada lo dice.' },
    { tipo: 'nuevo', texto: 'Talento fiable del pícaro de nivel 11: en las habilidades en las que es competente, un d20 de 9 o menos cuenta como 10.' },
    { tipo: 'nuevo', texto: 'Aguante de piedra del goliat: al recibir daño, su botón sale en la tarjeta del golpe; tira 1d12 + CON, devuelve esos PV y gasta un uso (tantos como tu competencia por descanso largo).' },
    { tipo: 'nuevo', texto: 'Las áreas de conjuro que se quedan en el mapa se pueden pintar de otro color desde su menú.' },
    { tipo: 'nuevo', texto: 'Tablero: herramienta Figuras (tecla D) para el Máster: rectángulos, círculos, polígonos y pincel con color de relleno y opacidad, para teñir el mapa como un filtro. Se cambian de color, opacidad o borde, o se borran, desde su lista.' },
    { tipo: 'cambio', texto: 'El Máster puede apagar Afortunado y Talento fiable en Ajustes → Automatismos.' },
  ],
} satisfies Novedad;
