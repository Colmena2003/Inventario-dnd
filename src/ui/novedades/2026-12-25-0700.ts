import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0700',
  titulo: 'Crear un personaje: herramientas, artífice y peso',
  cambios: [
    { tipo: 'nuevo', texto: 'Al crear un personaje eliges las herramientas, instrumentos y juegos que te dan tu clase y tu trasfondo (los tres instrumentos del bardo, el juego del Soldado…). Antes tenías que añadirlos tú a mano.' },
    { tipo: 'arreglo', texto: 'El artífice ya tiene equipo inicial, en 2014 y en 2024, y el monje de 2014 puede empezar con oro en lugar del equipo.' },
    { tipo: 'arreglo', texto: 'Con poca Fuerza y mucho equipo no se podía crear el personaje. Ahora se crea, y lo que no puede cargar se queda en el alijo de la party.' },
    { tipo: 'arreglo', texto: 'El peso del creador y de su tienda cuenta lo que hay dentro de las mochilas, y te avisa si vas a ir cargado.' },
    { tipo: 'cambio', texto: 'Cada nivel de la clase dice qué conjuros ganas en ese nivel, y el resumen de la izquierda, el nivel que has elegido.' },
  ],
} satisfies Novedad;
