// Descansos [5e]: los dados de golpe de cada personaje (uno por nivel, del tipo de su clase, con multiclase),
// lo que cura gastarlos en un descanso corto y lo que devuelve uno largo según la edición de la party. Aquí se
// junta además todo lo demás que pasa al descansar y vive en su módulo: hambre (reglas.ts), cargas y usos
// (uso.ts), efectos que acaban, espacios de conjuro (conjuros.ts) y agotamiento (condiciones.ts).

import { datosDeClase } from './rasgosCaseros';
import { descansarAgotamiento } from './condiciones';
import { descansarEspacios, recuperaEspacios } from './conjuros';
import { azar, type TipoDado } from './dados';
import { edicionPj, type Edicion } from './ediciones';
import { usa } from './herramientas';
import { darHeroica, heroicaAlDescansar } from './inspiracionHeroica';
import { permitirCambioTrasDescanso } from './elegirRaza';
import { hoja } from './hoja';
import { quemarLuces } from './luzMano';
import { reglasMesaDe, segundosDescanso } from './reglasMesa';
import { esCierraHeridas } from './pasivasObjeto';
import { rasgoRacial } from './pasivasRaza';
import { norm } from './texto';
import { cambiarPv } from './personajes';
import { dadoDeGolpe, temporalesGanados } from './pasivasDote';
import { clasesDeRegla, descansar as descansarHambre, primerNombre } from './reglas';
import type { EfectoTemporal, Estado, Personaje } from './tipos';
import { aplicarRecarga, descansarEfectos, prepararRecarga, type Descanso, type PlanRecarga } from './uso';
import { conPersonaje as fijar } from './conPersonaje';

/** El rasgo Presagio del adivino (no Presagio mayor, que solo añade un dado). */
export const esPresagio = (nombre: string) => /^(portent|presagio)$/i.test(nombre.trim());

export type { Descanso };

export type Caras = 4 | 6 | 8 | 10 | 12 | 20;

type ConClases = Pick<Personaje, 'clases' | 'dadosGolpeUsados'> & Partial<Pick<Personaje, 'clasesCaseras'>>;

/** El de una clase casera lo dice ella; una escrita a mano, sin ficha, usa el d8, el más común. */
export const dadoDeClase = (p: Partial<Pick<Personaje, 'clasesCaseras'>>, c: Personaje['clases'][number]): Caras => datosDeClase(p, c)?.dadoGolpe ?? 8;

export type GrupoDados = { caras: Caras; total: number; usados: number };

/** Sus dados de golpe agrupados por tipo, del más grande al más pequeño. */
export function dadosGolpeDe(p: ConClases): GrupoDados[] {
  const total = new Map<Caras, number>();
  for (const c of p.clases) {
    const caras = dadoDeClase(p, c);
    total.set(caras, (total.get(caras) ?? 0) + Math.max(0, Math.floor(c.nivel || 0)));
  }
  return [...total.entries()]
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => b - a)
    .map(([caras, n]) => ({ caras, total: n, usados: Math.min(n, Math.max(0, Math.floor(p.dadosGolpeUsados?.[caras] ?? 0))) }));
}

export const dadosQuedan = (p: ConClases) => dadosGolpeDe(p).reduce((s, g) => s + g.total - g.usados, 0);

const usadosDe = (grupos: GrupoDados[]) => {
  const r: Record<string, number> = {};
  for (const g of grupos) if (g.usados > 0) r[g.caras] = g.usados;
  return Object.keys(r).length ? r : undefined;
};


/** Gasta (positivo) o devuelve (−1) a mano dados de golpe de ese tipo. Lanza un error si no quedan. */
export function gastarDadoGolpe(e: Estado, personajeId: string, caras: number, delta: number): Estado {
  return fijar(e, personajeId, (p) => {
    const grupos = dadosGolpeDe(p);
    const g = grupos.find((x) => x.caras === caras);
    if (!g) throw new Error(`No tiene dados de golpe d${caras}`);
    if (delta > 0 && g.usados + delta > g.total) throw new Error(`No le quedan dados de golpe d${caras}`);
    g.usados = Math.max(0, g.usados + delta);
    return { ...p, dadosGolpeUsados: usadosDe(grupos) };
  });
}

/** Cuántos dados de cada tipo gasta un personaje en un descanso corto. */
export type GastoDados = Partial<Record<Caras, number>>;

/**
 * [5e] Cada dado de golpe cura lo que salga más el modificador de CON. En 2014 el total de cada dado no baja
 * de 0; en 2024, de 1.
 */
export const MIN_POR_DADO: Record<Edicion, number> = { '2014': 0, '2024': 1 };

/** Los dados de golpe que tira un personaje en un descanso corto, ya tirados. */
export interface CuraDados {
  personajeId: string;
  dados: { tipo: TipoDado; valor: number }[];
  /** CON por cada dado (lo que se ve en la mesa). */
  modificador: number;
  /** Lo que cura de verdad, con el mínimo por dado de la edición. */
  cura: number;
  /** De eso, lo que le ha dado la Canción de descanso de un bardo. */
  cancion?: number;
}

/** Tira los dados de golpe que gasta (recortados a los que le quedan); null si no gasta ninguno. */
export function tirarDadosGolpe(e: Estado, p: Personaje, gasto: GastoDados, generar: (caras: number) => number = azar): CuraDados | null {
  const h = hoja(e, p), con = h.mod.con, doble = h.activos.some(esCierraHeridas) ? 2 : 1;
  const min = MIN_POR_DADO[edicionPj(e, p)];
  const sangreNegra = !!rasgoRacial(p, /^black blood healing$/);
  const dados: CuraDados['dados'] = [];
  let cura = 0;
  for (const g of dadosGolpeDe(p)) {
    const n = Math.max(0, Math.min(g.total - g.usados, Math.floor(gasto[g.caras] ?? 0)));
    for (let i = 0; i < n; i++) {
      let valor = generar(g.caras);
      // [2014] Black Blood Healing (verdan): «When you roll a 1 or 2 on any Hit Die … you can reroll the die and must use the new roll»
      if (sangreNegra && valor <= 2) valor = generar(g.caras);
      // Durable (2014), Bloodlust, Boon of Bountiful Health (pasivasDote.ts)
      const d = dadoDeGolpe(p, edicionPj(e, p), valor, g.caras, con, min);
      dados.push({ tipo: `d${g.caras}`, valor: d.valor });
      cura += d.cura * doble;
    }
  }
  return dados.length ? { personajeId: p.id, dados, modificador: con * dados.length, cura } : null;
}

/**
 * [2014] Song of Rest: «If you or any friendly creatures who can hear your performance regain hit points by spending Hit Dice at
 * the end of the short rest, each of those creatures regains an extra 1d6 hit points»: 1d8 en el nivel 9, 1d10 en el 13 y 1d12 en
 * el 17. Las caras del mejor bardo que descansa con ellos; null sin ninguno.
 */
export function cancionDescanso(pjs: readonly Personaje[]): number | null {
  const caras = pjs.filter((p) => p.pvActual > 0 && p.habilidades?.some((h) => !h.conjuro && /^song of rest\b/.test(norm(h.nombre)))).map((p) => {
    const n = clasesDeRegla(p).reduce((t, c) => (/^(?:bardo|bard)$/.test(norm(c.clase)) ? t + c.nivel : t), 0);
    return n >= 17 ? 12 : n >= 13 ? 10 : n >= 9 ? 8 : 6;
  });
  return caras.length ? Math.max(...caras) : null;
}

/** Marca esos dados como gastados y cura lo que salió (sin pasar del máximo). */
function aplicarCura(e: Estado, c: CuraDados): Estado {
  const p = e.personajes.find((x) => x.id === c.personajeId);
  if (!p) return e;
  const grupos = dadosGolpeDe(p);
  for (const d of c.dados) {
    const g = grupos.find((x) => `d${x.caras}` === d.tipo);
    // Si ese dado ya se gastó (otro descanso pedido mientras rodaban los dados), no cura dos veces
    if (!g || g.usados >= g.total) throw new Error(`${primerNombre(p.nombre)} ya no tiene dados de golpe ${d.tipo} sin gastar`);
    g.usados += 1;
  }
  const conDados = fijar(e, p.id, (x) => ({ ...x, dadosGolpeUsados: usadosDe(grupos) }));
  return cambiarPv(conDados, p.id, c.cura).estado;
}

/**
 * [5e] Cuántos dados de golpe devuelve un descanso largo: en 2014, la mitad del total (al menos 1); en 2024,
 * todos. Vuelven primero los más grandes.
 */
export function recuperarDados(p: Personaje, edicion: Edicion): { dadosGolpeUsados: Personaje['dadosGolpeUsados']; recuperados: number } {
  const grupos = dadosGolpeDe(p);
  const total = grupos.reduce((s, g) => s + g.total, 0);
  let quedan = edicion === '2024' ? total : Math.max(1, Math.floor(total / 2));
  let recuperados = 0;
  for (const g of grupos) {
    const n = Math.min(g.usados, quedan);
    g.usados -= n;
    quedan -= n;
    recuperados += n;
  }
  return { dadosGolpeUsados: usadosDe(grupos), recuperados };
}

/** [5e] Para empezar un descanso largo hace falta tener al menos 1 PV. */
export const motivoSinDescansoLargo = (p: Pick<Personaje, 'pvActual'>) => (p.pvActual <= 0 ? 'con 0 PV no puede empezarlo' : null);

/** [5e] Quién no puede empezar el descanso: el largo pide 1 PV en las dos ediciones; [5.5e] el corto también. */
export const motivoSinDescanso = (p: Pick<Personaje, 'pvActual'>, tipo: Descanso, edicion: Edicion) =>
  (tipo === 'largo' || edicion === '2024' ? motivoSinDescansoLargo(p) : null);

/**
 * [5e] Al acabar un descanso largo: todos los PV, fuera los temporales y los dados de golpe que toquen.
 * Va después del agotamiento: en 2014 el nivel 4 divide los PV máximos y bajarlo los devuelve.
 */
function descansoLargoPv(e: Estado, ids: string[]): Estado {
  return {
    ...e,
    personajes: e.personajes.map((p) => {
      if (!ids.includes(p.id)) return p;
      const max = hoja(e, p).pvMax.total;
      return { ...p, pvActual: Math.max(p.pvActual, max), pvTemporales: undefined, dadosGolpeUsados: recuperarDados(p, edicionPj(e, p)).dadosGolpeUsados };
    }),
  };
}

// ── Plan completo ──────────────────────────────────────────────────

export interface PlanDescanso {
  tipo: Descanso;
  /** Quien descansa de verdad. */
  hechos: string[];
  /** Quien no puede (hambre, 0 PV: en el largo siempre, en el corto en 2024) y por qué. */
  bloqueados: { id: string; motivo: string }[];
  recarga: PlanRecarga;
  /** Dados de golpe gastados en un descanso corto, ya tirados. */
  curas: CuraDados[];
  /** Qué recupera cada uno, para el aviso: «Aldric: PV 12 → 30». */
  textos: string[];
  /** Efectos que se acaban. */
  terminados: string[];
  /** Presagio (Portent): los d20 que guarda cada adivino al acabar un descanso largo. */
  presagios?: { personajeId: string; habilidadId: string; dados: number[] }[];
  /** PV temporales con los que acaba cada uno (Celestial Resilience). */
  temporales?: Record<string, number>;
  /** Quién acaba con Inspiración heroica (humano de 2024). */
  heroicas?: string[];
}

/**
 * Lo que pasa si descansan esos personajes. Los números al azar (cargas con dados, dados de golpe) se sacan
 * aquí una vez, para que repetir el cambio al sincronizar dé lo mismo.
 */
/** «Warlock level plus your Charisma modifier» para él; a los demás (cinco como mucho), la mitad del nivel más su Carisma. */
export function resistenciaCelestial(e: Estado, p: Personaje, conQuien: readonly string[]): [string, number][] {
  const nivel = clasesDeRegla(p).reduce((n, c) => (/^(?:brujo|warlock)$/.test(norm(c.clase)) ? n + c.nivel : n), 0), car = hoja(e, p).mod.car;
  const otros = conQuien.filter((id) => id !== p.id).slice(0, 5);
  return [[p.id, nivel + car] as [string, number], ...otros.map((id): [string, number] => [id, Math.floor(nivel / 2) + car])].filter(([, n]) => n > 0);
}

/**
 * Cómo se llama a cada uno en el resumen del descanso: por su primer nombre, salvo que otro personaje de la party lo
 * comparta («Mérida» y «Mérida de DunBroch», al cambiar de personaje): entonces, entero. La ventana reparte las líneas
 * por este nombre.
 */
export function nombreEnDescanso(e: Pick<Estado, 'personajes'>, p: Pick<Personaje, 'id' | 'nombre'>): string {
  const corto = primerNombre(p.nombre);
  return e.personajes.some((x) => x.id !== p.id && primerNombre(x.nombre) === corto) ? p.nombre.trim() : corto;
}

export function prepararDescanso(
  e: Estado, ids: string[], tipo: Descanso, gastos: Record<string, GastoDados> = {},
  rng?: () => number, generar: (caras: number) => number = azar,
): PlanDescanso {
  const hambre = usa(e, 'hambre');
  const porHambre = descansarHambre(e, ids, tipo, hambre).bloqueados;
  const bloqueados: PlanDescanso['bloqueados'] = [];
  const hechos: string[] = [];
  for (const id of ids) {
    const p = e.personajes.find((x) => x.id === id);
    if (!p) continue;
    const motivo = porHambre.includes(id) ? 'no tiene saciedad suficiente' : motivoSinDescanso(p, tipo, edicionPj(e, p));
    if (motivo) bloqueados.push({ id, motivo });
    else hechos.push(id);
  }

  const recarga = prepararRecarga(e, hechos, tipo, rng);
  // [5e] Lo que se acaba mientras descansan: los efectos y las antorchas o lámparas que siguen encendidas (luzMano.ts)
  const terminados = [...descansarEfectos(e, hechos, tipo).terminados, ...quemarLuces(e, segundosDescanso(reglasMesaDe(e).descansos, tipo)).acabadas];
  const pjs = e.personajes.filter((p) => hechos.includes(p.id));
  const cancion = tipo === 'corto' ? cancionDescanso(pjs) : null;
  const curas = tipo === 'corto'
    ? pjs.map((p) => tirarDadosGolpe(e, p, gastos[p.id] ?? {}, generar)).filter((c): c is CuraDados => !!c).map((c): CuraDados => {
      const n = cancion && c.cura > 0 ? generar(cancion) : 0;
      return n ? { ...c, cura: c.cura + n, cancion: n } : c;
    })
    : [];

  const textos: string[] = [];
  // Los PV máximos con los que se despierta: sin el agotamiento y los efectos que se acaban, y con el hambre de después
  const dormidos = descansarEfectos(descansarHambre(e, hechos, tipo, hambre).estado, hechos, tipo).estado;
  const tras = tipo === 'largo' ? descansarAgotamiento(dormidos, hechos) : dormidos;
  for (const p of pjs) {
    const n = nombreEnDescanso(e, p);
    const alDespertar = hoja(tras, tras.personajes.find((x) => x.id === p.id)!);
    const max = alDespertar.pvMax.total;
    if (alDespertar.saciedad.pvMitad && !hoja(e, p).saciedad.pvMitad) textos.push(`${n}: se queda sin saciedad, PV máximos ${max} hasta que coma`);
    if (tipo === 'largo') {
      if (p.pvActual < max) textos.push(`${n}: PV ${p.pvActual} → ${max}`);
      const dados = recuperarDados(p, edicionPj(e, p)).recuperados;
      if (dados) textos.push(`${n}: ${dados} ${dados === 1 ? 'dado' : 'dados'} de golpe`);
      if (p.agotamiento) textos.push(`${n}: agotamiento ${p.agotamiento} → ${p.agotamiento - 1}`);
    }
    const c = curas.find((x) => x.personajeId === p.id);
    if (c) textos.push(`${n}: +${c.cura} PV (${c.dados.length} ${c.dados.length === 1 ? 'dado' : 'dados'} de golpe${c.cancion ? ` y +${c.cancion} de la Canción de descanso` : ''})`);
    if (recuperaEspacios(p, tipo)) textos.push(`${n}: espacios de conjuro`);
  }
  textos.push(...recarga.textos);
  // [5e] Presagio: al acabar un descanso largo, dos d20 guardados (tres con Presagio mayor, mago 14)
  const presagios: NonNullable<PlanDescanso['presagios']> = [];
  if (tipo === 'largo') {
    for (const p of pjs) {
      const h = (p.habilidades ?? []).find((x) => esPresagio(x.nombre));
      if (!h) continue;
      const mayor = (p.habilidades ?? []).some((x) => /^(greater portent|presagio mayor)$/i.test(x.nombre.trim()));
      const dados = Array.from({ length: mayor ? 3 : 2 }, () => generar(20));
      presagios.push({ personajeId: p.id, habilidadId: h.id, dados });
      textos.push(nombreEnDescanso(e, p) + ': Presagio ' + dados.join(', '));
    }
  }
  // [5e, las dos ediciones] Celestial Resilience: PV temporales al acabar cualquier descanso, para él y hasta cinco más
  const temporales: Record<string, number> = {};
  for (const p of pjs) {
    if (!(p.habilidades ?? []).some((x) => !x.conjuro && norm(x.nombre) === 'celestial resilience')) continue;
    for (const [id, n] of resistenciaCelestial(e, p, hechos)) temporales[id] = Math.max(temporales[id] ?? 0, n);
  }
  for (const [id, n] of Object.entries(temporales)) textos.push(`${nombreEnDescanso(e, e.personajes.find((p) => p.id === id)!)}: ${n} PV temporales`);
  const heroicas = tipo === 'largo' ? pjs.filter(heroicaAlDescansar).map((p) => p.id) : [];
  for (const id of heroicas) textos.push(`${nombreEnDescanso(e, e.personajes.find((p) => p.id === id)!)}: Inspiración heroica`);
  return { tipo, hechos, bloqueados, recarga, curas, textos, terminados, ...(presagios.length ? { presagios } : {}), ...(Object.keys(temporales).length ? { temporales } : {}), ...(heroicas.length ? { heroicas } : {}) };
}

/** Un compañero de clase descansa con su dueño: vuelven los usos de sus botones y, con uno largo, sus PV (los pone la ventana del Máster). */
function descansaCompanero(ef: EfectoTemporal, tipo: Descanso): EfectoTemporal {
  if (!ef.invoca?.companero) return ef;
  const acciones = ef.acciones?.map((h) => { if (h.usosMax == null || (tipo === 'corto' && !/corto/i.test(h.recarga ?? ''))) return h; return { ...h, usos: h.usosMax }; });
  return { ...ef, ...(acciones ? { acciones } : {}), ...(tipo === 'largo' ? { invoca: { ...ef.invoca, descansa: true as const } } : {}) };
}

/** Aplica un plan de descanso sobre el estado que haya (puede haber cambiado desde que se preparó). */
export function aplicarDescanso(e: Estado, plan: PlanDescanso): Estado {
  const { tipo, hechos } = plan;
  let x = descansarHambre(e, hechos, tipo, usa(e, 'hambre')).estado;
  for (const g of plan.presagios ?? []) {
    if (!hechos.includes(g.personajeId)) continue;
    x = fijar(x, g.personajeId, (p) => ({ ...p, habilidades: (p.habilidades ?? []).map((h) => (h.id === g.habilidadId ? { ...h, dadosGuardados: g.dados } : h)) }));
  }
  x = aplicarRecarga(x, plan.recarga);
  x = descansarEfectos(x, hechos, tipo).estado;
  x = descansarEspacios(x, hechos, tipo);
  x = { ...x, personajes: x.personajes.map((p) => (hechos.includes(p.id) && p.efectos?.some((ef) => ef.invoca?.companero) ? { ...p, efectos: p.efectos.map((ef) => descansaCompanero(ef, tipo)) } : p)) };
  if (tipo === 'largo') x = hechos.reduce((y, id) => fijar(y, id, permitirCambioTrasDescanso), x);
  x = tipo === 'largo' ? descansoLargoPv(descansarAgotamiento(x, hechos), hechos) : plan.curas.reduce(aplicarCura, x);
  for (const [id, n] of Object.entries(plan.temporales ?? {})) if (hechos.includes(id)) x = fijar(x, id, (p) => ({ ...p, pvTemporales: Math.max(p.pvTemporales ?? 0, temporalesGanados(p, n)) }));
  if (plan.heroicas) x = darHeroica(x, plan.heroicas.filter((id) => hechos.includes(id)), 'descanso');
  return x;
}
