import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1130',
  titulo: 'Subir, bajar y rehacer niveles',
  cambios: [
    { tipo: 'nuevo', texto: 'La ventana de subir de nivel tiene dos columnas: lo que ganas (PV, números que cambian y rasgos) y lo que eliges.' },
    { tipo: 'nuevo', texto: 'Los PV del nivel se tiran con los dados 3D y quedan en el registro.' },
    { tipo: 'nuevo', texto: '«Cambiar lo elegido»: otra dote, subclase o conjuro en un nivel anterior, sin perder lo de después. Vale para los niveles que se suban desde ahora y los personajes nuevos.' },
    { tipo: 'nuevo', texto: '«Bajar»: quita un nivel con todo lo que dio. Lo hace el Máster, o cada jugador si se deja en Ajustes › Reglas de la partida.' },
    { tipo: 'nuevo', texto: 'Al multiclasear en la subida de nivel se ganan las competencias de la clase nueva y se avisa si no se llega al requisito.' },
    { tipo: 'arreglo', texto: 'Un mago no podía pasar del nivel 17 (la ventana pedía dos conjuros de Spell Mastery y solo guardaba uno).' },
  ],
} satisfies Novedad;
