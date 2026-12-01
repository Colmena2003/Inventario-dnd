// Foto de una campaña antes de pasarla a tablas (C-1, A1.5 fase 3), para comprobar después que todo sigue igual.
//   npx tsx scripts/foto-campana.ts --foto <carpeta> copia1.json [copia2.json …]
//     Escribe en <carpeta> un «foto-<código>.md» por campaña, legible: cada personaje con su nivel, PV,
//     características, monedas, conjuros, rasgos e inventario (con lo que hay dentro de cada bolsa), y el alijo.
//   npx tsx scripts/foto-campana.ts --comparar antes.json despues.json
//     Compara las dos, objeto a objeto (todas las colecciones, no solo lo que sale en el .md), y dice qué falta o
//     cambia. «despues» puede ser otra copia descargada o el JSON de `select public.estado_de_tablas('<código>')`.
// OJO: las copias y las fotos llevan datos de los jugadores. Van FUERA del repositorio (es público) y se borran al
// acabar la comprobación.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { leerCopia } from '../src/domain/copia';
import { migrar } from '../src/domain/objetos';
import type { Estado, Objeto, Personaje } from '../src/domain/tipos';
import { compararEstados } from './comparar-estados';

function leer(f: string): Estado {
  const r = leerCopia(readFileSync(f, 'utf8'));
  if (!r.ok) throw new Error(`${f}: ${r.motivo}`);
  // leerCopia le pone «(copia)» al nombre; para comparar, el original
  const crudo = JSON.parse(readFileSync(f, 'utf8'));
  const nombre = (crudo.estado ?? crudo).party?.nombre ?? r.estado.party.nombre;
  return migrar({ ...r.estado, party: { ...r.estado.party, nombre } });
}

const monedas = (m: Personaje['monedas'] | undefined) => m ? `${m.ppt} ppt · ${m.po} po · ${m.pe} pe · ${m.pp} pp · ${m.pc} pc` : '—';

function inventario(objs: Objeto[], todos: Objeto[], sangria = ''): string[] {
  return objs.flatMap((o) => {
    const marcas = [o.equipadoEn && 'equipado', o.sintonizado && 'sintonizado', o.privadaPara && 'bolsa privada', o.cargasMax != null && `cargas ${o.cargas ?? 0}/${o.cargasMax}`].filter(Boolean);
    const linea = `${sangria}- ${o.cantidad > 1 ? `${o.cantidad} × ` : ''}${o.nombre}${marcas.length ? ` (${marcas.join(', ')})` : ''} · \`${o.id}\``;
    const dentro = todos.filter((x) => x.dentroDe === o.id);
    return [linea, ...inventario(dentro, todos, `${sangria}  `)];
  });
}

function foto(e: Estado): string {
  const l: string[] = [];
  l.push(`# Foto de «${e.party.nombre}» (${e.party.id})`, '');
  l.push(`Hecha el ${new Date().toISOString().slice(0, 16).replace('T', ' ')}. Datos de los jugadores: no subir, borrar al acabar C-1.`, '');
  l.push('| Colección | Cuántos |', '|---|---|');
  for (const k of ['personajes', 'objetos', 'biblioteca', 'bestiario', 'instancias', 'documentos', 'registro', 'movimientos', 'peticiones'] as const) l.push(`| ${k} | ${(e[k] ?? []).length} |`);
  l.push('', `Tesoro común: ${monedas(e.party.tesoro)}`, '');
  const fuera = (o: Objeto) => !o.dentroDe;
  for (const p of e.personajes) {
    l.push(`## ${p.nombre} · \`${p.id}\``, '');
    l.push(`- ${p.raza}${p.trasfondo ? ` · ${p.trasfondo}` : ''} · edición ${p.edicion ?? 'de la campaña'}`);
    l.push(`- Clases: ${p.clases.map((c) => `${c.clase} ${c.nivel}${c.subclase ? ` (${c.subclase})` : ''}`).join(' / ')}${p.px != null ? ` · ${p.px} PX` : ''}`);
    l.push(`- PV ${p.pvActual}/${p.pvMax}${p.pvTemporales ? ` +${p.pvTemporales} temporales` : ''} · FUE ${p.fue} DES ${p.des} CON ${p.con} INT ${p.int} SAB ${p.sab} CAR ${p.car}`);
    l.push(`- Monedas: ${monedas(p.monedas)}`);
    if (p.condiciones.length || p.agotamiento) l.push(`- Condiciones: ${[...p.condiciones, p.agotamiento ? `agotamiento ${p.agotamiento}` : ''].filter(Boolean).join(', ')}`);
    if (p.espaciosUsados?.some(Boolean)) l.push(`- Espacios de conjuro gastados: ${p.espaciosUsados.join(' / ')}`);
    const hab = p.habilidades ?? [];
    const conjuros = hab.filter((h) => h.tipo === 'conjuro');
    const rasgos = hab.filter((h) => h.tipo !== 'conjuro');
    l.push(`- Conjuros (${conjuros.length}): ${conjuros.map((h) => h.nombre).join(', ') || '—'}`);
    l.push(`- Rasgos (${rasgos.length}): ${rasgos.map((h) => h.usosMax != null ? `${h.nombre} ${h.usos ?? 0}/${h.usosMax}` : h.nombre).join(', ') || '—'}`);
    const suyos = e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === p.id);
    l.push('', `Inventario (${suyos.length} objetos):`, '', ...inventario(suyos.filter(fuera), suyos), '');
  }
  const alijo = e.objetos.filter((o) => o.propietario.tipo === 'alijo');
  l.push(`## Alijo de la party (${alijo.length} objetos)`, '', ...inventario(alijo.filter(fuera), alijo), '');
  return l.join('\n');
}

const args = process.argv.slice(2);
if (args[0] === '--foto' && args.length >= 3) {
  const carpeta = resolve(args[1]);
  mkdirSync(carpeta, { recursive: true });
  for (const f of args.slice(2)) {
    const e = leer(f);
    const destino = join(carpeta, `foto-${e.party.id}.md`);
    writeFileSync(destino, foto(e));
    console.log(`${f} → ${destino} (${e.personajes.length} personajes, ${e.objetos.length} objetos)`);
  }
} else if (args[0] === '--comparar' && args.length === 3) {
  const { resumen, problemas } = compararEstados(leer(args[1]), leer(args[2]));
  for (const l of resumen) console.log(`  ${l}`);
  if (problemas.length) { console.log(`PROBLEMAS (${problemas.length}):\n - ${problemas.join('\n - ')}`); process.exitCode = 1; }
  else console.log('Nada perdido ni cambiado');
} else {
  console.log('Uso: npx tsx scripts/foto-campana.ts --foto <carpeta> copia.json […]\n     npx tsx scripts/foto-campana.ts --comparar antes.json despues.json');
  process.exitCode = 1;
}
