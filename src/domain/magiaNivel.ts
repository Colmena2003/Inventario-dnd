// El paso «Conjuros» de la subida de nivel: qué hechizos se aprenden, cuáles de los que ya se tenían se pueden olvidar a
// cambio de otro y qué queda en la ficha. Junta en un solo sitio lo que las reglas reparten en tres: los nuevos de la clase
// (progresion.ts), los de un lanzador de un tercio (lanzadoresTercio.ts) y los cambios al subir (cambiosNivel.ts).
//
// Cada cosa que se puede aprender es un hueco con lo que admite. Al elegir un conjuro, `casar` busca un reparto en el que
// quepan todos: así quien juega solo pulsa conjuros y no tiene que saber de qué regla sale cada uno. Puro.

import { cambiosDeNivel, claveDe, saleDe, type CambioPosible } from './cambiosNivel';
import type { EntradaConjuro } from './compendio';
import { esConjuro, vaAparte } from './conjuros';
import { cumpleFiltro, type ConConjuros } from './conjurosOtorgados';
import { conjuroPorNombre } from './conjurosSubclase';
import { nivelMaxTercio } from './lanzadoresTercio';
import { conjurosDados, conjurosDeMas, nivelMaxConjuro, type Catalogo, type DecisionesNivel, type Ganancia, type ModoConjuros } from './progresion';
import { elegiblesAlSubir } from './seleccionConjuros';
import type { HabilidadPj, Personaje } from './tipos';

/** Un sitio para un conjuro nuevo: de la clase, de la subclase que lanza o el que deja uno olvidado. */
export interface HuecoMagia {
  id: string;
  tipo: 'nuevo' | 'rasgo' | 'cambio';
  truco: boolean;
  /** Lo que cabe en él: «Truco», «Conjuro de abjuración o evocación». */
  titulo: string;
  acepta: (x: EntradaConjuro) => boolean;
  /** El que se olvida a cambio. */
  sale?: HabilidadPj;
  /** El conjuro que lo ocupa ahora. */
  puesto?: EntradaConjuro;
}

/** Un conjuro que ya está en la ficha antes de subir. */
export interface ConjuroPropio {
  h: HabilidadPj;
  x?: EntradaConjuro;
  nivel: number;
  /** La regla que deja cambiarlo en este nivel. */
  cambio?: CambioPosible;
  /** Por qué no se puede olvidar ahora, aunque la regla exista. */
  motivo?: string;
  olvidado: boolean;
}

export interface MagiaNivel {
  modo: ModoConjuros;
  nivelMax: number;
  huecos: HuecoMagia[];
  /** Prepara de toda su lista: los de nivel 1 en adelante se añaden sin tope. */
  libre: boolean;
  /** Los que ha añadido sin tope. */
  anadidos: EntradaConjuro[];
  /** Todo lo que se puede llegar a aprender en este nivel, con lo que ya tiene de esas listas. */
  lista: EntradaConjuro[];
  /** De los de la lista, los que vienen de fuera de la de su clase, y de dónde. */
  extra: Map<string, string>;
  tiene: ConjuroPropio[];
  /** Los que dan la clase y la subclase con este nivel sin elegirlos. */
  llegan: EntradaConjuro[];
  /** Los que ya se lleva de otro paso de este nivel (un arcano místico, los Secretos mágicos…). */
  enOtroPaso: Set<string>;
  /** El nivel de conjuro que alcanza ahora por primera vez. */
  estrena: number | null;
}

/** Los que se aprenden como los de la clase aunque los dé la subclase: los de un lanzador de un tercio, los del «Savant» del mago de 2024 y los Secretos mágicos adicionales del bardo. */
export const vaConLosConjuros = (x: Pick<ConConjuros, 'id'>) => /:(spellcasting|[a-z]+-savant|additional-magical-secrets|magical-discoveries)$/.test(x.id);
/** Un cambio de conjuro por conjuro: va en este paso y no en «Cambiar algo». */
export const esCambioDeConjuro = (c: Pick<CambioPosible, 'conjuros'>) => !!c.conjuros;

const huecosRasgo = (g: Ganancia) => g.conjurosRasgo.filter(vaConLosConjuros).flatMap((x) => (x.conjuros?.[0]?.conjuros ?? []).flatMap((c, i) => (c.elige ? [{ x, i, elige: c.elige }] : [])));

/** Si en ese nivel hay algo que hacer con los conjuros. */
export const hayMagia = (g: Ganancia, cambios: CambioPosible[]) => cambios.some(esCambioDeConjuro) || huecosRasgo(g).length > 0
  || !!g.conjuros && (g.conjuros.trucos > 0 || g.conjuros.conjuros > 0 || (g.conjuros.modo === 'lista' && g.conjuros.nivelMax > 0));

const fichaDe = (cat: Pick<Catalogo, 'conjuros'>, h: HabilidadPj) => cat.conjuros.find((x) => x.id === h.compendioId) ?? conjuroPorNombre(cat.conjuros, h.nombre);
const unicos = <T,>(l: T[]) => [...new Set(l)];
const enLinea = (l: string[]) => { const m = l.map((x) => x.toLowerCase()); return m.length > 1 ? `${m.slice(0, -1).join(', ')} o ${m.at(-1)}` : m[0]; };

/** Coloca cada conjuro en un hueco que lo admita, moviendo los demás si hace falta. null si no caben todos. */
export function casar(huecos: Pick<HuecoMagia, 'id' | 'acepta'>[], van: EntradaConjuro[]): Map<string, EntradaConjuro> | null {
  const puesto = new Map<string, EntradaConjuro>();
  const colocar = (x: EntradaConjuro, vistos: Set<string>): boolean => {
    for (const h of huecos) {
      if (vistos.has(h.id) || !h.acepta(x)) continue;
      vistos.add(h.id);
      const otro = puesto.get(h.id);
      if (!otro || colocar(otro, vistos)) { puesto.set(h.id, x); return true; }
    }
    return false;
  };
  return van.every((x) => colocar(x, new Set())) ? puesto : null;
}

/** Los conjuros elegidos en este nivel, vengan de la regla que vengan, en el orden en que se colocan. */
function elegidosEn(cat: Catalogo, g: Ganancia, d: DecisionesNivel, cambios: CambioPosible[]): EntradaConjuro[] {
  const ids = [
    ...(d.conjuros ?? []), ...g.conjurosRasgo.filter(vaConLosConjuros).flatMap((x) => Object.values(d.conjurosRasgo?.[x.id]?.elegidos ?? {}).flat()),
    ...cambios.filter(esCambioDeConjuro).map((c) => d.cambios?.[c.id]?.conjuro),
  ];
  return unicos(ids).map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x);
}

/** Todo lo que enseña el paso. `p` es el personaje antes de subir. */
export function magiaDeNivel(cat: Catalogo, g: Ganancia, p: Personaje, d: DecisionesNivel): MagiaNivel {
  const gc = g.conjuros;
  const cambios = cambiosDeNivel(cat, g, p), deConjuro = cambios.filter(esCambioDeConjuro);
  const habs = (p.habilidades ?? []).filter(esConjuro);
  const enFicha = new Set(habs.filter((h) => !vaAparte(h)).map((h) => fichaDe(cat, h)?.id));
  const da = conjurosDados(cat, g, p, d);
  const dados = new Set(da.map((x) => x.id));
  const enOtroPaso = new Set(g.conjurosRasgo.filter((x) => !vaConLosConjuros(x) && !delLibro(x)).flatMap((x) => Object.values(d.conjurosRasgo?.[x.id]?.elegidos ?? {}).flat()));
  const nuevo = (x: EntradaConjuro) => !enFicha.has(x.id) && !dados.has(x.id) && !enOtroPaso.has(x.id);
  const nivelMax = Math.max(gc?.nivelMax ?? 0, ...huecosRasgo(g).flatMap((h) => h.elige.niveles), 0);
  const suyos = gc ? elegiblesAlSubir(cat, g.clase, g.nivel, g.subclase, gc.nivelMax, 'nuevos', p, d) : { lista: [], ampliada: new Set<string>(), titulo: undefined };
  const deLista = new Set(suyos.lista.map((x) => x.id));
  const libre = gc?.modo === 'lista';

  const huecos: HuecoMagia[] = [
    ...Array.from({ length: gc?.trucos ?? 0 }, (_, i): HuecoMagia => ({ id: `truco:${i}`, tipo: 'nuevo', truco: true, titulo: 'Truco', acepta: (x) => x.conjuro.nivel === 0 && deLista.has(x.id) && nuevo(x) })),
    ...Array.from({ length: libre ? 0 : (gc?.conjuros ?? 0) + conjurosDeMas(cat, g, p, d) }, (_, i): HuecoMagia => ({ id: `conjuro:${i}`, tipo: 'nuevo', truco: false, titulo: gc!.nivelMax > 1 ? `Conjuro de nivel 1 a ${gc!.nivelMax}` : 'Conjuro de nivel 1', acepta: (x) => x.conjuro.nivel > 0 && deLista.has(x.id) && nuevo(x) })),
    // Primero los que piden escuela: los de cualquiera quedan para lo que no cabe en otro sitio
    ...huecosRasgo(g).flatMap(({ x: r, i, elige }) => Array.from({ length: elige.cuantos }, (_, k): HuecoMagia => {
      const truco = elige.niveles.every((n) => n === 0);
      return { id: `rasgo|${r.id}|${i}|${k}`, tipo: 'rasgo', truco, titulo: truco ? 'Truco' : elige.escuelas ? `De ${enLinea(elige.escuelas)}` : !elige.clases ? 'De la lista de cualquier clase' : elige.clases.length > 1 ? `De ${enLinea(elige.clases)}` : 'De cualquier escuela', acepta: (x) => cumpleFiltro(x, elige) && nuevo(x) };
    })),
    ...deConjuro.flatMap((c): HuecoMagia[] => {
      const sale = saleDe(c, d.cambios?.[c.id])?.h;
      if (!sale) return [];
      const puede = new Set(c.conjuros!(sale).map((x) => x.id));
      return [{ id: `cambio|${c.id}`, tipo: 'cambio', truco: fichaDe(cat, sale)?.conjuro.nivel === 0, titulo: c.titulo, sale, acepta: (x) => puede.has(x.id) && nuevo(x) }];
    }),
  ];

  const van = elegidosEn(cat, g, d, cambios);
  const anadidos = libre ? van.filter((x) => x.conjuro.nivel > 0 && d.conjuros?.includes(x.id)) : [];
  // Lo guardado ya está repartido: cada cual sigue en su sitio
  const guardado = new Map<string, EntradaConjuro>();
  const de = (id: string | undefined) => van.find((x) => x.id === id);
  const sueltos = van.filter((x) => d.conjuros?.includes(x.id) && !anadidos.includes(x));
  for (const h of huecos) {
    const [tipo, a, i, k] = h.id.split('|');
    const x = tipo === 'cambio' ? de(d.cambios?.[a]?.conjuro) : tipo === 'rasgo' ? de(d.conjurosRasgo?.[a]?.elegidos?.[i]?.[Number(k)]) : sueltos.filter((y) => (y.conjuro.nivel === 0) === h.truco)[Number(h.id.split(':')[1])];
    if (x) guardado.set(h.id, x);
  }

  // Lo que se puede llegar a aprender: lo de los huecos y, sin nada olvidado todavía, lo que entraría al olvidar algo
  const porCambio = deConjuro.flatMap((c) => c.salen.filter((s) => !s.motivo).flatMap((s) => c.conjuros!(s.h)));
  const posibles = new Set([...suyos.lista.filter((x) => (x.conjuro.nivel === 0 ? !!gc?.trucos : libre || !!gc?.conjuros)), ...huecosRasgo(g).flatMap((h) => cat.conjuros.filter((x) => cumpleFiltro(x, h.elige))), ...porCambio]);
  const lista = [...posibles].filter((x) => !dados.has(x.id) || enFicha.has(x.id));
  const fuera = g.conjuros ? elegiblesAlSubir(cat, g.clase, g.nivel, g.subclase, 9, 'nuevos', p, d) : null;
  const extra = new Map(lista.filter((x) => gc && !x.clases.includes(g.clase.nombre)).map((x) => [x.id, (fuera?.ampliada.has(x.id) && fuera.titulo) || `Lista ampliada · ${g.subclase?.nombre ?? 'tu origen'}`]));

  // De los que comparten grupo solo se hace uno, también con una invocación o una metamagia de «Cambiar algo»
  const ocupados = new Map(cambios.filter((c) => c.grupo && d.cambios?.[c.id]).map((c) => [c.grupo!, c]));
  // El que la raza da una vez al día se puede aprender también con la clase: aquí cuenta como nuevo
  const tiene = habs.filter((h) => !vaAparte(h) || !lista.includes(fichaDe(cat, h)!)).map((h): ConjuroPropio => {
    const cambio = deConjuro.find((c) => c.salen.some((s) => s.h.id === h.id));
    const otro = cambio?.grupo ? ocupados.get(cambio.grupo) : undefined;
    const motivo = cambio?.salen.find((s) => s.h.id === h.id)?.motivo ?? (otro && otro !== cambio ? `Este nivel deja un solo cambio de este tipo, y ya has elegido «${otro.titulo}»` : undefined);
    const x = fichaDe(cat, h);
    return { h, nivel: x?.conjuro.nivel ?? h.conjuro?.nivel ?? 0, olvidado: !!cambio && saleDe(cambio, d.cambios?.[cambio.id])?.h.id === h.id, ...(x ? { x } : {}), ...(cambio ? { cambio } : {}), ...(motivo ? { motivo } : {}) };
  }).sort((a, b) => a.nivel - b.nivel || a.h.nombre.localeCompare(b.h.nombre, 'es'));

  const antes = maxAntes(g);
  return {
    modo: gc?.modo ?? 'conocidos', nivelMax, libre, anadidos, extra, tiene,
    huecos: huecos.map((h) => (guardado.has(h.id) ? { ...h, puesto: guardado.get(h.id) } : h)),
    lista: lista.sort((a, b) => a.conjuro.nivel - b.conjuro.nivel || a.nombre.localeCompare(b.nombre, 'es')),
    enOtroPaso, llegan: da.filter((x) => !enFicha.has(x.id)), estrena: nivelMax > antes ? nivelMax : null,
  };
}

/** El nivel de conjuro que alcanzaba esa clase un nivel antes. */
const maxAntes = (g: Ganancia) => (g.nivel <= 1 ? 0 : g.clase.conjuros ? nivelMaxConjuro(g.clase, g.nivel - 1) : nivelMaxTercio(g.nivel - 1));

/** Dominio de conjuros y Conjuros insignia: no dan conjuros nuevos, se eligen entre los del libro. */
const delLibro = (x: Pick<ConConjuros, 'id'>) => /:(spell-mastery|signature-spells)$/.test(x.id);

/** Qué conviene saber de un conjuro al elegirlo para un rasgo de este nivel: si ya lo tiene o si no está en su libro. */
export function marcaDeRasgo(cat: Catalogo, x: ConConjuros, s: EntradaConjuro, p: Personaje, d: DecisionesNivel): { bloqueado?: string; aviso?: string; extra?: string } {
  const tiene = (p.habilidades ?? []).some((h) => esConjuro(h) && !vaAparte(h) && fichaDe(cat, h)?.id === s.id), ahora = !!d.conjuros?.includes(s.id) || Object.values(d.cambios ?? {}).some((c) => c.conjuro === s.id);
  if (!delLibro(x)) return tiene ? { bloqueado: 'Ya lo tienes' } : ahora ? { bloqueado: 'Lo aprendes en el paso Conjuros' } : {};
  // [5.5e] Spell Mastery: «that have a casting time of an action»; en 2014 vale cualquiera
  if (cat.edicion === '2024' && x.id.endsWith(':spell-mastery') && !/^Acción(?! adicional)/.test(s.coste)) return { bloqueado: 'Tiene que lanzarse con una acción' };
  return tiene || ahora ? { extra: 'En tu libro' } : { aviso: 'No está en tu libro' };
}

// ── Elegir ──

const sinVacio = <T extends object>(x: T | undefined) => (x && Object.keys(x).length ? x : undefined);

/** Las decisiones con esos conjuros, cada uno en su hueco. */
function guardar(d: DecisionesNivel, m: MagiaNivel, puesto: Map<string, EntradaConjuro>, anadidos: EntradaConjuro[]): DecisionesNivel {
  const conjuros: string[] = [], rasgos = { ...d.conjurosRasgo }, cambios = { ...d.cambios };
  for (const h of m.huecos) if (h.tipo === 'rasgo') { const [, id] = h.id.split('|'); rasgos[id] = { ...rasgos[id], elegidos: {} }; }
  for (const h of m.huecos) {
    const x = puesto.get(h.id), [, id, i] = h.id.split('|');
    if (h.tipo === 'cambio') cambios[id] = { fuera: cambios[id].fuera, ...(x ? { conjuro: x.id } : {}) };
    else if (x && h.tipo === 'rasgo') rasgos[id] = { ...rasgos[id], elegidos: { ...rasgos[id].elegidos, [i]: [...(rasgos[id].elegidos?.[i] ?? []), x.id] } };
    else if (x) conjuros.push(x.id);
  }
  conjuros.push(...anadidos.map((x) => x.id));
  return { ...d, conjuros: conjuros.length ? conjuros : undefined, conjurosRasgo: sinVacio(rasgos), cambios: sinVacio(cambios) };
}

/** Quedan huecos en los que cabe algún conjuro de ese nivel. */
export const pideDe = (m: MagiaNivel, nivel: number) => m.huecos.some((h) => !h.puesto && m.lista.some((x) => x.conjuro.nivel === nivel && h.acepta(x)));

const puestosDe = (m: MagiaNivel) => m.huecos.flatMap((h) => (h.puesto ? [h.puesto] : []));

/** Aprende ese conjuro: va al hueco en el que quepa. */
export function aprender(m: MagiaNivel, d: DecisionesNivel, x: EntradaConjuro): DecisionesNivel {
  if (motivoAprender(m, x) || puestosDe(m).includes(x) || m.anadidos.includes(x)) return d;
  const todos = casar(m.huecos, [...puestosDe(m), x]);
  return todos ? guardar(d, m, todos, m.anadidos) : guardar(d, m, actuales(m), [...m.anadidos, x]);
}
const actuales = (m: MagiaNivel) => new Map(m.huecos.flatMap((h) => (h.puesto ? [[h.id, h.puesto] as const] : [])));

/** Quita uno de los elegidos en este nivel. */
export function soltar(m: MagiaNivel, d: DecisionesNivel, x: EntradaConjuro): DecisionesNivel {
  return guardar(d, m, casar(m.huecos, puestosDe(m).filter((y) => y !== x)) ?? new Map(), m.anadidos.filter((y) => y !== x));
}

/** Olvida uno de los que ya tenía (o se echa atrás). Los elegidos que ya no quepan se sueltan. */
export function olvidar(cat: Catalogo, g: Ganancia, p: Personaje, d: DecisionesNivel, x: ConjuroPropio): DecisionesNivel {
  if (!x.cambio || x.motivo) return d;
  const id = x.cambio.id, antes = magiaDeNivel(cat, g, p, d);
  const cambios = { ...d.cambios };
  if (x.olvidado) delete cambios[id]; else cambios[id] = { fuera: claveDe(x.h) };
  const con = { ...d, cambios: sinVacio(cambios) }, m = magiaDeNivel(cat, g, p, con);
  const van = puestosDe(antes);
  let puesto = casar(m.huecos, van);
  while (!puesto) { van.pop(); puesto = casar(m.huecos, van); }
  return guardar(con, m, puesto, m.anadidos);
}

/** Por qué no puede aprender ese conjuro ahora mismo, en una frase para quien juega; null si puede. */
export function motivoAprender(m: MagiaNivel, x: EntradaConjuro): string | null {
  if (m.tiene.some((y) => y.x?.id === x.id)) return 'Ya lo tienes';
  if (puestosDe(m).includes(x) || m.anadidos.includes(x)) return null;
  if (m.llegan.some((y) => y.id === x.id)) return 'Te lo da tu clase';
  if (m.enOtroPaso.has(x.id)) return 'Lo eliges en otro paso';
  if (m.libre && x.conjuro.nivel > 0) return null;
  const truco = x.conjuro.nivel === 0, valen = m.huecos.filter((h) => h.acepta(x));
  if (casar(m.huecos, [...puestosDe(m), x])) return null;
  // Lo que queda libre solo admite otra cosa (los de Erudito de evocación, de una escuela): decirlo, no mandar olvidar
  const libres = m.huecos.filter((h) => !h.puesto && h.tipo !== 'cambio' && h.truco === truco);
  if (libres.length && !libres.some((h) => h.acepta(x))) return `Te queda por aprender: ${libres.map((h) => h.titulo.charAt(0).toLowerCase() + h.titulo.slice(1)).filter((t, i, l) => l.indexOf(t) === i).join(' o ')}`;
  const queda = m.tiene.some((y) => y.cambio && !y.motivo && !y.olvidado && (y.nivel === 0) === truco && !m.huecos.some((h) => h.tipo === 'cambio' && h.sale?.id !== y.h.id && h.id === `cambio|${y.cambio!.id}`));
  if (queda) return truco ? 'Olvida antes un truco de los tuyos' : 'Olvida antes un conjuro de los tuyos';
  return valen.length ? (truco ? 'Ya has elegido todos los trucos' : 'Ya has elegido todos los conjuros') : 'No es de lo que aprendes ahora';
}
