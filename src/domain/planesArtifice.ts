// Los objetos que replica el artífice en las dos ediciones: cada uno es una opción que se elige.
//
// [5e] Replicate Magic Item es una infusión que se puede aprender varias veces, cada vez con un objeto de sus tablas (por
// nivel de artífice) o uno común que no sea poción ni pergamino: en el menú de infusiones sale abierta, un objeto por carta.
//
// [5.5e] Los planos de Replicate Magic Item del artífice («choose four plans to learn from the Magic Item Plans table»). El
// compendio solo los trae como tablas dentro del texto del rasgo: aquí se leen, se buscan sus fichas entre los objetos
// mágicos y salen como una elección de clase más, con lo que el creador y la subida de nivel los piden. Puro.
//
// Cuatro líneas de las tablas no son un objeto sino una familia («Common magic item that isn't a Potion, a Scroll, or
// cursed»): se abren en todos los que hay de esa rareza en los libros.

import type { EleccionClase, EntradaClase, EntradaObjeto, OpcionClase } from './compendio';

/** La infusión de 2014 tal y como viene en el compendio, sin su objeto: la tienen así los personajes de antes. */
export const REPLICAR = 'opcion:replicate-magic-item-tce';
const CLASE_2014 = 'clase:artificer';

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

/** [5e] Una carta por objeto que puede replicar: los de las tablas de la infusión, desde su nivel, y los comunes. */
function replicasDe(infusion: OpcionClase, magicos: EntradaObjeto[]): OpcionClase[] {
  const r = new Map<string, OpcionClase>();
  const poner = (x: EntradaObjeto, nivel: number) => {
    // El mismo objeto sale en varios libros con el mismo nombre
    if (r.has(x.nombre)) return;
    r.set(x.nombre, {
      nombre: x.nombre, descripcion: x.descripcion, nivel, grupo: RASGO, fuente: x.fuente ?? '', ...(x.libro ? { libro: x.libro } : {}), ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : { objeto: x.objeto.icono }),
      enFicha: `Infusión (${RASGO}). Sabes replicar ${x.nombre}: al terminar un descanso largo tocas un objeto no mágico del mismo tipo y lo conviertes en él. Cuenta entre tus objetos infundidos.${x.objeto.requiereSintonizacion ? ' Pide sintonizarse.' : ''}`,
    });
  };
  let nivel = 0;
  for (const l of infusion.descripcion.split('\n')) {
    const titulo = /^Replicable Items \((\d+)\w+-Level Artificer\)/.exec(l);
    if (titulo) { nivel = Number(titulo[1]); continue; }
    // «Ventilating lungs (detailed in chapter 5) | Yes»
    const fila = nivel ? /^(.+?)(?: \(detailed[^)]*\))? \| (?:Yes|No)$/.exec(l) : null;
    if (fila) fichasDe(fila[1], magicos).forEach((x) => poner(x, nivel));
  }
  for (const x of magicos) if (x.objeto.rareza === RAREZA.Common && x.grupo !== 'Poción' && x.grupo !== 'Pergamino') poner(x, 2);
  return [...r.values()].sort((a, b) => a.nivel! - b.nivel! || a.nombre.localeCompare(b.nombre, 'en'));
}

/** Las infusiones con Replicate Magic Item abierta en sus objetos, detrás de las demás. */
const conReplicas = (clase: EntradaClase, magicos: EntradaObjeto[]): EntradaClase => ({
  ...clase, elecciones: clase.elecciones?.map((e) => {
    const infusion = e.tipo.includes('AI') ? e.opciones?.find((o) => o.nombre === RASGO) : undefined;
    return infusion ? { ...e, opciones: [...e.opciones!.filter((o) => o !== infusion).map((o) => ({ ...o, grupo: 'Infusiones' })), ...replicasDe(infusion, magicos)] } : e;
  }),
});

/** La clase con sus planos (o sus réplicas) como elección; cualquier otra, o sin la lista de objetos mágicos, tal cual. */
export function conPlanos(clase: EntradaClase, magicos: EntradaObjeto[]): EntradaClase {
  if (!magicos.length) return clase;
  if (clase.id === CLASE_2014) return conReplicas(clase, magicos);
  if (clase.id !== CLASE) return clase;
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
