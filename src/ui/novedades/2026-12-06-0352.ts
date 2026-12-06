import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0352',
  titulo: 'Salvaciones a la vista y quién está dentro de un área',
  cambios: [
    { tipo: 'nuevo', texto: 'Al lanzar un conjuro con salvación, sobre cada objetivo del tablero sale «Salva» (azul) o «Falla» (naranja), en todas las pantallas, antes de que llegue el daño.' },
    { tipo: 'nuevo', texto: 'Al pasar el ratón por el icono de un área que se queda en el mapa (Rayo de luna, Guardianes espirituales…), se iluminan los que están dentro, se apagan los demás y su nombre dice cuántos hay.' },
  ],
} satisfies Novedad;
