// Compara dos estados de una misma campaña (antes y después de pasarla a tablas, A1.5 fase 3) colección a colección y
// objeto a objeto, sin mirar el orden de las claves. Lo usan scripts/ensayo-tablas.ts y scripts/foto-campana.ts.

import type { Estado } from '../src/domain/tipos';

/** Igual sin mirar el orden de las claves. */
const canon = (x: unknown): unknown => Array.isArray(x) ? x.map(canon)
  : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon((x as Record<string, unknown>)[k])])) : x;
export const igual = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

export const COLECCIONES = ['personajes', 'objetos', 'biblioteca', 'bestiario', 'registro', 'peticiones', 'movimientos', 'instancias', 'documentos'] as const;
const SUELTOS = ['party', 'records', 'registroMonedas', 'reloj', 'encuentro'] as const;

export interface Comparacion {
  /** Una línea por colección: «objetos 120 → 120 · faltan 1». */
  resumen: string[];
  /** Lo que se ha perdido o ha cambiado; vacío si todo sigue igual. */
  problemas: string[];
}

/** Qué campos de primer nivel difieren entre dos versiones del mismo objeto. */
const camposDistintos = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !igual(a[k], b[k]));

export function compararEstados(antes: Estado, despues: Estado): Comparacion {
  const resumen: string[] = [];
  const problemas: string[] = [];
  for (const k of COLECCIONES) {
    const a = (antes[k] ?? []) as { id: string; nombre?: string }[];
    const b = (despues[k] ?? []) as { id: string; nombre?: string }[];
    const porId = new Map(b.map((x) => [x.id, x]));
    const faltan = a.filter((x) => !porId.has(x.id));
    const sobran = b.filter((x) => !a.some((y) => y.id === x.id));
    const cambian = a.filter((x) => porId.has(x.id) && !igual(x, porId.get(x.id)));
    resumen.push(`${k.padEnd(12)} ${String(a.length).padStart(4)} → ${String(b.length).padStart(4)}${faltan.length ? ` · faltan ${faltan.length}` : ''}${sobran.length ? ` · sobran ${sobran.length}` : ''}${cambian.length ? ` · cambian ${cambian.length}` : ''}`);
    const nombre = (x: { id: string; nombre?: string }) => x.nombre ? `«${x.nombre}» (${x.id})` : x.id;
    for (const x of faltan) problemas.push(`${k}: falta ${nombre(x)}`);
    for (const x of sobran) problemas.push(`${k}: sobra ${nombre(x)}`);
    for (const x of cambian) problemas.push(`${k}: cambia ${nombre(x)} en ${camposDistintos(x as never, porId.get(x.id) as never).join(', ')}`);
  }
  for (const k of SUELTOS) {
    const vacio = k === 'records' ? {} : k === 'registroMonedas' ? [] : null;
    if (!igual(antes[k] ?? vacio, despues[k] ?? vacio)) problemas.push(`${k} no es igual: ${JSON.stringify(antes[k]).slice(0, 80)} → ${JSON.stringify(despues[k]).slice(0, 80)}`);
  }
  return { resumen, problemas };
}
