// Importador del compendio de criaturas desde 5etools (solo libros oficiales; 2014 y 2024 por separado; textos en
// inglés). Necesita los datos de 5etools en fuentes/5etools (ver scripts/importar-5etools.ts; basta con data/bestiary
// y js/):
//
//   git -C fuentes/5etools sparse-checkout set data/bestiary data/spells js
//
//   npx tsx scripts/importar-criaturas.ts             informe: cuántas, qué se queda como texto y por qué
//   npx tsx scripts/importar-criaturas.ts --escribir  además genera src/data/criaturas/*.json
//
// Las imágenes no se copian: la ficha enlaza el token y el retrato de 5etools (se cargan solo al verlos).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolverConjuros, type ConjuroDeCriatura, type EntradaCriatura } from '../src/domain/compendioCriaturas';
import { rasgoDeEntrada, type EntradaConjuro } from '../src/domain/compendio';
import { RAIZ_5ETOOLS, fuenteReimpresion } from './5etools/cargar';
import { resolverCopias } from './5etools/copias';
import { conAntenas } from './5etools/antenas';
import { conMultiataque } from './5etools/multiataque';
import { criaturaDe5e, tokenDe, URL_IMG, type Aviso, type BuscarConjuro, type Crudo5e } from './5etools/criaturas';
import { expandirVersiones } from './5etools/razas';
import { edicionFuente, fuenteAdmitida, grupoFuente, leerMetaFuentes } from './5etools/fuentes';
import { BLOQUES } from './5etools/bloquesCriaturas';

const meta = leerMetaFuentes(readFileSync(join(RAIZ_5ETOOLS, 'js', 'parser.js'), 'utf8'));
const leer = <T>(...r: string[]) => JSON.parse(readFileSync(join(RAIZ_5ETOOLS, 'data', ...r), 'utf8')) as T;
const indice = leer<Record<string, string>>('bestiary', 'index.json');
const todos: Crudo5e[] = Object.values(indice).flatMap((f) => leer<{ monster?: Crudo5e[] }>('bestiary', f).monster ?? []);
const fluffIdx = leer<Record<string, string>>('bestiary', 'fluff-index.json');
const fluffs: Crudo5e[] = Object.values(fluffIdx).flatMap((f) => leer<{ monsterFluff?: Crudo5e[] }>('bestiary', f).monsterFluff ?? []);

const clave = (x: Record<string, unknown>) => `${String(x.name).toLowerCase()}|${String(x.source).toLowerCase()}`;
const porClave = new Map(todos.map((x) => [clave(x), x]));
const fluffPorClave = new Map(fluffs.map((x) => [clave(x), x]));

/** Resuelve la copia de una sola criatura (con su cadena de originales); null si usa un modo que no sabemos. */
function resuelta(x: Crudo5e): { m: Crudo5e } | { error: string } {
  const cadena: Crudo5e[] = [x];
  let y: Crudo5e | undefined = x;
  while (y?._copy) {
    const o = y._copy as Record<string, unknown>;
    y = porClave.get(clave(o));
    if (!y) return { error: `no encuentro el original ${clave(o)}` };
    cadena.push(y);
  }
  try {
    const m = resolverCopias(cadena, clave)[0];
    // Una copia no hereda las versiones del original (el Ashen Warhorse no tiene las bardas del caballo de guerra)
    if (x._copy && !x._versions) delete (m as Record<string, unknown>)._versions;
    return { m };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/**
 * Las versiones de una criatura (`_versions`): cada una con su nombre («Bestial Spirit (Air)»), y la base si vale por sí
 * misma. Si la versión no trae token propio, usa el de la criatura base (5etools solo tiene imagen para algunas).
 */
function conVersiones(m: Crudo5e, soloVersiones: boolean): Crudo5e[] {
  const vs = (m._versions as Record<string, unknown>[] | undefined) ?? [];
  if (!vs.length) return [m];
  const tokenBase = tokenDe(m);
  const { _versions: _v, ...base } = m;
  const out: Crudo5e[] = soloVersiones ? [] : [base as Crudo5e];
  let versiones: ReturnType<typeof expandirVersiones>;
  try {
    versiones = expandirVersiones({ ...m, edicion: edicionFuente(meta, m.source) } as never);
  } catch (e) {
    // Un modo de copia que no sabemos (el archimago con familiar añade conjuros): solo la base
    avisosTodos.push({ criatura: m.name, que: `versiones sin desplegar (${(e as Error).message.split(': ').pop()})` });
    return soloVersiones ? [] : [base as Crudo5e];
  }
  for (const [n, x] of versiones.entries()) {
    const crudaV = vs[Math.min(n, vs.length - 1)];
    const propio = 'hasToken' in crudaV || ('_abstract' in crudaV && 'hasToken' in (crudaV._abstract as object));
    const v = { ...(x as unknown as Crudo5e) };
    delete (v as Record<string, unknown>).edicion;
    if (!propio && tokenBase) v.tokenHref = { type: 'external', path: tokenBase.replace(URL_IMG, '') };
    out.push(v);
  }
  return out;
}

/** El retrato de la criatura (su primera imagen de 5etools), siguiendo las copias del texto de ambientación. */
function imagenDe(m: Crudo5e): string | undefined {
  let f = fluffPorClave.get(clave(m));
  for (let n = 0; f && n < 5; n++) {
    const img = (f.images as { href?: { type?: string; path?: string; url?: string } }[] | undefined)?.[0]?.href;
    if (img?.path) return `${URL_IMG}${img.path.split('/').map(encodeURIComponent).join('/')}`;
    if (img?.url) return img.url;
    const o = f._copy as Record<string, unknown> | undefined;
    f = o ? fluffPorClave.get(clave(o)) : undefined;
  }
  return undefined;
}

// ── Lo que entra ──────────────────────────────────────────────────

const descartes = new Map<string, string[]>();
const fuera = (motivo: string, x: Crudo5e) => descartes.set(motivo, [...(descartes.get(motivo) ?? []), `${x.name} (${x.source})`]);

const admitidas: Crudo5e[] = [];
for (const x of todos) {
  const g = grupoFuente(meta, x.source);
  if (g !== 'oficial') { fuera(g, x); continue; }
  if (!fuenteAdmitida(meta, x.source)) { fuera('sin-fecha', x); continue; }
  const ed = edicionFuente(meta, x.source);
  const reimpresa = ((x.reprintedAs as unknown[] | undefined) ?? []).some((r) => {
    const s = fuenteReimpresion(r);
    return !!s && fuenteAdmitida(meta, s) && edicionFuente(meta, s) === ed;
  });
  if (reimpresa) { fuera('reimpresa', x); continue; }
  admitidas.push(x);
}

// Los conjuros de su magia, del compendio ya generado (src/data/compendio/hechizos.json): la versión de su edición
const hechizos = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'src', 'data', 'compendio', 'hechizos.json'), 'utf8')) as EntradaConjuro[];
const buscarConjuro: BuscarConjuro = (nombre, fuente, edicion, id) => {
  const n = nombre.toLowerCase();
  const mismos = hechizos.filter((x) => x.nombre.toLowerCase() === n);
  const ed = fuente ? (edicionFuente(meta, fuente) ?? edicion) : edicion;
  const x = mismos.find((y) => y.version === ed) ?? mismos.find((y) => !y.version) ?? mismos[0];
  return x ? rasgoDeEntrada(x, id) : null;
};

const escribir = process.argv.includes('--escribir');
const SALIDA = join(import.meta.dirname, '..', 'src', 'data', 'criaturas');
const avisosTodos: Aviso[] = [];

const yaEn = new Map<string, EntradaCriatura>();
const hechos: { id: string; entradas: EntradaCriatura[] }[] = [];
for (const bloque of BLOQUES) {
  const entradas: EntradaCriatura[] = [];
  const sinAuto: string[] = [];
  const errores: string[] = [];
  for (const x of admitidas) {
    const r = resuelta(x);
    if ('error' in r) { if (bloque.entra(x)) errores.push(`${x.name} (${x.source}): ${r.error}`); continue; }
    if (!bloque.entra(r.m)) continue;
    // Con versiones (el espíritu bestial de aire, tierra o agua), cada versión es una criatura; la base no se usa
    for (const m of conVersiones(r.m, !!bloque.soloVersiones)) {
      const edicion = edicionFuente(meta, m.source);
      const t = criaturaDe5e(m, edicion, imagenDe(m), buscarConjuro);
      avisosTodos.push(...t.avisos);
      if (t.sinAutomatizar.length) sinAuto.push(`${m.name} (${m.source}): ${t.sinAutomatizar.join(', ')}`);
      entradas.push({
        clave: clave(m), fuente: m.source, libro: meta.nombre[m.source] ?? m.source, edicion,
        ...(bloque.etiquetas ? { etiquetas: bloque.etiquetas(m) } : {}),
        ficha: t.ficha, ...(t.invocacion ? { invocacion: t.invocacion } : {}),
      });
    }
  }
  // La misma criatura en la misma edición en dos libros (la araña gigante del Monster Manual y la de una aventura): la del
  // manual de monstruos, o la primera
  const CORE = ['MM', 'XMM', 'MPMM', 'VGM', 'MTF', 'XPHB', 'PHB', 'TCE', 'XGE'];
  const vistas = new Map<string, EntradaCriatura>();
  for (const e of entradas) {
    const k = `${e.ficha.nombre.toLowerCase()}|${e.edicion}`;
    const otra = vistas.get(k);
    if (!otra || (!CORE.includes(otra.fuente) && CORE.includes(e.fuente))) vistas.set(k, e);
  }
  entradas.splice(0, entradas.length, ...vistas.values());
  // Una criatura en dos bloques (el duendecillo es familiar y también de Conjure Woodland Beings): en el primero, con las
  // etiquetas de los dos
  for (let k = entradas.length - 1; k >= 0; k--) {
    const ya = yaEn.get(entradas[k].clave);
    if (!ya) continue;
    ya.etiquetas = [...new Set([...(ya.etiquetas ?? []), ...(entradas[k].etiquetas ?? []).filter((t) => t !== 'conjurada' && t !== 'compañero')])];
    entradas.splice(k, 1);
  }
  for (const e of entradas) yaEn.set(e.clave, e);
  entradas.sort((a, b) => a.ficha.nombre.localeCompare(b.ficha.nombre, 'en') || a.edicion.localeCompare(b.edicion));
  const auto = entradas.filter((e) => e.ficha.habilidades.some((h) => h.ataque)).length;
  const acciones = entradas.flatMap((e) => e.ficha.habilidades.filter((h) => h.tipo !== 'rasgo'));
  const conAtaque = acciones.filter((h) => h.ataque).length;
  console.log(`\n${bloque.titulo}: ${entradas.length} criaturas (2014: ${entradas.filter((e) => e.edicion === '2014').length}, 2024: ${entradas.filter((e) => e.edicion === '2024').length})`);
  console.log(`  con algún ataque automático: ${auto}; acciones automáticas ${conAtaque} de ${acciones.length}`);
  if (errores.length) console.log(`  copias sin resolver (${errores.length}):\n    ${errores.join('\n    ')}`);
  if (sinAuto.length) console.log(`  acciones con números que se quedan como texto (${sinAuto.length}):\n    ${sinAuto.join('\n    ')}`);
  hechos.push({ id: bloque.id, entradas });
}

/**
 * Los conjuros se guardan por referencia (la web los copia del compendio al cargar: `resolverConjuros`). Se comprueba
 * aquí que al copiarlos sale exactamente lo mismo que se ha traducido.
 */
const porId = new Map(hechizos.map((x) => [x.id, x]));
function compacta(e: EntradaCriatura): EntradaCriatura {
  const l = e.ficha.lanzador;
  if (!l?.conjuros.length) return e;
  const conjuros: ConjuroDeCriatura[] = l.conjuros.map((h) => {
    const nota = h.descripcion?.match(/^\((.+?)\.\) /)?.[1];
    return { id: h.id, ref: h.compendioId!, ...(nota ? { nota } : {}), ...(h.conjuro?.innato ? { innato: true } : {}), ...(h.conjuro?.innato && h.usosMax ? { usosMax: h.usosMax } : {}) };
  });
  const c: EntradaCriatura = { ...e, conjuros, ficha: { ...e.ficha, lanzador: { ...l, conjuros: [] } } };
  const vuelta = resolverConjuros(c, porId);
  if (JSON.stringify(vuelta.ficha) !== JSON.stringify(e.ficha)) throw new Error(`${e.clave}: los conjuros por referencia no dan lo mismo`);
  return c;
}

// Se escriben al final: un bloque posterior puede haber sumado etiquetas a las de uno anterior
if (escribir) {
  if (!existsSync(SALIDA)) mkdirSync(SALIDA, { recursive: true });
  for (const b of hechos) writeFileSync(join(SALIDA, `${b.id}.json`), `${JSON.stringify(b.entradas.map(conAntenas).map(conMultiataque).map(compacta))}\n`);
}

if (avisosTodos.length) {
  console.log(`\nAvisos (${avisosTodos.length}):`);
  for (const a of avisosTodos) console.log(`  ${a.criatura}: ${a.que}`);
}
if (process.argv.includes('--descartes')) for (const [m, l] of descartes) console.log(`\n${m} (${l.length}): ${l.slice(0, 40).join(', ')}`);
