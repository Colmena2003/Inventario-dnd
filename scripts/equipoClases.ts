// Completa src/data/compendio/equipoInicial.json con lo que scripts/5etools/equipoInicial.cjs no saca de las clases: el
// artífice, que no es de los Manuales del Jugador. Se puede lanzar las veces que haga falta.
// Uso: npx tsx scripts/equipoClases.ts

import { readFileSync, writeFileSync } from 'node:fs';
import type { DatosEquipo, ItemEq } from '../src/domain/equipoInicial';

const COMP = 'src/data/compendio';
const objetos = JSON.parse(readFileSync(`${COMP}/objetos.json`, 'utf8')) as { id: string; nombre: string }[];
const datos = JSON.parse(readFileSync(`${COMP}/equipoInicial.json`, 'utf8')) as Record<string, DatosEquipo>;

const obj = (id: string, n = 1): ItemEq => {
  const o = objetos.find((x) => x.id === `objeto:${id}`);
  if (!o) throw new Error(`No está en el compendio: ${id}`);
  return { tipo: 'obj', id: o.id, nombre: o.nombre, n };
};

// [TCE] «any two simple weapons of your choice · a light crossbow and 20 bolts · (a) studded leather armor or (b) scale mail ·
// thieves' tools and a dungeoneer's pack» (clases.json, `equipo`). El oro, 5d4 × 10
datos['clase:artificer'] = {
  fijo: [{ tipo: 'cat', categoria: 'weaponSimple', n: 2 }, obj('light-crossbow'), obj('crossbow-bolts-20'), obj('thieves-tools'), obj('dungeoneer-s-pack')],
  grupos: [{ opciones: [{ clave: 'A', items: [obj('studded-leather-armor')] }, { clave: 'B', items: [obj('scale-mail')] }] }],
  oroAlternativo: { dados: '5d4', multiplicador: 10 },
};
// [EFA] El compendio no trae su texto. Cotejado con 5etools (class-artificer.json) el 2026-12-25
datos['clase:artificer-2024'] = {
  fijo: [],
  grupos: [{ opciones: [
    { clave: 'A', items: [obj('studded-leather-armor-2024'), obj('dagger-2024'), obj('thieves-tools-2024'), obj('tinker-s-tools-2024'), obj('dungeoneer-s-pack-2024'), { tipo: 'oro', pc: 1600 }] },
    { clave: 'B', items: [{ tipo: 'oro', pc: 15000 }] },
  ] }],
};
// [PHB] El monje es el único que tira sin multiplicar: 5d4 PO
datos['clase:monk'].oroAlternativo = { dados: '5d4', multiplicador: 1 };

// [XPHB] «Spear, 5 Daggers, Artisan's Tools or Musical Instrument chosen for the tool proficiency above, Explorer's Pack, and 11 GP»
const monje = datos['clase:monk-2024'].grupos[0].opciones[0].items;
if (!monje.some((x) => x.tipo === 'cat')) monje.splice(2, 0, { tipo: 'cat', categoria: 'artesanoOInstrumento', n: 1 });

writeFileSync(`${COMP}/equipoInicial.json`, JSON.stringify(datos));
console.log('Artífice (2014 y 2024) y monje, al día');
