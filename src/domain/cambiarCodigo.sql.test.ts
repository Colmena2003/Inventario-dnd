// Cambiar el código de una campaña (supabase/29-cambiar-codigo.sql), con todos los SQL cargados en PGlite
// (scripts/supabase-local), sin nube. Campaña inventada «Prueba Mérida».

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { crearBase } from '../../scripts/supabase-local/base';

const VIEJO = 'MERIDA7';
const DM = '00000000-0000-4000-8000-00000000d001';
const JUGADORA = '00000000-0000-4000-8000-00000000a001';
let db: PGlite;

/** Cuántas filas quedan con ese código en cada tabla de public con party_id (y en parties y parties_respaldo). */
async function filasCon(codigo: string): Promise<Record<string, number>> {
  const tablas = await db.query<{ t: string }>(
    `select c.table_name as t from information_schema.columns c
       join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
      where c.table_schema = 'public' and c.column_name = 'party_id' and tb.table_type = 'BASE TABLE' order by 1`);
  const r: Record<string, number> = {};
  for (const { t } of tablas.rows) {
    const n = await db.query<{ n: number }>(`select count(*)::int as n from public."${t}" where party_id = $1`, [codigo]);
    if (n.rows[0].n) r[t] = n.rows[0].n;
  }
  for (const t of ['parties', 'parties_respaldo']) {
    const n = await db.query<{ n: number }>(`select count(*)::int as n from public.${t} where id = $1`, [codigo]);
    if (n.rows[0].n) r[t] = n.rows[0].n;
  }
  return r;
}

/** Ejecuta como un navegador: rol, usuario y cabecera x-party, como hace Supabase. */
async function como<T>(rol: 'anon' | 'authenticated', cabeceraParty: string, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${rol}`);
  await db.query(`select set_config('request.headers', $1, false), set_config('request.jwt.claims', $2, false)`,
    [JSON.stringify({ 'x-party': cabeceraParty }), JSON.stringify({ sub: JUGADORA, role: rol })]);
  try {
    return await db.query<T>(sql, params);
  } finally {
    await db.exec('reset role');
  }
}

beforeAll(async () => {
  db = await crearBase();
  await db.exec(`
    insert into auth.users (id) values ('${DM}'), ('${JUGADORA}');
    insert into storage.buckets (id, name, public) values ('imagenes', 'imagenes', true) on conflict do nothing;
    insert into public.parties (id, estado, en_tablas) values ('${VIEJO}', '{"party":{"nombre":"Prueba Mérida"}}', true);
    insert into public.miembros (party_id, usuario, es_dm, rol) values ('${VIEJO}', '${DM}', true, 'dm');
    insert into public.miembros (party_id, usuario, rol, personaje_id) values ('${VIEJO}', '${JUGADORA}', 'jugador', 'merida');
    insert into public.propietarios (party_id, personaje_id, usuario) values ('${VIEJO}', 'merida', '${JUGADORA}');
    insert into public.e_personajes (party_id, id, datos, cambio) values ('${VIEJO}', 'merida', '{"nombre":"Mérida"}', 1);
    insert into public.e_instancias (party_id, id, datos, cambio) values ('${VIEJO}', 'oso-1', '{"nombre":"Oso"}', 1);
    select set_config('request.jwt.claims', '{"sub":"${DM}"}', false);
    insert into public.e_registro (party_id, id, datos, cambio, quien)
      values ('${VIEJO}', 'r1', '{"tipo":"tirada","quien":"oso-1"}', 1, 'oso-1');
    insert into public.e_acciones (party_id, id, tipo) values ('${VIEJO}', 'a1', 'cambiar-pv');
    insert into public.respaldos (party_id, estado, motivo) values ('${VIEJO}', '{}', 'antes de tablas');
    insert into public.parties_respaldo (id, estado, version, motivo) values ('${VIEJO}', '{}', 1, 'antes de bolsas (v6)');
    insert into storage.objects (bucket_id, name) values ('imagenes', '${VIEJO}/retrato.webp');
    -- Desde aquí, como en el SQL Editor: sin usuario (nadie es DM)
    select set_config('request.jwt.claims', '', false);
  `);
}, 60_000);
afterAll(async () => { await db?.close(); });

describe('cambiar el código de una campaña (29-cambiar-codigo.sql)', () => {
  it('nadie la puede llamar desde la web: solo desde el SQL Editor', async () => {
    for (const rol of ['anon', 'authenticated'] as const) {
      await expect(como(rol, VIEJO, `select public.cambiar_codigo($1)`, [VIEJO])).rejects.toThrow(/permission denied|permiso/i);
    }
  });

  it('con el código viejo, una carpeta de imágenes de una campaña que existe se puede listar', async () => {
    const r = await como<{ name: string }>('anon', VIEJO, `select name from storage.objects where bucket_id = 'imagenes'`);
    expect(r.rows.map((x) => x.name)).toEqual([`${VIEJO}/retrato.webp`]);
  });

  let nuevo = '';
  it('da un código nuevo de 8 caracteres y se lleva todo lo de la campaña', async () => {
    const antes = await filasCon(VIEJO);
    const r = await db.query<{ c: string }>(`select public.cambiar_codigo($1) as c`, [VIEJO]);
    nuevo = r.rows[0].c;
    expect(nuevo).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/);
    expect(await filasCon(VIEJO)).toEqual({});
    expect(await filasCon(nuevo)).toEqual(antes);
    const p = await db.query<{ estado: { party: { nombre: string } }; en_tablas: boolean }>(`select estado, en_tablas from public.parties where id = $1`, [nuevo]);
    expect(p.rows[0]).toEqual({ estado: { party: { nombre: 'Prueba Mérida' } }, en_tablas: true });
  });

  it('con un código que no existe, avisa y no toca nada', async () => {
    await expect(db.query(`select public.cambiar_codigo('NOEXISTE')`)).rejects.toThrow(/ningun|ningún/i);
  });

  it('el código viejo ya no sirve para listar ni borrar las imágenes; el nuevo sí sube a su carpeta', async () => {
    const lista = await como<{ name: string }>('anon', VIEJO, `select name from storage.objects where bucket_id = 'imagenes'`);
    expect(lista.rows).toEqual([]);
    const borradas = await como<{ name: string }>('anon', VIEJO, `delete from storage.objects where bucket_id = 'imagenes' returning name`);
    expect(borradas.rows).toEqual([]);
    await expect(como('anon', VIEJO, `insert into storage.objects (bucket_id, name) values ('imagenes', $1)`, [`${VIEJO}/otra.webp`]))
      .rejects.toThrow(/row-level security|política|policy/i);
    await como('authenticated', nuevo, `insert into storage.objects (bucket_id, name) values ('imagenes', $1)`, [`${nuevo}/nueva.webp`]);
    const nuevas = await como<{ name: string }>('authenticated', nuevo, `select name from storage.objects where bucket_id = 'imagenes'`);
    expect(nuevas.rows.map((x) => x.name)).toEqual([`${nuevo}/nueva.webp`]);
    // La imagen de antes sigue guardada (la campaña la enseña por su dirección pública)
    const todas = await db.query<{ name: string }>(`select name from storage.objects order by name`);
    expect(todas.rows.map((x) => x.name)).toContain(`${VIEJO}/retrato.webp`);
  });

  it('la jugadora sigue siendo jugadora con su personaje en el código nuevo', async () => {
    const r = await como<{ rol: string; personaje_id: string }>('authenticated', nuevo, `select rol, personaje_id from public.mi_rol($1)`, [nuevo]);
    expect(r.rows[0]).toMatchObject({ rol: 'jugador', personaje_id: 'merida' });
  });
});
