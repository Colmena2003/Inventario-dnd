// Los objetos mágicos del compendio que se aplican a un arma, armadura o munición cualquiera («+1 Weapon», Flame
// Tongue): la ficha trae sus `bases` y aquí se junta con la elegida. Sale una entrada normal, con los números de la
// base y la magia encima, que ya sirve para el inventario, la biblioteca, los cofres y las tiendas. Puro.

import { textoArea } from './alcances';
import type { EntradaCompendio, EntradaConjuro, EntradaObjeto } from './compendio';
import type { Edicion } from './ediciones';
import { sinAcentos } from './texto';
import { limpiarHabilidadesObjeto } from './habilidadesObjeto';
import { igualDatos } from './igual';
import type { HabilidadObjeto, Objeto } from './tipos';

/** Las fichas base de una variante, en el orden del compendio. Vacío si el objeto ya está completo. */
export function basesDeMagico(x: EntradaObjeto, compendio: readonly EntradaCompendio[]): EntradaObjeto[] {
  if (!x.bases?.length) return [];
  const ids = new Set(x.bases);
  return compendio.filter((y): y is EntradaObjeto => y.categoria === 'objeto' && ids.has(y.id));
}

/** «Arrows (20)» → { uno: «Arrow», n: 20 }: la munición mágica se cuenta de una en una. */
function suelta(nombre: string): { uno: string; n: number } {
  const m = nombre.match(/^(.+?)s? \((\d+)\)$/);
  return m ? { uno: m[1], n: Number(m[2]) } : { uno: nombre, n: 1 };
}

/** Cómo se llama ya con su base: «+1 Longsword», «Flame Tongue Rapier», «Plate Armor of Fire Resistance». */
export function nombreConBase(x: EntradaObjeto, base: EntradaObjeto): string {
  const { antes = '', despues = '', quita } = x.forma ?? {};
  const { uno } = suelta(base.nombre);
  return `${antes}${quita ? uno.replace(quita, '') : uno}${despues}`.trim().slice(0, 80);
}

/** El objeto mágico hecho sobre esa base. */
export function conBase(x: EntradaObjeto, base: EntradaObjeto): EntradaObjeto {
  const { bases: _b, forma: _f, ...resto } = x;
  const nombre = nombreConBase(x, base);
  const { n } = suelta(base.nombre);
  // Lo que la magia no toca lo pone la base; el precio se suma
  const { pesoKg: _p, valorPo, icono: _i, tipo: _t, categoria: _c, ...magia } = x.objeto;
  const b = base.objeto;
  // Un «+1» o un Enspelled se ven como su arma o su armadura (su dibujo es el de una cualquiera); Flame Tongue, con el suyo
  const icono = /\+\d|^Enspelled/.test(x.nombre) ? base.iconoUrl ?? x.iconoUrl : x.iconoUrl ?? base.iconoUrl;
  return {
    ...resto, id: `${x.id}:${base.id}`, nombre, clase: base.clase,
    ...(icono ? { iconoUrl: icono } : {}),
    ...(base.maestria ? { maestria: base.maestria } : {}),
    objeto: {
      ...b, ...magia, nombre,
      pesoKg: n > 1 ? Math.round((b.pesoKg / n) * 1000) / 1000 : b.pesoKg,
      valorPo: Math.round((valorPo + b.valorPo / n) * 100) / 100,
      ...(base.clase === 'arma' ? { armaBase: base.nombre } : {}),
    },
  };
}

// ── El conjuro que lleva dentro ───────────────────────────────────

export interface OpcionesConjuroObjeto {
  /** El nivel al que sale, si es más alto que el suyo. */
  nivel?: number;
  /** La CD y el ataque del objeto; sin ellos, los de quien lo usa. */
  cd?: number;
  ataque?: string;
  /** Cada carga de más, un nivel más, hasta estas. */
  subeHasta?: number;
  /** Lo que gasta: cargas, usos o el propio objeto. */
  uso?: Partial<HabilidadObjeto>;
}

/** Un conjuro del compendio como habilidad de un objeto: se lanza entero (plantilla, salvaciones) sin gastar espacios. */
export function habilidadDeConjuro(c: EntradaConjuro, id: string, op: OpcionesConjuroObjeto = {}): HabilidadObjeto {
  const nivel = Math.max(c.conjuro.nivel, op.nivel ?? 0);
  const sube = Math.floor((nivel - c.conjuro.nivel) / (c.conjuro.porNivelCada ?? 1));
  const mas = c.conjuro.porNivel && sube > 0 ? `+${Array(sube).fill(c.conjuro.porNivel).join('+')}` : '';
  const escala = c.conjuro.objetivos?.escala;
  const { cdConjuros: _c, ...salvacion } = c.salvacion ?? { car: 'des' as const };
  return {
    id, nombre: c.nombre + (nivel > c.conjuro.nivel ? ` (nivel ${nivel})` : ''), tipo: 'otro', coste: c.coste.split(' · ')[0], mecanica: c.mecanica, conjuroAsociado: c.nombre,
    ...(c.iconoUrl ? { iconoUrl: c.iconoUrl } : {}), ...(c.alcance ? { alcance: c.alcance } : {}), ...(c.duracionTexto ? { duracion: c.duracionTexto } : {}),
    ...(c.alcancePies?.area ? { area: textoArea(c.alcancePies.area) } : {}),
    ...(c.tiradas?.length ? {
      tiradas: c.tiradas.map((t) => {
        if (t.tipo === 'ataque') { const { bonoConjuros: _b, ...sin } = t; return op.ataque ? { ...sin, formula: `1d20${op.ataque}` } : t; }
        return mas && !t.sinEscala ? { ...t, formula: `${t.formula}${mas}` } : t;
      }),
    } : {}),
    ...(c.salvacion ? { salvacion: op.cd ? { ...salvacion, cd: op.cd } : c.salvacion } : {}),
    ...op.uso,
    compendioId: c.id,
    conjuro: {
      ...c.conjuro, nivel, innato: true, ...(c.alcance ? { alcance: c.alcance } : {}), ...(c.alcancePies ? { alcancePies: c.alcancePies } : {}),
      // Ya viene a su nivel: los objetivos de más, también (Magic Missile a nivel 5: 7 dardos)
      ...(sube > 0 && escala ? { objetivos: { ...c.conjuro.objetivos!, base: c.conjuro.objetivos!.base + escala.suma * Math.floor((nivel - c.conjuro.nivel) / (escala.cadaNiveles ?? 1)) } } : {}),
      ...(op.subeHasta && op.subeHasta > 1 ? { subeConUsos: op.subeHasta } : {}),
    },
  };
}

/** Los conjuros que puede llevar dentro: los de su nivel, su edición y sus escuelas, por nombre. */
export function conjurosParaObjeto(x: EntradaObjeto, compendio: readonly EntradaCompendio[]): EntradaConjuro[] {
  const e = x.eligeConjuro;
  if (!e) return [];
  return compendio.filter((c): c is EntradaConjuro => c.categoria === 'conjuro' && c.version === x.version && c.conjuro.nivel === e.nivel
    && (!e.escuelas || e.escuelas.includes(c.conjuro.escuela ?? ''))).sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** Le falta algo por elegir antes de poder añadirlo: sobre qué objeto va o qué conjuro lleva. */
export const porElegir = (x: EntradaObjeto) => !!x.bases?.length || !!x.eligeConjuro;

/** El objeto con ese conjuro dentro: «Spell Scroll: Fireball», «Longsword of Fireball». */
export function conConjuro(x: EntradaObjeto, c: EntradaConjuro): EntradaObjeto {
  const { eligeConjuro: e, ...resto } = x;
  if (!e) return x;
  const nombre = `${x.nombre.replace(/\s*\((?:Cantrip|Level \d|\d\w\w Level)\)/i, '')}: ${c.nombre}`.slice(0, 80);
  const h = habilidadDeConjuro(c, 'ho-conjuro', { cd: e.cd, ataque: `+${e.ataque}`, uso: e.gasta === 'objeto' ? { consume: true } : { cargas: 1 } });
  return {
    ...resto, id: `${x.id}:${c.id}`, nombre, automatizacion: c.automatizacion === 'completa' ? 'completa' : 'parcial',
    objeto: { ...x.objeto, nombre, habilidades: [h, ...(x.objeto.habilidades ?? [])], ...(e.gasta === 'objeto' ? { funcionaSinEquipar: true } : {}) },
  };
}

/** Un objeto encontrado por su nombre: el de la lista o, si va sobre otro («+1 Longsword»), con la base ya elegida. */
export interface ObjetoHallado { x: EntradaObjeto; base?: EntradaObjeto; nombre: string }

const hechas = new WeakMap<readonly EntradaCompendio[], (ObjetoHallado & { q: string })[]>();

/** Todas las combinaciones de objeto mágico y base, con su nombre: se calculan una vez por compendio. */
function combinaciones(compendio: readonly EntradaCompendio[]) {
  let l = hechas.get(compendio);
  if (!l) {
    const porId = new Map(compendio.map((x) => [x.id, x]));
    l = compendio.flatMap((x) => (x.categoria !== 'magico' || !x.bases?.length ? [] : x.bases.flatMap((id) => {
      const base = porId.get(id);
      if (base?.categoria !== 'objeto') return [];
      const nombre = nombreConBase(x, base);
      return [{ x, base, nombre, q: sinAcentos(nombre) }];
    })));
    hechas.set(compendio, l);
  }
  return l;
}

const normalizar = (s: string) => sinAcentos(s.trim());

/** Las que van sobre otro objeto y se llaman así ya hechas: «+1 longsword» encuentra «+1 Weapon» con su espada. */
export function hallarConBase(compendio: readonly EntradaCompendio[], texto: string, max = 40): ObjetoHallado[] {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const l = combinaciones(compendio).filter((y) => y.q.includes(q));
  return [...l.filter((y) => y.q.startsWith(q)), ...l.filter((y) => !y.q.startsWith(q))].slice(0, max).map(({ q: _q, ...y }) => y);
}

/**
 * Objetos normales y mágicos de una edición por su nombre: primero los que empiezan así, luego los hechos sobre una base.
 * Con `otra`, detrás van los que solo existen en la otra edición.
 */
export function hallarObjetos(compendio: readonly EntradaCompendio[], texto: string, edicion: Edicion, max = 12, otra = false): ObjetoHallado[] {
  if (otra) {
    const suyos = hallarObjetos(compendio, texto, edicion, Infinity);
    const ya = new Set(suyos.map((h) => h.nombre));
    return [...suyos, ...hallarObjetos(compendio, texto, edicion === '2014' ? '2024' : '2014', Infinity).filter((h) => !ya.has(h.nombre))].slice(0, max);
  }
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const empiezan: ObjetoHallado[] = [];
  const contienen: ObjetoHallado[] = [];
  for (const x of compendio) {
    if ((x.categoria !== 'objeto' && x.categoria !== 'magico') || x.version !== edicion) continue;
    const n = sinAcentos(x.nombre);
    if (n.startsWith(q)) empiezan.push({ x, nombre: x.nombre });
    else if (n.includes(q)) contienen.push({ x, nombre: x.nombre });
  }
  const conElla = hallarConBase(compendio, texto, Infinity).filter((y) => y.x.version === edicion);
  return [...empiezan, ...contienen, ...conElla].slice(0, max);
}

/** La entrada lista para añadir: con su base puesta si la lleva. */
export const entradaHallada = (h: Pick<ObjetoHallado, 'x' | 'base'>): EntradaObjeto => (h.base ? conBase(h.x, h.base) : h.x);

/**
 * Un objeto que ya tiene alguien, con lo que su ficha del compendio trae ahora y a él le falta (se añadió antes de que
 * la app supiera hacerlo): sus poderes, sus cargas y lo que cambia en la hoja. Conserva los usos gastados y lo que se le
 * haya añadido a mano. Null si ya está al día o no es del compendio.
 */
export function alDiaConCompendio(o: Objeto, compendio: readonly EntradaCompendio[]): Objeto | null {
  const version = o.edicion ?? '2014';
  const x = compendio.find((y): y is EntradaObjeto => y.categoria === 'magico' && y.version === version && y.nombre === o.nombre && !y.bases?.length)
    ?? hallarConBase(compendio, o.nombre, Infinity).filter((h) => h.nombre === o.nombre && h.x.version === version).map(entradaHallada)[0];
  if (!x || porElegir(x)) return null;
  const tiene = o.habilidades ?? [];
  const suyas = x.objeto.habilidades ?? [];
  const habilidades = [
    ...suyas.map((h) => { const ya = tiene.find((y) => y.id === h.id); return ya?.usos != null && h.usosMax != null ? { ...h, usos: Math.min(h.usosMax, ya.usos) } : h; }),
    ...tiene.filter((h) => !suyas.some((y) => y.id === h.id)),
  ];
  const nuevo: Objeto = {
    ...o, ...(habilidades.length ? { habilidades } : {}),
    ...(!o.modificadores?.length && x.objeto.modificadores?.length ? { modificadores: x.objeto.modificadores } : {}),
    ...(!o.cargasMax && x.objeto.cargasMax ? { cargasMax: x.objeto.cargasMax, cargas: x.objeto.cargasMax, recarga: x.objeto.recarga } : {}),
    ...(!o.ranuraEquipo && x.objeto.funcionaSinEquipar ? { funcionaSinEquipar: true } : {}),
  };
  const limpio = (l?: HabilidadObjeto[]) => limpiarHabilidadesObjeto(l)?.map(({ usos: _u, ...h }) => h) ?? [];
  const igual = igualDatos(limpio(o.habilidades), limpio(nuevo.habilidades)) && nuevo.modificadores === o.modificadores && nuevo.cargasMax === o.cargasMax && nuevo.funcionaSinEquipar === o.funcionaSinEquipar;
  return igual ? null : nuevo;
}
