import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-1300',
  titulo: 'Si se corta internet',
  cambios: [
    { tipo: 'arreglo', texto: 'Una pantalla que no se pudo abrir por falta de conexión se abre sola en cuanto vuelve, sin recargar la página.' },
    { tipo: 'cambio', texto: 'Las ventanas de objetos, conjuros, rasgos y descansos se abren aunque se corte internet a media partida.' },
  ],
} satisfies Novedad;
