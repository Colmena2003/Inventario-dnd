import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1300',
  titulo: 'La niebla del Máster en el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster puede tapar el mapa con niebla y destaparlo a trozos (rectángulo, polígono, círculo o pincel), o tapar y destapar todo de golpe: botón del ojo en las herramientas del mapa, o la tecla N.' },
    { tipo: 'nuevo', texto: 'Lo que está bajo la niebla no se ve: ni el mapa ni las criaturas. Tu propia ficha la ves siempre.' },
    { tipo: 'nuevo', texto: 'El Máster ve la niebla translúcida y puede mirar el mapa como lo veis los jugadores con «Ver como jugador».' },
  ],
} satisfies Novedad;
