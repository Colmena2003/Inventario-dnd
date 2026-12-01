// C-3: la maestría con armas de 2024 (Weapon Mastery) como elección de clase, con un menú de cartas al crear y al subir
// de nivel. Cada carta es un tipo de arma con su propiedad de maestría («Longsword (Sap)»). Reglas (PHB 2024, rasgo
// Weapon Mastery de cada clase):
//   · Bárbaro: armas sencillas o marciales CUERPO A CUERPO; cuántas, la columna «Maestrías» (2, 3 a nivel 4, 4 a nivel 10).
//   · Guerrero: armas sencillas o marciales; cuántas, la columna «Maestrías» (3, 4, 5 y 6 a nivel 4, 10 y 16).
//   · Paladín, Explorador y Pícaro: 2, de armas con las que tengan competencia (el pícaro: sencillas y marciales con
//     Finesse o Light).
// Lo usa el importador (importar-5etools.ts) y, sin fuentes/5etools a mano, `npx tsx scripts/5etools/maestrias.ts`
// pone la elección en src/data/compendio/clases.json leyendo las armas de objetos.json.

import type { EleccionClase, EntradaClase, EntradaObjeto, OpcionClase } from '../../src/domain/compendio';

/** Las clases de 2024 con Weapon Mastery y qué armas admite cada una. */
const CLASES: Record<string, (a: EntradaObjeto) => boolean> = {
  'clase:barbarian-2024': (a) => a.grupo === 'Arma cuerpo a cuerpo',
  'clase:fighter-2024': () => true,
  'clase:paladin-2024': () => true,
  'clase:ranger-2024': () => true,
  'clase:rogue-2024': (a) => a.objeto.tipoArma === 'sencilla' || (a.objeto.propiedades ?? []).some((p) => p === 'sutil' || p === 'ligera'),
};

export const NOMBRE_ELECCION = 'Weapon Mastery';
export const TIPO_MAESTRIA = 'maestria';

/** Las armas de 2024 que tienen maestría (sin los canalizadores, que no son tipos de arma). */
export const armasConMaestria = (objetos: EntradaObjeto[]) =>
  objetos.filter((x) => x.version === '2024' && x.maestria && x.objeto.tipoArma).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en'));

/** Cuántas maestrías tiene en cada nivel en que cambia: la columna «Maestrías» de la tabla, o 2 desde el nivel 1. */
function porNivelDe(c: EntradaClase): Record<number, number> {
  const col = (c.columnas ?? []).indexOf('Maestrías');
  if (col < 0) return { 1: 2 };
  const r: Record<number, number> = {};
  let antes = 0;
  for (const f of c.tabla ?? []) {
    const n = Number(f.valores[col]);
    if (n && n !== antes) { r[f.nivel] = n; antes = n; }
  }
  return r;
}

/** La elección de maestrías de una clase, o null si la clase no la tiene. */
export function eleccionMaestrias(c: EntradaClase, objetos: EntradaObjeto[]): EleccionClase | null {
  const admite = CLASES[c.id];
  if (!admite) return null;
  const opciones: OpcionClase[] = armasConMaestria(objetos).filter(admite).map((a) => ({
    nombre: `${a.nombre} (${a.maestria!.nombre})`,
    descripcion: `Weapon Mastery: ${a.nombre}. ${a.maestria!.nombre}. ${a.maestria!.descripcion}`,
    arma: a.nombre,
    fuente: a.fuente,
    ...(a.libro ? { libro: a.libro } : {}),
  }));
  return { nombre: NOMBRE_ELECCION, tipo: [TIPO_MAESTRIA], porNivel: porNivelDe(c), opciones };
}

/** Pone (o cambia) la elección de maestrías en la clase. Devuelve si ha cambiado algo. */
export function conMaestrias(c: EntradaClase, objetos: EntradaObjeto[]): boolean {
  const el = eleccionMaestrias(c, objetos);
  if (!el) return false;
  const otras = (c.elecciones ?? []).filter((e) => !e.tipo.includes(TIPO_MAESTRIA));
  const nuevas = [el, ...otras];
  if (JSON.stringify(nuevas) === JSON.stringify(c.elecciones)) return false;
  c.elecciones = nuevas;
  return true;
}

// Sin 5etools: parchea clases.json con las armas de objetos.json
const { pathToFileURL } = await import('node:url');
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  const ruta = new URL('../../src/data/compendio/clases.json', import.meta.url);
  const texto = readFileSync(ruta, 'utf8');
  const clases = JSON.parse(texto) as EntradaClase[];
  const objetos = JSON.parse(readFileSync(new URL('../../src/data/compendio/objetos.json', import.meta.url), 'utf8')) as EntradaObjeto[];
  const cambiadas = clases.filter((c) => conMaestrias(c, objetos));
  writeFileSync(ruta, JSON.stringify(clases) + texto.slice(texto.trimEnd().length));
  for (const c of clases.filter((x) => CLASES[x.id])) {
    const el = c.elecciones!.find((e) => e.tipo.includes(TIPO_MAESTRIA))!;
    console.log(`  ${c.nombre}: ${el.opciones!.length} armas · ${JSON.stringify(el.porNivel)}`);
  }
  console.log(`${cambiadas.length} clases con la elección de maestrías`);
}
