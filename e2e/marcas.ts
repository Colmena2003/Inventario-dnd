// Marcas de la campaña de prueba (princesas.ts): lo que la jugadora debe recibir y lo que no debe llegarle nunca.

export const NOMBRE_CAMPANA = 'Prueba Blancanieves';
/** Lo que la jugadora (Blancanieves) sí debe recibir. */
export const PARA_BLANCANIEVES = 'CARTA-PARA-BLANCANIEVES';
/** Lo que no debe llegarle nunca. */
export const SECRETOS = {
  criaturaOculta: 'SECRETO-CRIATURA-MADRASTRA',
  notaCriatura: 'SECRETO-NOTA-BESTIARIO',
  instanciaOculta: 'SECRETO-LOBO-EMBOSCADO',
  notaInstancia: 'SECRETO-NOTA-LOBO',
  documentoDm: 'SECRETO-DOCUMENTO-DEL-MASTER',
  documentoAjeno: 'SECRETO-DOCUMENTO-DE-CENICIENTA',
  bolsaPrivada: 'SECRETO-ZAPATITO-DE-CRISTAL',
  mensajeAlDm: 'SECRETO-MENSAJE-AL-MASTER',
  tiradaParaDm: 'SECRETO-TIRADA-PARA-EL-MASTER',
} as const;
