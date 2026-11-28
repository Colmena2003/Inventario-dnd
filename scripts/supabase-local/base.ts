// Base de datos de pruebas en este PC (PGlite) con los SQL de supabase/ cargados en orden. Nunca toca el servidor real.
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

const RAIZ = new URL('../../', import.meta.url);

/** Los SQL de supabase/ en el orden en que se aplican: esquema.sql y luego 02-…, 03-…; `hasta` corta (incluido). */
export function archivosSql(hasta?: string): string[] {
  const numerados = readdirSync(new URL('supabase/', RAIZ)).filter((f) => /^\d\d-.*\.sql$/.test(f)).sort();
  const todos = ['esquema.sql', ...numerados];
  if (!hasta) return todos;
  const i = todos.findIndex((f) => f.startsWith(hasta));
  return i < 0 ? todos : todos.slice(0, i + 1);
}

/** Crea la base en memoria con lo mínimo de Supabase (base.sql) y los SQL del proyecto. */
export async function crearBase(opciones: { hasta?: string; avisar?: (m: string) => void } = {}): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(new URL('scripts/supabase-local/base.sql', RAIZ), 'utf8'));
  for (const f of archivosSql(opciones.hasta)) {
    try {
      await db.exec(readFileSync(new URL(`supabase/${f}`, RAIZ), 'utf8'));
    } catch (e) {
      throw new Error(`${f}: ${(e as Error).message}`);
    }
    opciones.avisar?.(f);
  }
  return db;
}
