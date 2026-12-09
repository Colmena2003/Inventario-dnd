// Comparar datos sin fijarse en el orden de sus campos. El servidor guarda los datos de las campañas en tablas (jsonb) y
// al devolverlos los reordena: { tipo, id } vuelve como { id, tipo }. Comparar con JSON.stringify los daba por distintos
// («Otro jugador lo ha movido antes», «Alguien lo ha cambiado» al deshacer…) aunque fueran lo mismo.

/**
 * ¿Son los mismos datos? Igual que comparar sus JSON, pero sin importar el orden de los campos: un campo sin valor
 * (undefined) es como si no estuviera, y dentro de una lista cuenta como null.
 */
export function igualDatos(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return !Number.isFinite(a) && !Number.isFinite(b); // JSON: null
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const y = b as unknown[];
    if (a.length !== y.length) return false;
    for (let i = 0; i < a.length; i++) if (!igualDatos(enLista(a[i]), enLista(y[i]))) return false;
    return true;
  }
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  const kx = Object.keys(x).filter((k) => conValor(x[k]));
  const ky = Object.keys(y).filter((k) => conValor(y[k]));
  if (kx.length !== ky.length) return false;
  for (const k of kx) if (!Object.prototype.hasOwnProperty.call(y, k) || !conValor(y[k]) || !igualDatos(x[k], y[k])) return false;
  return true;
}

const conValor = (v: unknown) => v !== undefined && typeof v !== 'function' && typeof v !== 'symbol';
const enLista = (v: unknown) => (conValor(v) ? v : null);
