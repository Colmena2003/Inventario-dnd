import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1630',
  titulo: 'Subir de nivel, como en un videojuego',
  cambios: [
    { tipo: 'nuevo', texto: 'Subir de nivel es una pantalla nueva, por pasos y distinta en cada clase: el brujo elige invocaciones, el hechicero metamagia, el guerrero su estilo… todo con cartas e iconos, y ves cómo cambia tu ficha mientras eliges.' },
    { tipo: 'nuevo', texto: 'La mejora de característica se reparte sobre seis escudos: pulsas uno y ves al momento qué sube con él.' },
    { tipo: 'nuevo', texto: 'Al terminar, una pantalla te enseña todo lo que ha cambiado en la ficha.' },
    { tipo: 'nuevo', texto: 'Al subir puedes cambiar algo que ya sabías (una invocación, una metamagia, un truco, un conjuro, una pericia…) cuando tu clase, tu dote y tu edición lo permiten.' },
    { tipo: 'nuevo', texto: 'El artífice de 2024 elige los planos de sus objetos mágicos al crearse y al subir.' },
    { tipo: 'cambio', texto: 'El botón de subir de nivel está ahora bien visible en la ventana individual de cada personaje, y se ilumina cuando llegas a los PX.' },
  ],
} satisfies Novedad;
