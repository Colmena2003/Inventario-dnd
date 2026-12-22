// [5.5e] Los planos de Replicate Magic Item del artífice («choose four plans to learn from the Magic Item Plans table»). El
// compendio solo los trae como tablas dentro del texto del rasgo: aquí se leen, se buscan sus fichas entre los objetos
// mágicos y salen como una elección de clase más, con lo que el creador y la subida de nivel los piden. Puro.
//
// Cuatro líneas de las tablas no son un objeto sino una familia («Common magic item that isn't a Potion, a Scroll, or
// cursed»): se abren en todos los que hay de esa rareza en los libros.

import type { EleccionClase, EntradaClase, EntradaObjeto, OpcionClase } from './compendio';

const CLASE = 'clase:artificer-2024', ARMERO = 'subclase:artificer-armorer-2024-efa', RASGO = 'Replicate Magic Item';
const RAREZA: Record<string, string> = { Common: 'común', Uncommon: 'poco común', Rare: 'raro' };

/** «Armor, +2» y «Shield +1» son «+2 Armor» y «+1 Shield» en la lista de objetos. */
const comoFicha = (n: string) => { const m = /^(.+?),? \+(\d)$/.exec(n); return m ? `+${m[2]} ${m[1]}` : n; };
/** «You can remove the curse…» no es un objeto maldito; «This armor is cursed» y «Curse.» sí. */
const maldito = (x: EntradaObjeto) => /\bis cursed\b|\bCurse\./.test(x.descripcion);

function fichasDe(linea: string, magicos: EntradaObjeto[]): EntradaObjeto[] {
  const familia = /^(Common|Uncommon|Rare) (magic item|Wondrous Item) that isn't/i.exec(linea);
  if (familia) {
    const soloMaravillosos = /wondrous/i.test(familia[2]);
    return magicos.filter((x) => x.objeto.rareza === RAREZA[familia[1]] && !maldito(x) && (soloMaravillosos ? x.grupo === 'Objeto maravilloso' : x.grupo !== 'Poción' && x.grupo !== 'Pergamino'));
  }
  if (linea === 'Armor of Resistance') return magicos.filter((x) => /^Armor of \w+ Resistance$/.test(x.nombre));
  const n = comoFicha(linea).toLowerCase();
  return magicos.filter((x) => x.nombre.toLowerCase() === n);
}

/** Los planos que puede aprender, cada uno con el nivel de artífice que pide. */
function planosDe(clase: EntradaClase, magicos: EntradaObjeto[]): { o: OpcionClase; x: EntradaObjeto }[] {
  const texto = clase.rasgos?.find((r) => r.nombre === RASGO)?.descripcion ?? '';
  const planos = new Map<string, { o: OpcionClase; x: EntradaObjeto }>();
  let nivel = 0;
  for (const l of texto.split('\n')) {
    const titulo = /^Magic Item Plans \(Artificer Level (\d+)\+\)/.exec(l);
    if (titulo) { nivel = Number(titulo[1]); continue; }
    const fila = nivel ? /^(.+?)\*? \| /.exec(l) : null;
    if (!fila || fila[1] === 'Magic Item Plan') continue;
    for (const x of fichasDe(fila[1], magicos)) {
      // El mismo objeto sale en varios libros con el mismo nombre: un solo plano
      if (planos.has(x.nombre)) continue;
      planos.set(x.nombre, {
        x,
        o: {
          nombre: x.nombre, descripcion: x.descripcion, nivel, fuente: x.fuente ?? '', ...(x.libro ? { libro: x.libro } : {}), ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : { objeto: x.objeto.icono }),
          // A la ficha va el plano, no el objeto: con el texto del objeto, sus poderes saldrían en la barra sin haberlo creado
          enFicha: `Plano de objeto mágico (${RASGO}). Sabes crear ${x.nombre}: al terminar un descanso largo, con herramientas de manitas en la mano.${x.objeto.requiereSintonizacion ? ' El objeto pide sintonizarse.' : ''}`,
        },
      });
    }
  }
  return [...planos.values()].sort((a, b) => a.o.nivel! - b.o.nivel! || a.o.nombre.localeCompare(b.o.nombre, 'en'));
}

/** La clase con sus planos como elección; cualquier otra, o sin la lista de objetos mágicos, tal cual. */
export function conPlanos(clase: EntradaClase, magicos: EntradaObjeto[]): EntradaClase {
  if (clase.id !== CLASE || !magicos.length) return clase;
  const planos = planosDe(clase, magicos);
  const columna = clase.columnas?.indexOf('Planos') ?? -1;
  const porNivel: Record<number, number> = {};
  let antes = 0;
  for (const f of clase.tabla ?? []) {
    const n = Number(f.valores[columna]) || 0;
    if (n !== antes) porNivel[f.nivel] = n;
    antes = n;
  }
  const eleccion: EleccionClase = { nombre: RASGO, tipo: ['plano'], porNivel, opciones: planos.map((p) => p.o) };
  // «You learn an additional plan for your Replicate Magic Item feature, and it must be in the Armor category»
  const armadura: EleccionClase = { nombre: 'Armor Replication', tipo: ['plano-armadura'], porNivel: { 9: 1 }, opciones: planos.filter((p) => /^(Armadura|Escudo)/.test(p.x.grupo ?? '')).map((p) => p.o) };
  return {
    ...clase, elecciones: [eleccion, ...(clase.elecciones ?? [])],
    subclases: clase.subclases?.map((s) => (s.id === ARMERO ? { ...s, elecciones: [...(s.elecciones ?? []), armadura] } : s)),
  };
}
