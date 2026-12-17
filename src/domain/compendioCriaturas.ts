// El compendio de criaturas (herramienta del Máster en la Mesa): las fichas de 5etools ya traducidas a la ficha
// estructurada (fichaCriatura.ts), listas para meter en el bestiario del Máster y arrastrar al mapa. Los datos los
// genera scripts/importar-criaturas.ts en src/data/criaturas/ y la web los carga solo al abrir el compendio.
//
// También sabe qué bestias valen para la Forma salvaje del druida en cada edición y nivel, para el día en que el
// druida elija su forma desde su habilidad y se transforme.

import { valorDesafio } from './bestiario';
import type { Edicion } from './ediciones';
import { velocidadesDeTexto } from './actor';
import { norm } from './texto';
import type { Criatura } from './tipos';

export type FichaCompendio = Omit<Criatura, 'id' | 'creada' | 'actualizada'>;

/**
 * Una criatura que sale de un conjuro y cambia con él (Summon Beast, Summon Dragon…): su CA, sus PV, sus ataques y sus
 * CD dependen del nivel del conjuro y de quien lo lanza. La ficha del compendio va al nivel más bajo; al añadirla se
 * calcula con `fichaInvocada`.
 */
export interface InvocacionCompendio {
  /** «Summon Beast». */
  conjuro: string;
  /** El nivel más bajo al que se puede lanzar. */
  nivelBase: number;
  /** CA = base + nivel del conjuro. */
  ca?: { base: number };
  /** PV = base + porNivel × (nivel − nivelBase). */
  pv?: { base: number; porNivel: number };
  /** Ataque múltiple: la mitad del nivel (redondeando abajo), más las acciones que usa además (su aliento). */
  multiataque?: { mas: number };
  /** Su bonificación por competencia es la del lanzador. */
  competenciaLanzador?: boolean;
  /** Lo que se rellena en cada acción: la tirada (= ataque de conjuros), las partes que suman el nivel y la CD. */
  acciones: { id: string; ataque?: boolean; partes?: number[]; salvacion?: boolean; partesSalvacion?: number[] }[];
}

/** Lo que hace falta para calcular una invocación: el nivel del conjuro y los números de quien lo lanza. */
export interface DatosLanzamiento {
  nivel: number;
  /** Su bono de ataque de conjuros. */
  ataque: number;
  /** Su CD de salvación de conjuros. */
  cd: number;
  /** Su bonificación por competencia. */
  competencia: number;
  /** Quién la lanza (para el nombre): «Blancanieves». */
  lanzador?: string;
}

export interface EntradaCriatura {
  /** «wolf|xmm»: nombre y libro de 5etools, en minúsculas. */
  clave: string;
  /** Sigla del libro: «XMM». */
  fuente: string;
  /** Nombre del libro: «Monster Manual (2025)». */
  libro: string;
  edicion: Edicion;
  /** «familiar», «enjambre», «forma elemental»… */
  etiquetas?: string[];
  ficha: FichaCompendio;
  /** Si sale de un conjuro y cambia con su nivel y su lanzador. */
  invocacion?: InvocacionCompendio;
}

/** Los bloques de datos, por si se quiere cargar solo uno. */
export const BLOQUES_COMPENDIO = ['bestias', 'invocaciones', 'conjuradas'] as const;
export type BloqueCompendio = (typeof BLOQUES_COMPENDIO)[number];

/** Carga los bloques (cada uno es un archivo aparte: no pesa en la web hasta que se abre el compendio). */
export async function cargarCompendioCriaturas(): Promise<EntradaCriatura[]> {
  const partes = await Promise.all([
    import('../data/criaturas/bestias.json').then((m) => m.default as unknown as EntradaCriatura[]),
    import('../data/criaturas/invocaciones.json').then((m) => m.default as unknown as EntradaCriatura[]),
    import('../data/criaturas/conjuradas.json').then((m) => m.default as unknown as EntradaCriatura[]),
  ]);
  return partes.flat();
}

// ── Forma salvaje ───────────────────────────────────────────────────

export interface OpcionesForma {
  edicion: Edicion;
  /** Nivel de druida. */
  nivel: number;
  /** Círculo de la Luna. */
  luna?: boolean;
}

/**
 * El desafío máximo y lo que no puede tener la forma a ese nivel de druida.
 * [2014] CR 1/4 sin volar ni nadar (nivel 2), CR 1/2 sin volar (4), CR 1 (8). Luna: CR 1 desde el 2 y nivel/3 desde el 6.
 * [2024] CR 1/4 sin volar (2), CR 1/2 sin volar (4), CR 1 (8). Luna: el mayor entre eso y nivel/3 (CR 1 al 3).
 */
export function limiteForma(o: OpcionesForma): { cr: number; sinVolar: boolean; sinNadar: boolean } | null {
  if (o.nivel < 2) return null;
  const base = o.nivel >= 8 ? 1 : o.nivel >= 4 ? 0.5 : 0.25;
  if (o.edicion === '2014') {
    const cr = o.luna ? Math.max(1, o.nivel >= 6 ? Math.floor(o.nivel / 3) : 1) : base;
    return { cr, sinVolar: o.nivel < 8, sinNadar: o.nivel < 4 };
  }
  const cr = o.luna && o.nivel >= 3 ? Math.max(base, 1, Math.floor(o.nivel / 3)) : base;
  return { cr, sinVolar: o.nivel < 8, sinNadar: false };
}

const esBestia = (c: Pick<FichaCompendio, 'tipo'>) => norm(c.tipo ?? '').startsWith('bestia');

/** ¿Vale esta criatura como forma salvaje? (las bestias; y los elementales del Círculo de la Luna de 2014 desde el 10). */
export function valeComoForma(e: Pick<EntradaCriatura, 'ficha' | 'etiquetas' | 'edicion'>, o: OpcionesForma): boolean {
  if (e.edicion !== o.edicion) return false;
  if (e.etiquetas?.includes('forma elemental')) return o.edicion === '2014' && !!o.luna && o.nivel >= 10;
  if (!esBestia(e.ficha) || e.etiquetas?.includes('enjambre')) return false;
  const l = limiteForma(o);
  if (!l) return false;
  // Sin desafío (la mosca gigante de la Figurilla de poder maravilloso) no es una forma que se pueda elegir
  if (!e.ficha.desafio || valorDesafio(e.ficha.desafio) > l.cr) return false;
  const v = velocidadesDeTexto(e.ficha.velocidad);
  if (l.sinVolar && v.volar) return false;
  if (l.sinNadar && v.nadar) return false;
  return true;
}

// ── Búsqueda ────────────────────────────────────────────────────────

export interface FiltroCompendio {
  texto?: string;
  edicion?: Edicion | 'todas';
  /** «Bestia», «Elemental»… */
  tipo?: string;
  /** Desafío mínimo y máximo (0,125 = 1/8). */
  crMin?: number;
  crMax?: number;
  /** Solo las formas que puede tomar un druida así. */
  forma?: OpcionesForma;
  etiqueta?: string;
}

export function filtrarCompendio(lista: readonly EntradaCriatura[], f: FiltroCompendio): EntradaCriatura[] {
  const q = norm(f.texto ?? '');
  return lista.filter((e) => {
    if (f.edicion && f.edicion !== 'todas' && e.edicion !== f.edicion) return false;
    if (f.tipo && norm(e.ficha.tipo ?? '') !== norm(f.tipo)) return false;
    const cr = valorDesafio(e.ficha.desafio);
    if ((f.crMin != null || f.crMax != null) && cr < 0) return false;
    if (f.crMin != null && cr < f.crMin) return false;
    if (f.crMax != null && cr > f.crMax) return false;
    if (f.etiqueta && !e.etiquetas?.includes(f.etiqueta)) return false;
    if (f.forma && !valeComoForma(e, f.forma)) return false;
    if (q && !norm(`${e.ficha.nombre} ${e.ficha.tipo ?? ''} ${e.ficha.subtipo ?? ''} ${e.libro} ${e.fuente} ${(e.etiquetas ?? []).join(' ')}`).includes(q)) return false;
    return true;
  });
}

/** La que ya está en el bestiario del Máster sacada de esta entrada (para no duplicarla). */
export const yaEnBestiario = (bestiario: readonly Criatura[] | undefined, e: Pick<EntradaCriatura, 'clave'>, l?: DatosLanzamiento) =>
  (bestiario ?? []).find((c) => c.compendio === claveEnBestiario(e, l) && (c.libro ?? 'dm') === 'dm');

/** La clave en el bestiario de lo que sale de esta entrada (una invocación, con su nivel y su lanzador). */
export const claveEnBestiario = (e: Pick<EntradaCriatura, 'clave'>, l?: DatosLanzamiento) =>
  (l ? `${e.clave}|n${l.nivel}|${norm(l.lanzador ?? '')}|${l.ataque}|${l.cd}` : e.clave);

/** Los datos para crearla en el bestiario del Máster: su ficha tal cual, en el libro del Máster y sin que la vea la party. */
export function fichaParaBestiario(e: EntradaCriatura, l?: DatosLanzamiento): FichaCompendio {
  const f = e.invocacion && l ? fichaInvocada(e, l) : structuredClone(e.ficha);
  return { ...f, libro: 'dm', acceso: 'ninguno', compendio: claveEnBestiario(e, e.invocacion ? l : undefined) };
}

// ── Invocaciones ────────────────────────────────────────────────────

const signo = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const modDe = (f: FichaCompendio, car: string) => Math.floor(((f.caracteristicas?.[car as 'fue'] ?? 10) - 10) / 2);

/** El texto con los números del lanzamiento: «+⟦ataque⟧» → «+7», «DC ⟦cd⟧» → «DC 15», «4 + summonSpellLevel» → «7». */
export function textoInvocado(t: string, l: DatosLanzamiento): string {
  return t.replace(/\+⟦ataque⟧/g, signo(l.ataque)).replace(/⟦ataque⟧/g, String(l.ataque)).replace(/⟦cd⟧/g, String(l.cd))
    .replace(/(\d+) \+ summonSpellLevel/g, (_m, n: string) => String(Number(n) + l.nivel)).replace(/summonSpellLevel/g, String(l.nivel));
}

/** El nivel al que se puede lanzar: del de la entrada al 9. */
export const nivelesInvocacion = (e: Pick<EntradaCriatura, 'invocacion'>) =>
  (e.invocacion ? Array.from({ length: 10 - e.invocacion.nivelBase }, (_, i) => e.invocacion!.nivelBase + i) : []);

/**
 * La ficha de una invocación con el nivel del conjuro y los números de quien la lanza: CA y PV por nivel, su Ataque
 * múltiple (la mitad del nivel), sus ataques con el bono de ataque de conjuros del lanzador, sus daños con el nivel y
 * sus salvaciones con su CD. El resto, como en el libro.
 */
export function fichaInvocada(e: EntradaCriatura, l: DatosLanzamiento): FichaCompendio {
  const inv = e.invocacion;
  const f = structuredClone(e.ficha);
  if (!inv) return f;
  const nivel = Math.max(inv.nivelBase, Math.min(9, Math.floor(l.nivel)));
  const ll = { ...l, nivel };
  f.nombre = `${f.nombre} · nivel ${nivel}${l.lanzador ? ` · ${l.lanzador}` : ''}`;
  // Lucha del lado de quien la invoca: en el tablero, aliada
  f.actitud = 'no agresiva';
  if (inv.ca) f.ca = inv.ca.base + nivel;
  if (inv.pv) { f.pv = inv.pv.base + inv.pv.porNivel * (nivel - inv.nivelBase); delete f.pvDados; }
  if (inv.multiataque) {
    const n = Math.floor(nivel / 2) + inv.multiataque.mas;
    if (n > 1) f.ataquesPorAccion = n; else delete f.ataquesPorAccion;
  }
  if (inv.competenciaLanzador) f.competencia = l.competencia;
  f.habilidades = f.habilidades.map((h) => {
    const x = inv.acciones.find((y) => y.id === h.id);
    const conTexto = { ...h, ...(h.descripcion ? { descripcion: textoInvocado(h.descripcion, ll) } : {}) };
    if (!x || !h.ataque) return conTexto;
    const a = structuredClone(h.ataque);
    if (x.ataque && a.tirada) a.tirada = { ...a.tirada, competente: false, bono: l.ataque - (a.tirada.car === 'magia' ? 0 : modDe(f, a.tirada.car)) };
    for (const i of x.partes ?? []) if (a.danos[i]) a.danos[i] = { ...a.danos[i], bono: (a.danos[i].bono ?? 0) + nivel };
    if (a.salvacion) {
      if (x.salvacion) a.salvacion = { ...a.salvacion, cd: l.cd };
      for (const i of x.partesSalvacion ?? []) if (a.salvacion.danos?.[i]) a.salvacion.danos[i] = { ...a.salvacion.danos[i], bono: (a.salvacion.danos[i].bono ?? 0) + nivel };
    }
    return { ...conTexto, ataque: a };
  });
  // Lo de la ficha que es texto (CA y PV del libro, «understands the languages you speak») se queda; las notas avisan
  f.notasDm = [f.notasDm, `${inv.conjuro} a nivel ${nivel}${l.lanzador ? `, de ${l.lanzador}` : ''}: ataque de conjuros ${signo(l.ataque)}, CD ${l.cd}.`].filter(Boolean).join('\n');
  return f;
}
