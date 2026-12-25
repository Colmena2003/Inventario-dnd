// Los fallos de red llegan en inglés y con el nombre técnico del navegador («TypeError: Failed to fetch» en Chrome,
// «Load failed» en Safari, «NetworkError when attempting to fetch resource» en Firefox). Aquí se traducen a una frase
// que entiende cualquiera; el resto de errores se dejan como vienen.

export const SIN_CONEXION = 'no hay conexión con el servidor; comprueba internet y vuelve a probar';

const DE_RED = /failed to fetch|load failed|networkerror|network ?request failed|fetch failed|err_(internet_disconnected|network|connection)|failed to send a request/i;

/** ¿Es un fallo de red (sin internet, servidor caído o inalcanzable) y no uno del servidor? */
export function esErrorDeRed(err: unknown): boolean {
  const m = typeof err === 'string' ? err : (err as { message?: unknown } | null)?.message;
  return typeof m === 'string' && DE_RED.test(m);
}

/** El motivo de un error para enseñarlo: los de red, en español claro; los demás, su mensaje. */
export function textoError(err: unknown): string {
  if (esErrorDeRed(err)) return SIN_CONEXION;
  const m = typeof err === 'string' ? err : (err as { message?: unknown } | null)?.message;
  return typeof m === 'string' && m ? m : 'error desconocido';
}

/** «No se pudo conectar: no hay conexión con el servidor; comprueba internet y vuelve a probar». */
export const conMotivo = (que: string, err: unknown) => `${que}: ${textoError(err)}`;
