// Informe de lo que el compendio aún deja en texto (src/domain/auditoriaCompendio.ts).
//   npx tsx scripts/auditoria.ts               → resumen por tipo y novedades respecto a los pendientes conocidos
//   npx tsx scripts/auditoria.ts --actualizar  → reescribe la lista de pendientes y docs/creador/PENDIENTE-AUTOMATIZAR.md
// Úsalo antes y después de tocar el importador, el creador o las reglas: lo nuevo no puede quedarse sin automatizar.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { esDeCombate, esHueco, huecosDeAutomatizacion, type Hueco, type TipoHueco } from '../src/domain/auditoriaCompendio';
import type { EntradaCompendio } from '../src/domain/compendio';

const RAIZ = join(import.meta.dirname, '..');
const leer = (f: string) => JSON.parse(readFileSync(join(RAIZ, 'src', 'data', 'compendio', `${f}.json`), 'utf8')) as EntradaCompendio[];
// Los conjuros, para saber si un «siempre preparado» nombra conjuros que la app encuentra
const lista = ['clases', 'dotes', 'opciones', 'razas', 'trasfondos', 'hechizos'].flatMap(leer);
// Lo que se elige en la mesa al usarlo (a quién afecta) va aparte: no cuenta como hueco, pero se sigue vigilando
const todos = huecosDeAutomatizacion(lista);
const huecos = todos.filter(esHueco);
const alUsar = todos.filter((h) => !esHueco(h));
const RUTA_PENDIENTES = join(RAIZ, 'src', 'domain', 'auditoriaCompendio.pendientes.json');
const conocidos = new Set(JSON.parse(readFileSync(RUTA_PENDIENTES, 'utf8')) as string[]);

const TITULO: Record<TipoHueco, string> = {
  'añadir-a-mano': 'Notas que mandan añadir algo a mano (no debe haber ninguna)',
  'nota-a-elegir': 'Notas «a elegir» que el creador no pide',
  'rasgo-con-eleccion': 'Rasgos de clase o subclase que piden elegir sin menú',
  'solo-texto': 'Razas, dotes y opciones que la app no aplica',
  'siempre-preparado': 'Rasgos con conjuros siempre preparados que no llegan a la ficha',
  'sin-mecanica': 'Rasgos de subclase con un arma o una pasiva que la app aún no aplica',
  'escala-raza': 'Razas con usos o dados que suben con el nivel y la app deja en los del nivel 1',
  'objetivos-al-usar': 'Rasgos que se eligen al usarlos: a quién afectan o qué opción (se decide en la mesa)',
};

const nuevos = todos.filter((h) => !conocidos.has(h.clave));
const resueltos = [...conocidos].filter((c) => !todos.some((h) => h.clave === c));
console.log(`Huecos de automatización: ${huecos.length}`);
for (const t of Object.keys(TITULO) as TipoHueco[]) if (t !== 'objetivos-al-usar') console.log(`  ${TITULO[t]}: ${huecos.filter((h) => h.tipo === t).length}`);
console.log(`  De ellos, afectan al combate: ${huecos.filter(esDeCombate).length}`);
console.log(`Aparte, no cuentan: ${TITULO['objetivos-al-usar'].toLowerCase()}: ${alUsar.length}`);
console.log(`Nuevos respecto a los pendientes: ${nuevos.length}`);
for (const h of nuevos) console.log(`  + ${h.donde}: ${h.detalle}`);
console.log(`Resueltos (ya no aparecen): ${resueltos.length}`);
for (const c of resueltos) console.log(`  - ${c}`);

if (process.argv.includes('--actualizar')) {
  writeFileSync(RUTA_PENDIENTES, `${JSON.stringify(todos.map((h) => h.clave), null, 1)}\n`);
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
  // Aparte: no son huecos (no hay nada que elegir al crear), pero se apuntan para no perderlos de vista
  lineas.push(`## Aparte: se eligen en la mesa al usarlos (${alUsar.length})`, '',
    '> No cuentan como huecos (decidido el 2026-11-30 y el 2026-12-02): el rasgo pide elegir a quién afecta o qué opción usar en el momento (o al descansar), y eso se decide en la mesa (A2.8; ELIGE_AL_USAR en auditoriaCompendio.ts).', '');
  for (const h of alUsar) lineas.push(`- **${h.donde}** [${h.version}] — ${h.detalle}`);
  lineas.push('');
  writeFileSync(join(RAIZ, 'docs', 'creador', 'PENDIENTE-AUTOMATIZAR.md'), `${lineas.join('\n')}\n`);
  console.log('\nPendientes y docs/creador/PENDIENTE-AUTOMATIZAR.md actualizados.');
}
