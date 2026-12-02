// Genera src/domain/idiomasOrigen.ts: los idiomas fijos y a elegir de cada raza y cada trasfondo de 2014, leídos del
// compendio (el rasgo «Languages.» del texto de la raza y el campo `idiomas` del trasfondo). No necesita 5etools.
//   npx tsx scripts/idiomas-origen.ts
// Las de 2024 no hacen falta: la especie no da idiomas y el trasfondo tampoco (domain/idiomas.ts).
import { readFileSync, writeFileSync } from 'node:fs';
import { idiomaDeIngles } from '../src/domain/idiomas';
import type { IdiomasOrigen } from '../src/domain/idiomasOrigen';

const RAIZ = new URL('../', import.meta.url);
const leer = (f: string) => JSON.parse(readFileSync(new URL(`src/data/compendio/${f}`, RAIZ), 'utf8')) as Record<string, unknown>[];
const NUM: Record<string, number> = { one: 1, two: 2, three: 3 };

/** «Common, Elvish, and one extra language of your choice» → Común, Élfico y 1 a elegir. */
function deFrase(frase: string): IdiomasOrigen {
  const fijos = new Set<string>();
  let elige = 0;
  const choice = frase.match(/your choice of ([A-Za-z' ]+?) or ([A-Za-z' ]+?)[.,]/i);
  if (choice) elige += 1;
  for (const m of frase.matchAll(/\b(one|two|three) (?:extra|other|additional) languages?\b/gi)) elige += NUM[m[1].toLowerCase()];
  const sinEleccion = choice ? frase.replace(choice[0], '') : frase;
  for (const w of sinEleccion.matchAll(/\b([A-Z][a-z]+(?: Speech| Sign Language)?)\b/g)) {
    const es = idiomaDeIngles(w[1]);
    if (es) fijos.add(es);
  }
  return { fijos: [...fijos], ...(elige ? { elige } : {}) };
}

function sumar(a: IdiomasOrigen | undefined, b: IdiomasOrigen): IdiomasOrigen {
  if (!a) return b;
  const elige = (a.elige ?? 0) + (b.elige ?? 0);
  return { fijos: [...new Set([...a.fijos, ...b.fijos])], ...(elige ? { elige } : {}) };
}

const razas: Record<string, IdiomasOrigen> = {};
for (const x of leer('razas.json')) {
  if (x.version !== '2014') continue;
  const texto = String(x.descripcion ?? '');
  let r: IdiomasOrigen | undefined;
  for (const m of texto.matchAll(/(?:^|\n)(?:Languages?|Extra Language)\. ([^\n]*?)(?=\n|$)/g)) r = sumar(r, deFrase(m[1].split(/(?<=\.)\s/)[0]));
  if (r) razas[`2014|${x.nombre}`] = sumar(razas[`2014|${x.nombre}`], r);
}

const trasfondos: Record<string, IdiomasOrigen> = {};
for (const x of leer('trasfondos.json')) {
  if (x.version !== '2014' || !Array.isArray(x.idiomas)) continue;
  let r: IdiomasOrigen = { fijos: [] };
  for (const t of x.idiomas as string[]) {
    const n = t.match(/^(\d+)?\s*estándar a elegir$/i);
    if (n) r = sumar(r, { fijos: [], elige: Number(n[1] ?? 1) });
    else if (/^uno de:/i.test(t)) r = sumar(r, { fijos: [], elige: 1 });
    else { const es = idiomaDeIngles(t); if (es) r = sumar(r, { fijos: [es] }); }
  }
  if (r.fijos.length || r.elige) trasfondos[`2014|${x.nombre}`] = r;
}

const orden = (o: Record<string, IdiomasOrigen>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const salida = `// Generado por scripts/idiomas-origen.ts a partir del compendio. No editar a mano.
// Idiomas fijos y cuántos se eligen, por raza y trasfondo de 2014 («2014|<nombre en el compendio>»): domain/idiomas.ts.

export interface IdiomasOrigen { fijos: string[]; elige?: number }

export const IDIOMAS_RAZA: Record<string, IdiomasOrigen> = ${JSON.stringify(orden(razas), null, 1)};

export const IDIOMAS_TRASFONDO: Record<string, IdiomasOrigen> = ${JSON.stringify(orden(trasfondos), null, 1)};
`;
writeFileSync(new URL('src/domain/idiomasOrigen.ts', RAIZ), salida);
console.log(`Razas: ${Object.keys(razas).length} · trasfondos: ${Object.keys(trasfondos).length}`);
