// P3 (docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md): los rasgos que cambian una tirada ya hecha, hechos con las
// piezas de P2 (ajustesTirada.ts). La app enseña su botón solo cuando se puede usar en esa tirada y gasta lo suyo en la
// misma acción (la reacción, un uso, puntos, un espacio); quien juega decide si lo usa (automatizar los números, no las
// decisiones). Es una tabla: cada rasgo dice cuándo sale, qué hace y qué gasta (el formato que usará P4 para los
// rasgos caseros).
//
// Dónde salen:
//   · en la tarjeta de una tirada del registro, junto al «±» (ui/mesa/AjustarTirada.tsx);
//   · en la ventana de respuesta del golpe de una criatura (P1, ventanaRespuesta.ts): quien tiene un atajo que sirve
//     contra ese golpe (Suerte, Destello protector, Protección para un aliado, Púas plateadas…) hace que el golpe espere;
//   · al fallar una salvación pendiente (salvacionesPendientes.ts): Indomable, Alma de diamante, Suerte, Inspiración.
//
// Lo que sube la CA del objetivo (Duelista defensivo, Defensa gloriosa) se hace restando al ataque: da lo mismo para
// saber si impacta y la nota lo dice («Duelista defensivo: −3»).

import { normalizar } from './actor';
import { indiceD20, type AjusteTirada } from './ajustesTirada';
import { lanzarConjuro } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { total, type Seleccion, type Tirada } from './dados';
import { agotadoRecurso, gastar } from './economia';
import { edicionDe, edicionPj, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { espacioPara } from './reacciones';
import type { Caracteristica, Estado, HabilidadPj, Personaje } from './tipos';
import { quitarEfecto } from './uso';

export type IdAtajo =
  | 'inspiracion' | 'cortantes' | 'suerte' | 'puas' | 'doblar' | 'augurio' | 'indomable' | 'diamante' | 'pies' | 'presciencia'
  | 'destello' | 'sombra' | 'entropica' | 'proteccion' | 'duelista' | 'gloriosa' | 'desvio' | 'maniobra' | 'runico';

/** Lo que gasta: la marca (un efecto), usos o puntos de un rasgo, o un espacio para un conjuro. */
export type GastoAtajo =
  | { tipo: 'efecto'; efectoId: string }
  | { tipo: 'usos'; habilidadId: string; max: number; n?: number }
  | { tipo: 'conjuro'; habilidadId: string; nivel: number };

/** Lo que va en la acción: quién lo usa, qué gasta y si gasta su reacción. */
export type UsoAtajo = { personajeId: string; gastos: GastoAtajo[]; reaccion?: true };

export interface Atajo {
  id: IdAtajo;
  nombre: string;
  /** Lo que sale en el botón: «Inspiración +1d8». */
  etiqueta: string;
  titulo: string;
  /** Los dados que hay que tirar (en la mesa) antes de ajustar; sin ellos, el número ya se sabe (Duelista defensivo). */
  seleccion?: Seleccion;
  /** El ajuste con lo que salió en esos dados (0 si no hay dados). */
  ajuste: (n: number) => AjusteTirada;
  uso: UsoAtajo;
}

/** De quién es la tirada y para qué, para saber qué atajos salen. */
export interface ContextoTirada {
  t: Tirada;
  /** Quién la ha tirado (id de personaje o «dm»). */
  de: string;
  /** El ataque de una criatura que espera reacciones: a quién va. */
  contra?: string[];
  /** Ese ataque es cuerpo a cuerpo (Duelista defensivo). */
  cac?: boolean;
  /** Es una salvación con esta CD (Indomable, Alma de diamante: solo si falla). */
  salvacion?: { cd: number; car?: Caracteristica };
}

// ── Utilidades ──

const nivelClase = (p: Personaje, clase: RegExp) => p.clases.reduce((n, c) => (clase.test(normalizar(c.clase)) ? n + c.nivel : n), 0);
const BARDO = /^(bardo|bard)$/;
const GUERRERO = /^(guerrero|fighter)$/;
const MONJE = /^(monje|monk)$/;
const HECHICERO = /^(hechicero|sorcerer)$/;
const CLERIGO = /^(clerigo|cleric)$/;
/** El dado de inspiración del bardo: d6, d8 a nivel 5, d10 a 10, d12 a 15. */
export const dadoBardo = (nivel: number) => (nivel >= 15 ? 12 : nivel >= 10 ? 10 : nivel >= 5 ? 8 : 6);
const es = (re: RegExp) => (h: Pick<HabilidadPj, 'nombre'>) => re.test(normalizar(h.nombre));
const esInspiracion = (nombre: string) => /^(inspiracion bardica|bardic inspiration)/.test(normalizar(nombre));
const quedan = (h: HabilidadPj, max: number) => h.usos ?? h.usosMax ?? max;
const mod = (e: Estado, p: Personaje, c: Caracteristica) => hoja(e, p).mod[c];
const tiradaSalvacion = (c: ContextoTirada) => !!c.salvacion || /salvaci|saving throw/i.test(c.t.motivo ?? '');
const esPj = (e: Estado, id: string) => e.personajes.some((p) => p.id === id);

/** Un rasgo con usos propios (Destello protector: SAB veces): el rasgo, cuántos le quedan y el gasto. */
function conUsos(p: Personaje, re: RegExp, max: number): { h: HabilidadPj; q: number; gasto: GastoAtajo } | null {
  const h = (p.habilidades ?? []).find(es(re));
  if (!h) return null;
  const q = quedan(h, max);
  return q > 0 ? { h, q, gasto: { tipo: 'usos', habilidadId: h.id, max } } : null;
}

/** Los puntos de un recurso (hechicería, ki o foco): el rasgo que los cuenta, si le quedan `n`. */
function conPuntos(p: Personaje, re: RegExp, max: number, n: number): { q: number; gasto: GastoAtajo } | null {
  const h = (p.habilidades ?? []).find(es(re));
  if (!h) return null;
  const q = quedan(h, max);
  return q >= n ? { q, gasto: { tipo: 'usos', habilidadId: h.id, max, n } } : null;
}
const PUNTOS_HECHICERIA = /^(puntos? de hechiceria|sorcery points?|fuente de magia|font of magic)/;
const PUNTOS_KI = /^(ki|puntos? de (ki|foco|enfoque|concentracion)|(ki|focus) points?)$/;

const sel = (caras: number) => ({ [`d${caras}`]: 1 }) as Seleccion;
const desventaja = (n: number): AjusteTirada => ({ tipo: 'modo', modo: 'desventaja', valor: n });

// ── Cuándo y qué ──

/** Los atajos que este personaje puede usar ahora en esa tirada. */
export function atajosPara(e: Estado, personajeId: string, c: ContextoTirada): Atajo[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || p.pvActual <= 0) return [];
  const ed: Edicion = edicionPj(e, p);
  const mia = c.de === p.id;
  const contraMi = !!c.contra?.includes(p.id);
  const contraAliado = !!c.contra?.length && !contraMi && c.contra.some((id) => esPj(e, id));
  const deCriatura = !esPj(e, c.de);
  const d20 = indiceD20(c.t) >= 0;
  const salv = tiradaSalvacion(c);
  const falla = !!c.salvacion && total(c.t) < c.salvacion.cd;
  const reaccion = !agotadoRecurso(e, p.id, 'reaccion');
  const habs = p.habilidades ?? [];
  const r: Atajo[] = [];
  const sumar = (n: number, dados?: string): AjusteTirada => ({ tipo: 'sumar', n, ...(dados ? { dados } : {}) });
  const uso = (gastos: GastoAtajo[], conReaccion = false): UsoAtajo => ({ personajeId: p.id, gastos, ...(conReaccion ? { reaccion: true as const } : {}) });
  // Contra el golpe que espera, a quién protege (para el texto)
  const aQuien = contraMi ? 'a ti' : 'a tu aliado';

  // Inspiración bárdica que lleva encima: en una tirada suya con d20
  const insp = (p.efectos ?? []).find((x) => esInspiracion(x.nombre));
  if (insp && mia && d20) {
    const caras = Number(insp.modificadores.map((m) => ('texto' in m ? m.texto ?? '' : '')).join(' ').match(/1d(\d+)/)?.[1] ?? 6);
    r.push({
      id: 'inspiracion', nombre: 'Inspiración bárdica', etiqueta: `Inspiración +1d${caras}`, titulo: `Gasta tu inspiración bárdica: suma 1d${caras}`,
      seleccion: sel(caras), ajuste: (n) => sumar(n, `1d${caras}`), uso: uso([{ tipo: 'efecto', efectoId: insp.id }]),
    });
  }

  // Palabras cortantes (reacción, un uso de Inspiración bárdica): ataque, prueba o daño de una criatura, no salvaciones
  const bardica = habs.find((h) => esInspiracion(h.nombre));
  const nb = nivelClase(p, BARDO);
  if (reaccion && deCriatura && !salv && bardica && nb && habs.some(es(/^(cutting words|palabras cortantes|palabras hirientes)$/))) {
    const max = Math.max(1, mod(e, p, 'car'));
    const q = quedan(bardica, max);
    if (q > 0) {
      const caras = dadoBardo(nb);
      r.push({
        id: 'cortantes', nombre: 'Palabras cortantes', etiqueta: `Palabras cortantes −1d${caras}`, titulo: `Reacción: gasta una Inspiración bárdica (te quedan ${q}) y resta 1d${caras}`,
        seleccion: sel(caras), ajuste: (n) => sumar(-n, `1d${caras}`), uso: uso([{ tipo: 'usos', habilidadId: bardica.id, max }], true),
      });
    }
  }

  // Suerte (la dote; no el rasgo del mediano, que no gasta nada): en lo suyo con d20 o en el ataque contra él
  const suerte = habs.find((h) => es(/^(lucky|suerte|afortunado)$/)(h) && (h.tipo === 'dote' || h.usosMax !== undefined));
  if (suerte && d20 && (mia || contraMi)) {
    const max = ed === '2024' ? hoja(e, p).competencia.total : 3;
    const q = quedan(suerte, max);
    const yaTiene = ed === '2024' && c.t.modo === (mia ? 'ventaja' : 'desventaja');
    if (q > 0 && !yaTiene) {
      r.push({
        id: 'suerte', nombre: 'Suerte', etiqueta: `Suerte (${q})`,
        titulo: `Gasta un punto de suerte (te quedan ${q}): ${ed === '2024' ? (mia ? 'ventaja' : 'desventaja a quien te ataca') : (mia ? 'otro d20, te quedas el mejor' : 'otro d20, se queda el peor')}`,
        seleccion: { d20: 1 },
        ajuste: (n) => (ed === '2024' ? { tipo: 'modo', modo: mia ? 'ventaja' : 'desventaja', valor: n } : { tipo: 'repetir', valor: n, quedar: mia ? 'mayor' : 'menor' }),
        uso: uso([{ tipo: 'usos', habilidadId: suerte.id, max }]),
      });
    }
  }

  // Púas plateadas (conjuro de nivel 1, reacción): una criatura acierta o supera; repite y se queda el peor
  const puas = habs.find((h) => h.conjuro && es(/^(silvery barbs|puas plateadas|puas de plata)$/)(h));
  if (puas && reaccion && deCriatura && d20) {
    const espacio = puas.conjuro!.innato ? (puas.usosMax == null || (puas.usos ?? puas.usosMax) > 0) : !!espacioPara(p, 1, espaciosDeObjetos(e, p), edicionDe(e));
    if (espacio) {
      r.push({
        id: 'puas', nombre: 'Púas plateadas', etiqueta: 'Púas plateadas', titulo: 'Reacción y un espacio de nivel 1: repite el d20 y se queda el peor',
        seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'menor' }), uso: uso([{ tipo: 'conjuro', habilidadId: puas.id, nivel: 1 }], true),
      });
    }
  }

  // Doblar la suerte (Magia salvaje, reacción y puntos de hechicería): ±1d4 a la tirada de otro
  if (reaccion && !mia && d20 && habs.some(es(/^(bend luck|doblar la suerte|torcer la suerte)$/))) {
    const coste = ed === '2024' ? 1 : 2;
    const pts = conPuntos(p, PUNTOS_HECHICERIA, nivelClase(p, HECHICERO), coste);
    if (pts) {
      const signo = esPj(e, c.de) ? 1 : -1;
      r.push({
        id: 'doblar', nombre: 'Doblar la suerte', etiqueta: `Doblar la suerte ${signo > 0 ? '+' : '−'}1d4`, titulo: `Reacción y ${coste} ${coste === 1 ? 'punto' : 'puntos'} de hechicería (te quedan ${pts.q}): ${signo > 0 ? 'suma' : 'resta'} 1d4`,
        seleccion: sel(4), ajuste: (n) => sumar(signo * n, '1d4'), uso: uso([pts.gasto], true),
      });
    }
  }

  // Augurio cósmico (Círculo de las estrellas, reacción, SAB veces): ±1d6 a cualquier tirada con d20
  const augurio = reaccion && d20 ? conUsos(p, /^(cosmic omen|augurio cosmico|presagio cosmico)$/, Math.max(1, mod(e, p, 'sab'))) : null;
  if (augurio) {
    const signo = mia || esPj(e, c.de) ? 1 : -1;
    r.push({
      id: 'augurio', nombre: 'Augurio cósmico', etiqueta: `Augurio ${signo > 0 ? '+' : '−'}1d6`, titulo: `Reacción (te quedan ${augurio.q}): ${signo > 0 ? 'suma' : 'resta'} 1d6`,
      seleccion: sel(6), ajuste: (n) => sumar(signo * n, '1d6'), uso: uso([augurio.gasto], true),
    });
  }

  // Indomable (guerrero): repite una salvación fallada; 2024 suma su nivel de guerrero
  if (mia && falla) {
    const ng = nivelClase(p, GUERRERO);
    const ind = conUsos(p, /^(indomitable|indomable)$/, ng >= 17 ? 3 : ng >= 13 ? 2 : 1);
    if (ind) {
      const mas = ed === '2024' ? ng : 0;
      r.push({
        id: 'indomable', nombre: 'Indomable', etiqueta: `Indomable (${ind.q})`, titulo: `Repite la salvación${mas ? ` y suma ${mas}` : ''} (te quedan ${ind.q}); cuenta la nueva`,
        seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo', ...(mas ? { mas } : {}) }), uso: uso([ind.gasto]),
      });
    }
  }

  // Alma de diamante (2014) / Superviviente disciplinado (2024): un punto de ki o foco, repite la salvación fallada
  if (mia && falla && habs.some(es(/^(diamond soul|alma de diamante|disciplined survivor|superviviente disciplinado)$/))) {
    const pts = conPuntos(p, PUNTOS_KI, nivelClase(p, MONJE), 1);
    if (pts) {
      r.push({
        id: 'diamante', nombre: ed === '2024' ? 'Superviviente disciplinado' : 'Alma de diamante', etiqueta: `Repetir (1 ${ed === '2024' ? 'foco' : 'ki'})`,
        titulo: `Gasta 1 punto (te quedan ${pts.q}) y repite la salvación; cuenta la nueva`,
        seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo' }), uso: uso([pts.gasto]),
      });
    }
  }

  // Pies afortunados (harengon, reacción): +1d4 a una salvación de DES fallada
  const harengon = habs.some(es(/^(lucky footwork|pies afortunados|paso afortunado)$/)) || /harengon/.test(normalizar(p.raza));
  if (harengon && reaccion && mia && falla && c.salvacion?.car === 'des') {
    r.push({ id: 'pies', nombre: 'Pies afortunados', etiqueta: 'Pies afortunados +1d4', titulo: 'Reacción: suma 1d4 a la salvación de DES', seleccion: sel(4), ajuste: (n) => sumar(n, '1d4'), uso: uso([], true) });
  }

  // Momento de presciencia (conjuro de nivel 8, reacción): tu d20 fallado pasa a 20, o el ataque contra ti a 1
  const presciencia = habs.find((h) => h.conjuro && es(/^(moment of prescience|momento de presciencia)$/)(h));
  if (presciencia && reaccion && d20 && ((mia && (falla || !c.salvacion)) || contraMi)) {
    const hay = presciencia.conjuro!.innato || !!espacioPara(p, 8, espaciosDeObjetos(e, p), edicionDe(e));
    if (hay) {
      r.push({
        id: 'presciencia', nombre: 'Momento de presciencia', etiqueta: mia ? 'Presciencia: 20' : 'Presciencia: 1', titulo: `Reacción y un espacio de nivel 8: ${mia ? 'tu d20 pasa a 20' : 'el d20 del ataque pasa a 1'}`,
        ajuste: () => ({ tipo: 'valor', valor: mia ? 20 : 1 }), uso: uso([{ tipo: 'conjuro', habilidadId: presciencia.id, nivel: 8 }], true),
      });
    }
  }

  // ── Contra el golpe de una criatura que espera ──
  if (!reaccion || !d20 || (!contraMi && !contraAliado)) return r;

  // Destello protector (dominio de la Luz, SAB veces): desventaja al ataque; a un aliado, 2024 o el Destello mejorado
  const nc = nivelClase(p, CLERIGO);
  const destello = conUsos(p, /^(warding flare|destello protector|destello de proteccion)$/, Math.max(1, mod(e, p, 'sab')));
  if (destello && c.t.modo !== 'desventaja' && (contraMi || ed === '2024' || nc >= 6)) {
    r.push({
      id: 'destello', nombre: 'Destello protector', etiqueta: `Destello (${destello.q})`, titulo: `Reacción (te quedan ${destello.q}): desventaja al ataque ${aQuien}`,
      seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([destello.gasto], true),
    });
  }
  // Esquiva sombría (Acechador en la penumbra) y Guarda entrópica (Primigenio, una por descanso): desventaja al de ti
  if (contraMi && c.t.modo !== 'desventaja' && habs.some(es(/^(shadowy dodge|esquiva sombria|esquiva umbria)$/))) {
    r.push({ id: 'sombra', nombre: 'Esquiva sombría', etiqueta: 'Esquiva sombría', titulo: 'Reacción: desventaja a este ataque', seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([], true) });
  }
  const entropica = contraMi && c.t.modo !== 'desventaja' ? conUsos(p, /^(entropic ward|guarda entropica|proteccion entropica)$/, 1) : null;
  if (entropica) {
    r.push({ id: 'entropica', nombre: 'Guarda entrópica', etiqueta: 'Guarda entrópica', titulo: 'Reacción (una por descanso): desventaja a este ataque', seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([entropica.gasto], true) });
  }
  // Estilo de combate Protección: con escudo, desventaja al ataque a un aliado a 5 pies
  if (contraAliado && c.t.modo !== 'desventaja' && habs.some(es(/^(protection|proteccion)$/))) {
    r.push({ id: 'proteccion', nombre: 'Protección', etiqueta: 'Protección', titulo: 'Reacción (con escudo, a 5 pies): desventaja al ataque a tu aliado', seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([], true) });
  }
  // Duelista defensivo: +competencia a la CA contra un ataque cuerpo a cuerpo
  if (contraMi && c.cac && habs.some(es(/^(defensive duelist|duelista defensivo)$/))) {
    const b = hoja(e, p).competencia.total;
    r.push({ id: 'duelista', nombre: 'Duelista defensivo', etiqueta: `Duelista +${b} CA`, titulo: `Reacción (con un arma sutil): +${b} a la CA contra este ataque`, ajuste: () => sumar(-b), uso: uso([], true) });
  }
  // Defensa gloriosa (Juramento de gloria, CAR veces): +CAR a la CA, a ti o a un aliado a 10 pies
  const gloriosa = conUsos(p, /^(glorious defense|defensa gloriosa)$/, Math.max(1, mod(e, p, 'car')));
  if (gloriosa) {
    const b = Math.max(1, mod(e, p, 'car'));
    r.push({ id: 'gloriosa', nombre: 'Defensa gloriosa', etiqueta: `Defensa gloriosa +${b} CA`, titulo: `Reacción (te quedan ${gloriosa.q}): +${b} a la CA ${aQuien} contra este ataque`, ajuste: () => sumar(-b), uso: uso([gloriosa.gasto], true) });
  }
  // Desvío arcano (Magia de guerra): +2 a la CA
  if (contraMi && habs.some(es(/^(arcane deflection|desvio arcano)$/))) {
    r.push({ id: 'desvio', nombre: 'Desvío arcano', etiqueta: 'Desvío arcano +2 CA', titulo: 'Reacción: +2 a la CA contra este ataque (hasta tu próximo turno, solo trucos)', ajuste: () => sumar(-2), uso: uso([], true) });
  }
  // Maniobra protectora (Caballero, CON veces): +1d8 a la CA, a ti o a un aliado a 5 pies
  const maniobra = conUsos(p, /^(warding maneuver|maniobra protectora|maniobra defensiva)$/, Math.max(1, mod(e, p, 'con')));
  if (maniobra) {
    r.push({ id: 'maniobra', nombre: 'Maniobra protectora', etiqueta: 'Maniobra +1d8 CA', titulo: `Reacción (te quedan ${maniobra.q}): +1d8 a la CA ${aQuien}`, seleccion: sel(8), ajuste: (n) => sumar(-n, '1d8'), uso: uso([maniobra.gasto], true) });
  }
  // Escudo rúnico (Caballero rúnico, competencia veces): el ataque a un aliado se repite y cuenta el nuevo
  const runico = contraAliado ? conUsos(p, /^(runic shield|escudo runico)$/, hoja(e, p).competencia.total) : null;
  if (runico) {
    r.push({ id: 'runico', nombre: 'Escudo rúnico', etiqueta: `Escudo rúnico (${runico.q})`, titulo: 'Reacción: el ataque a tu aliado se repite y cuenta el nuevo', seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo' }), uso: uso([runico.gasto], true) });
  }
  return r;
}

// ── Gastar ──

/** Gasta lo del atajo (y la reacción). Falla si ya no está: la marca se usó, no quedan usos, ni espacio, ni reacción. */
export function gastarAtajo(e: Estado, u: UsoAtajo): Estado {
  const id = u.personajeId;
  const p0 = e.personajes.find((x) => x.id === id);
  if (!p0) throw new Error('Ese personaje ya no está');
  let r = e;
  if (u.reaccion) {
    if (agotadoRecurso(r, id, 'reaccion')) throw new Error(`${p0.nombre} ya ha gastado su reacción`);
    r = gastar(r, id, 'reaccion');
  }
  for (const g of u.gastos) {
    const p = r.personajes.find((x) => x.id === id)!;
    if (g.tipo === 'efecto') {
      if (!(p.efectos ?? []).some((x) => x.id === g.efectoId)) throw new Error('Esa inspiración ya se ha usado');
      r = quitarEfecto(r, id, g.efectoId);
      continue;
    }
    const h = (p.habilidades ?? []).find((x) => x.id === g.habilidadId);
    if (!h) throw new Error('Ese rasgo ya no está');
    if (g.tipo === 'conjuro') {
      const espacio = espacioPara(p, g.nivel, espaciosDeObjetos(r, p), edicionDe(r));
      if (!espacio && !h.conjuro?.innato) throw new Error(`No te quedan espacios para ${h.nombre}`);
      r = lanzarConjuro(r, id, h.id, espacio ?? { nivel: 0 });
      continue;
    }
    const n = g.n ?? 1;
    const q = quedan(h, g.max);
    if (q < n) throw new Error(`No te quedan ${n > 1 ? 'puntos' : 'usos'} de ${h.nombre}`);
    r = {
      ...r,
      personajes: r.personajes.map((x) => (x.id !== id ? x
        : { ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, usosMax: y.usosMax ?? g.max, usos: q - n } : y)) })),
    };
  }
  return r;
}
