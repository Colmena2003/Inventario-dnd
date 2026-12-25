// Genera src/data/compendio/equipoInicial.json: el equipo inicial de cada clase y trasfondo (2014 y 2024) con sus
// elecciones, leído de `startingEquipment` en los datos de 5etools (fuentes/5etools, que no se sube al repositorio).
// No toca el importador del resto del compendio: es un archivo aparte, así que se puede regenerar sin pisar nada curado.
// Uso: node scripts/5etools/equipoInicial.cjs && npx tsx scripts/equipoTrasfondos.ts && npx tsx scripts/equipoClases.ts
// (reescribe el archivo entero; el segundo añade los trasfondos de los demás libros, que lee de su texto, y el tercero, el artífice y el oro del monje)
//
// Formato por entrada (id de la clase o del trasfondo del compendio):
//   { fijo: Item[], grupos: { opciones: { clave, items: Item[] }[] }[], oroAlternativo?: { dados, multiplicador } }
// Item: { tipo: 'obj', id, nombre, n } (objeto del compendio) | { tipo: 'cat', categoria, n } (cualquiera de una categoría:
//   «un arma marcial») | { tipo: 'txt', texto, n } (cosa sin ficha: «insignia de rango») | { tipo: 'oro', pc } (piezas de cobre)

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..');
const FUENTE = path.join(RAIZ, 'fuentes', '5etools', 'data');
const COMP = path.join(RAIZ, 'src', 'data', 'compendio');
const leer = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const VERSION = { PHB: '2014', XPHB: '2024' };
const objetos = leer(path.join(COMP, 'objetos.json'));
const clases = leer(path.join(COMP, 'clases.json'));
const trasfondos = leer(path.join(COMP, 'trasfondos.json'));

const clave = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const porNombre = new Map(objetos.map((o) => [`${o.version}|${clave(o.nombre)}`, o]));
const sinResolver = new Set();

/** «chain mail|phb» → el objeto del compendio de esa edición. */
function objeto(ref, version) {
  const nombre = clave(ref.split('|')[0]);
  return porNombre.get(`${version}|${nombre}`) ?? porNombre.get(`${version}|${nombre.replace(/s$/, '')}`) ?? null;
}

function item(x, version) {
  if (typeof x === 'string') x = { item: x };
  const n = x.quantity ?? 1;
  if (x.value !== undefined) return { tipo: 'oro', pc: x.value };
  // [XPHB] El monje: «Artisan's Tools or Musical Instrument chosen for the tool proficiency above»
  if (x.equipmentTypes) return { tipo: 'cat', categoria: 'artesanoOInstrumento', n };
  if (x.equipmentType) return { tipo: 'cat', categoria: x.equipmentType, n };
  if (x.special) return { tipo: 'txt', texto: x.special, n };
  if (x.item) {
    const o = objeto(x.item, version);
    if (o) return { tipo: 'obj', id: o.id, nombre: o.nombre, n };
    sinResolver.add(`${version} ${x.item}`);
    return { tipo: 'txt', texto: x.displayName ?? x.item.split('|')[0], n };
  }
  return null;
}

// «Pouch» con «containsValue»: la bolsa y, aparte, el dinero que lleva dentro (el Sage de 2014 trae 10 po)
const lista = (l, version) => (l ?? []).flatMap((x) => [item(x, version), typeof x === 'object' && x.containsValue ? { tipo: 'oro', pc: x.containsValue } : null]).filter(Boolean);

/** El `startingEquipment` de 5etools → fijo + grupos de elección. */
function convertir(se, version) {
  const bloques = Array.isArray(se) ? se : se.defaultData ?? [];
  const r = { fijo: [], grupos: [] };
  for (const b of bloques) {
    const claves = Object.keys(b);
    if (claves.length === 1 && claves[0] === '_') { r.fijo.push(...lista(b._, version)); continue; }
    r.grupos.push({ opciones: claves.filter((k) => k !== '_').map((k) => ({ clave: k.toUpperCase(), items: lista(b[k], version) })) });
    if (b._) r.fijo.push(...lista(b._, version));
  }
  return r;
}

const salida = {};

// Clases
for (const f of fs.readdirSync(path.join(FUENTE, 'class')).filter((n) => /^class-.*\.json$/.test(n))) {
  for (const c of leer(path.join(FUENTE, 'class', f)).class ?? []) {
    const version = VERSION[c.source];
    if (!version || !c.startingEquipment) continue;
    const mia = clases.find((x) => x.version === version && x.ingles === c.name);
    if (!mia) { console.warn('Clase sin ficha:', c.name, version); continue; }
    const e = convertir(c.startingEquipment, version);
    const alt = /(\d+d\d+)\s*[×x]\s*(\d+)/i.exec(c.startingEquipment.goldAlternative ?? '');
    if (alt) e.oroAlternativo = { dados: alt[1], multiplicador: Number(alt[2]) };
    salida[mia.id] = e;
  }
}

// Trasfondos
for (const b of leer(path.join(FUENTE, 'backgrounds.json')).background ?? []) {
  const version = VERSION[b.source];
  if (!version || !b.startingEquipment) continue;
  const mia = trasfondos.find((x) => x.version === version && clave(x.nombre) === clave(b.name));
  if (!mia) continue;
  salida[mia.id] = convertir(b.startingEquipment, version);
}

fs.writeFileSync(path.join(COMP, 'equipoInicial.json'), JSON.stringify(salida));
console.log(`${Object.keys(salida).length} entradas con equipo inicial`);
console.log(`Sin ficha en el compendio (quedan como texto): ${[...sinResolver].sort().join(' · ')}`);
