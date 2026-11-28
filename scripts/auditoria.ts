// Informe de lo que el compendio aún deja en texto (src/domain/auditoriaCompendio.ts).
//   npx tsx scripts/auditoria.ts               → resumen por tipo y novedades respecto a los pendientes conocidos
//   npx tsx scripts/auditoria.ts --actualizar  → reescribe la lista de pendientes y docs/creador/PENDIENTE-AUTOMATIZAR.md
// Úsalo antes y después de tocar el importador, el creador o las reglas: lo nuevo no puede quedarse sin automatizar.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { esDeCombate, huecosDeAutomatizacion, type Hueco, type TipoHueco } from '../src/domain/auditoriaCompendio';
import type { EntradaCompendio } from '../src/domain/compendio';

const RAIZ = join(import.meta.dirname, '..');
const leer = (f: string) => JSON.parse(readFileSync(join(RAIZ, 'src', 'data', 'compendio', `${f}.json`), 'utf8')) as EntradaCompendio[];
// Los conjuros, para saber si un «siempre preparado» nombra conjuros que la app encuentra
const lista = ['clases', 'dotes', 'opciones', 'razas', 'trasfondos', 'hechizos'].flatMap(leer);
const huecos = huecosDeAutomatizacion(lista);
const RUTA_PENDIENTES = join(RAIZ, 'src', 'domain', 'auditoriaCompendio.pendientes.json');
const conocidos = new Set(JSON.parse(readFileSync(RUTA_PENDIENTES, 'utf8')) as string[]);

const TITULO: Record<TipoHueco, string> = {
  'añadir-a-mano': 'Notas que mandan añadir algo a mano (no debe haber ninguna)',
  'nota-a-elegir': 'Notas «a elegir» que el creador no pide',
  'rasgo-con-eleccion': 'Rasgos de clase o subclase que piden elegir sin menú',
  'solo-texto': 'Razas, dotes y opciones que la app no aplica',
  'siempre-preparado': 'Rasgos con conjuros siempre preparados que no llegan a la ficha',
  'sin-mecanica': 'Rasgos de subclase con un arma o una pasiva que la app aún no aplica',
};

const nuevos = huecos.filter((h) => !conocidos.has(h.clave));
const resueltos = [...conocidos].filter((c) => !huecos.some((h) => h.clave === c));
console.log(`Huecos de automatización: ${huecos.length}`);
for (const t of Object.keys(TITULO) as TipoHueco[]) console.log(`  ${TITULO[t]}: ${huecos.filter((h) => h.tipo === t).length}`);
console.log(`  De ellos, afectan al combate: ${huecos.filter(esDeCombate).length}`);
console.log(`Nuevos respecto a los pendientes: ${nuevos.length}`);
for (const h of nuevos) console.log(`  + ${h.donde}: ${h.detalle}`);
console.log(`Resueltos (ya no aparecen): ${resueltos.length}`);
for (const c of resueltos) console.log(`  - ${c}`);

if (process.argv.includes('--actualizar')) {
  writeFileSync(RUTA_PENDIENTES, `${JSON.stringify(huecos.map((h) => h.clave), null, 1)}\n`);
  // El informe legible, agrupado por tipo y por lo que se repite (la misma nota en muchas razas es un solo trabajo)
  const lineas = ['# Pendiente de automatizar', '', '> Generado por `npx tsx scripts/auditoria.ts --actualizar`. No editar a mano.', '> Cada bloque es trabajo para el creador: convertir la nota o el texto en una elección con su menú y su efecto en la ficha.',
    '> Primero va lo que afecta al combate (A2.12 de docs/vtt/ANALISIS.md: salvaciones, daño, ataques, reacciones, CA, PV, resistencias); después, lo demás (idiomas, tamaño, herramientas…).', ''];
  const seccion = (titulo: string, lista: Hueco[]) => {
    for (const t of Object.keys(TITULO) as TipoHueco[]) {
      const de = lista.filter((h) => h.tipo === t);
      if (!de.length) continue;
      lineas.push(`### ${TITULO[t]} (${de.length})`, '');
      const grupos = new Map<string, Hueco[]>();
      for (const h of de) { const k = t === 'rasgo-con-eleccion' || t === 'solo-texto' ? h.donde : h.detalle.replace(/\d+/g, 'N').replace(/:.*$/, ''); grupos.set(k, [...(grupos.get(k) ?? []), h]); }
      for (const [k, l] of [...grupos.entries()].sort((a, b) => b[1].length - a[1].length)) {
        lineas.push(t === 'rasgo-con-eleccion' || t === 'solo-texto' ? `- [ ] **${k}** [${l[0].version}] — ${l[0].detalle}` : `- [ ] **${k}** (${l.length}): ${l.map((h) => h.donde.replace(/ \(\w+\)$/, '')).slice(0, 12).join(', ')}${l.length > 12 ? '…' : ''}`);
      }
      lineas.push('');
    }
    void titulo;
  };
  const combate = huecos.filter(esDeCombate);
  lineas.push(`## Primero: lo que afecta al combate (${combate.length})`, '');
  seccion('combate', combate);
  lineas.push(`## Después: lo demás (${huecos.length - combate.length})`, '');
  seccion('resto', huecos.filter((h) => !esDeCombate(h)));
  writeFileSync(join(RAIZ, 'docs', 'creador', 'PENDIENTE-AUTOMATIZAR.md'), `${lineas.join('\n')}\n`);
  console.log('\nPendientes y docs/creador/PENDIENTE-AUTOMATIZAR.md actualizados.');
}
