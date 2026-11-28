// Ensayo de la fase 3 de A1.5 sin tocar el servidor: pasa a tablas, en la base de este PC (scripts/supabase-local), la
// copia descargada de una campaña (Ajustes › Datos de la campaña › «Descargar una copia», A4.7) y comprueba que no se
// pierde nada.
//   npx tsx scripts/ensayo-tablas.ts copia1.json [copia2.json …]
//   npx tsx scripts/ensayo-tablas.ts --princesas      (con la campaña de prueba de e2e/princesas.ts)
// Para cada copia: la crea como campaña de una fila, la pasa a tablas con pasar_a_tablas (el mismo SQL que el
// servidor), vuelve a montarla con estado_de_tablas y la compara con la original, colección a colección y objeto a
// objeto. Después la lee como DM y como el jugador de cada personaje (leer_tablas) para ver que cada uno recibe lo suyo.
// No sube nada a ningún sitio: la base vive en memoria y se borra al acabar.

import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { leerCopia } from '../src/domain/copia';
import { sincronizarBiblioteca } from '../src/domain/biblioteca';
import { repararContenedores } from '../src/domain/contenedores';
import { migrar } from '../src/domain/objetos';
import { juntar } from '../src/domain/tablas';
import type { Estado } from '../src/domain/tipos';
import { arrancarSupabaseLocal } from './supabase-local/servidor';

const preparar = (e: Estado) => sincronizarBiblioteca(repararContenedores(migrar(e)));
const limpio = <T>(x: T): T => JSON.parse(JSON.stringify(x));
/** Igual sin mirar el orden de las claves. */
const canon = (x: unknown): unknown => Array.isArray(x) ? x.map(canon)
  : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon((x as Record<string, unknown>)[k])])) : x;
const igual = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const COLECCIONES = ['personajes', 'objetos', 'biblioteca', 'bestiario', 'registro', 'peticiones', 'movimientos', 'instancias', 'documentos'] as const;

async function copias(): Promise<{ nombre: string; estado: Estado }[]> {
  if (process.argv.includes('--princesas')) {
    const { campanaPrincesas } = await import('../e2e/princesas');
    return [{ nombre: 'Prueba Blancanieves', estado: campanaPrincesas() }];
  }
  return process.argv.slice(2).map((f) => {
    const r = leerCopia(readFileSync(f, 'utf8'));
    if (!r.ok) throw new Error(`${f}: ${r.motivo}`);
    return { nombre: f, estado: r.estado };
  });
}

const lista = await copias();
if (!lista.length) { console.log('Uso: npx tsx scripts/ensayo-tablas.ts copia.json […] | --princesas'); process.exit(1); }
const local = await arrancarSupabaseLocal();
let fallos = 0;
try {
  for (const [n, c] of lista.entries()) {
    const original = limpio(preparar(c.estado));
    const codigo = `ENSAYO${n + 1}`;
    const dm = createClient(local.url, local.clave, { auth: { persistSession: false } });
    await dm.auth.signInAnonymously();
    let r = await dm.rpc('crear_party', { p_id: codigo, p_estado: original });
    if (r.error) throw r.error;
    r = await dm.rpc('pasar_a_tablas', { p_id: codigo });
    if (r.error || r.data !== true) throw r.error ?? new Error('pasar_a_tablas no la ha pasado');
    const montado = (await local.db.query<{ e: Estado }>('select public.estado_de_tablas($1) as e', [codigo])).rows[0].e;
    const despues = limpio(preparar(montado));

    console.log(`\n${c.nombre} — «${original.party.nombre}»`);
    const problemas: string[] = [];
    for (const k of COLECCIONES) {
      const a = (original[k] ?? []) as { id: string }[];
      const b = (despues[k] ?? []) as { id: string }[];
      const porId = new Map(b.map((x) => [x.id, x]));
      const faltan = a.filter((x) => !porId.has(x.id));
      const cambian = a.filter((x) => porId.has(x.id) && !igual(x, porId.get(x.id)));
      console.log(`  ${k.padEnd(12)} ${String(a.length).padStart(4)} → ${String(b.length).padStart(4)}${faltan.length ? ` · faltan ${faltan.length}` : ''}${cambian.length ? ` · cambian ${cambian.length}` : ''}`);
      if (faltan.length) problemas.push(`${k}: faltan ${faltan.slice(0, 3).map((x) => x.id).join(', ')}`);
      // El registro se guarda por fecha: el orden de dos entradas con la misma hora puede cambiar, nada más
      if (cambian.length) problemas.push(`${k}: cambian ${cambian.slice(0, 3).map((x) => x.id).join(', ')}`);
    }
    for (const k of ['party', 'records', 'registroMonedas', 'reloj', 'encuentro'] as const) {
      const vacio = k === 'records' ? {} : k === 'registroMonedas' ? [] : null;
      if (!igual(original[k] ?? vacio, despues[k] ?? vacio)) problemas.push(`${k} no es igual: ${JSON.stringify(original[k]).slice(0, 80)} → ${JSON.stringify(despues[k]).slice(0, 80)}`);
    }
    // Lo que recibe cada uno
    const visto = async (quien: string, rol: string, personaje: string | null) => {
      const cl = createClient(local.url, local.clave, { auth: { persistSession: false } });
      await cl.auth.signInAnonymously();
      if (rol !== 'dm') await cl.rpc('elegir_rol', { p_id: codigo, p_rol: rol, p_personaje: personaje });
      const l = await (rol === 'dm' ? dm : cl).rpc('leer_tablas', { p_id: codigo });
      if (l.error) { problemas.push(`${quien} no la puede leer: ${l.error.message}`); return; }
      const e = juntar((l.data as { filas: never[] }).filas);
      console.log(`  ve ${quien.padEnd(20)} ${e.personajes.length} personajes · ${e.objetos.length} objetos · ${(e.documentos ?? []).length} documentos · ${(e.registro ?? []).length} del registro`);
    };
    await visto('el DM', 'dm', null);
    for (const p of original.personajes) await visto(p.nombre, 'jugador', p.id);
    if (problemas.length) { fallos++; console.log(`  PROBLEMAS:\n   - ${problemas.join('\n   - ')}`); } else console.log('  Nada perdido ni cambiado');
  }
} finally {
  await local.parar();
}
process.exitCode = fallos ? 1 : 0;
