// La regla de quién ve qué (nivelFila en acceso.ts) y la del servidor (nivel_fila del último SQL) son la misma: se
// comparan en todas las combinaciones, con el SQL de supabase/ cargado en PGlite (scripts/supabase-local), sin nube.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { crearBase } from '../../scripts/supabase-local/base';
import { nivelFila } from './acceso';
import type { NombreTabla } from './tablas';

let db: PGlite;
beforeAll(async () => { db = await crearBase(); }, 60_000);
afterAll(async () => { await db?.close(); });

describe('nivel_fila del servidor = nivelFila del dominio', () => {
  it('en todas las combinaciones', async () => {
    const tablas: NombreTabla[] = ['objetos', 'biblioteca', 'registro', 'bestiario', 'documentos', 'instancias', 'personajes', 'tiendas', 'tratos', 'conocidos'];
    const casos: { t: NombreTabla; s: string | null; para: string | null; quien: string | null; acceso: string | null; esDm: boolean; pjs: string[] }[] = [];
    for (const t of tablas) for (const s of [null, 'a', 'b']) for (const para of [null, 'a', 'b', 'a,b', 'dm']) for (const quien of [null, 'a', 'dm'])
      for (const acceso of [null, 'ninguno', 'limitado', 'observador']) for (const esDm of [false, true]) for (const pjs of [[], ['a']]) {
        casos.push({ t, s, para, quien, acceso, esDm, pjs });
      }
    const r = await db.query<{ n: string }>(
      `select public.nivel_fila(c ->> 't', c ->> 's', c ->> 'para', c ->> 'quien', c ->> 'acceso', (c ->> 'esDm')::boolean,
         array(select jsonb_array_elements_text(c -> 'pjs'))) as n
         from jsonb_array_elements($1::jsonb) with ordinality as x(c, i) order by i`, [JSON.stringify(casos)]);
    const distintos = casos.map((c, i) => ({ c, sql: r.rows[i].n, dominio: nivelFila(c, { esDm: c.esDm, personajes: c.pjs }) }))
      .filter((x) => x.sql !== x.dominio);
    expect(distintos.slice(0, 5)).toEqual([]);
    expect(casos.length).toBeGreaterThan(5000);
  }, 60_000);
});
