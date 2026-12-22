// Las instrucciones para agentes (AGENTS.md, CLAUDE.md, .claude/, la arquitectura y la hoja de ruta) nombran archivos,
// funciones y órdenes de verdad, y el índice de módulos está completo. Si falla, corrige el documento en el mismo cambio.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const FUERA = new Set(['node_modules', 'dist', '.git', '.e2e-dist', 'fuentes', 'test-results']);
const recorrer = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  if (FUERA.has(n)) return [];
  const ruta = dir === '.' ? n : `${dir}/${n}`;
  return statSync(ruta).isDirectory() ? [ruta, ...recorrer(ruta)] : [ruta];
});
const rutas = recorrer('.');
const nombres = new Set(rutas.map((r) => basename(r)));

const INSTRUCCIONES = ['AGENTS.md', 'CLAUDE.md', 'docs/ARQUITECTURA.md', 'docs/HOJA-DE-RUTA.md', ...rutas.filter((r) => /^\.claude\/.*\.md$/.test(r))];
const leer = (r: string) => readFileSync(r, 'utf8');
const entreComillas = (texto: string) => [...texto.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);

// Lo que no está en git, es de otra herramienta o es un ejemplo de nombre
const NO_ESTA = new Set(['.env.local', '.env', 'fuentes/5etools/', 'fuentes/iconos/hojas/', '/opt/pw-browsers/chromium', 'list_migrations', 'e_x']);
const esEjemplo = (x: string) => /AAAA|NN-|[<>*{}…]/.test(x);

describe('Las instrucciones dicen la verdad', () => {
  it('los archivos y carpetas que nombran existen', () => {
    const faltan = INSTRUCCIONES.flatMap((doc) => entreComillas(leer(doc))
      .filter((x) => !/\s/.test(x) && !NO_ESTA.has(x) && !esEjemplo(x) && (/\.(tsx?|md|css|json|sql|html)$/.test(x) || /^[\w.-]+\/[\w./-]*$/.test(x)))
      .filter((x) => !existsSync(x) && !nombres.has(basename(x.replace(/\/$/, ''))) && !['.ts', '.tsx'].some((ext) => nombres.has(basename(x) + ext)))
      .map((x) => `${doc}: ${x}`));
    expect(faltan).toEqual([]);
  });

  it('las funciones, tablas y componentes que nombran están en el código', () => {
    const codigo = rutas.filter((r) => /^(src|scripts|supabase|e2e)\/.*\.(tsx?|sql|css)$/.test(r) && r !== 'src/instrucciones.test.ts').map(leer).join('\n') + leer('package.json') + leer('.claude/launch.json');
    const palabras = new Set(codigo.match(/[A-Za-zÀ-ÿ_][\wÀ-ÿ]*/g));
    const faltan = INSTRUCCIONES.flatMap((doc) => entreComillas(leer(doc))
      .map((x) => x.replace(/\(.*\)$/, ''))
      .filter((x) => /^[A-Za-z_]\w*$/.test(x) && !NO_ESTA.has(x) && !palabras.has(x) && !nombres.has(x) && !nombres.has(`${x}.ts`) && !nombres.has(`${x}.tsx`))
      .map((x) => `${doc}: ${x}`));
    expect(faltan).toEqual([]);
  });

  it('las órdenes npm run existen', () => {
    const { scripts } = JSON.parse(leer('package.json')) as { scripts: Record<string, string> };
    const faltan = INSTRUCCIONES.flatMap((doc) => [...leer(doc).matchAll(/npm run ([\w:-]+)/g)].filter((m) => !scripts[m[1]]).map((m) => `${doc}: ${m[1]}`));
    expect(faltan).toEqual([]);
  });

  it('todos los módulos de src/domain están en el índice de docs/ARQUITECTURA.md §2', () => {
    const doc = leer('docs/ARQUITECTURA.md');
    const citados = entreComillas(doc.slice(doc.indexOf('## 2.'), doc.indexOf('## 3.')));
    const grupos = citados.filter((x) => /^\w+\*$/.test(x)).map((x) => x.slice(0, -1));
    const sin = readdirSync(join('src', 'domain')).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => f.slice(0, -3))
      .filter((m) => !citados.includes(m) && !grupos.some((g) => m.startsWith(g)));
    expect(sin).toEqual([]);
  });

  it('AGENTS.md no pasa de 200 líneas y CLAUDE.md solo lo importa', () => {
    expect(leer('AGENTS.md').split('\n').length).toBeLessThanOrEqual(200);
    expect(leer('CLAUDE.md')).toMatch(/^@AGENTS\.md$/m);
  });
});
