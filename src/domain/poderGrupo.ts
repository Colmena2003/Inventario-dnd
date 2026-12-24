// Cuánto puede cada personaje y el grupo entero, en números: lo que hace falta para medir un combate. Sale todo de la
// hoja (con sus objetos, efectos y condiciones de ahora); lo que es una media lo dice. Lo usa el texto que se exporta
// para una IA (exportarIA.ts). Puro.

import { ABREV_CAR } from './catalogo';
import { espaciosDe, esConjuro, formulaLanzada, nivelDeConjuro, nivelDeLanzar, preparadosMax, type EspaciosNivel } from './conjuros';
import { conjurosDeObjetos, espaciosDeObjetos } from './conjurosObjeto';
import { dadosGolpeDe } from './descanso';
import { ataquesPorAccion } from './economia';
import { cdDe, formulaConMod, mecanicaDe, tiradasDe } from './habilidades';
import { habilidadesDeObjetos } from './habilidadesObjeto';
import { hoja, type AtaqueArma, type Hoja } from './hoja';
import { rangoFormula } from './insignias';
import { ataquesDe, bonosDeHoja } from './lanzamiento';
import { recetaDe } from './rasgosAuto';
import { conSigno, nivelTotal, objetosDe } from './reglas';
import type { Caracteristica, Estado, HabilidadPj, Personaje } from './tipos';
import { objetoCura } from './uso';

/** La media de una fórmula de dados («2d6+3» → 10), o 0 si no se entiende. */
export function mediaFormula(f: string): number {
  const r = rangoFormula(f);
  return r ? (r.min + r.max) / 2 : 0;
}

/** Lo que hace de media un golpe que impacta, con el daño de más que lleva siempre (el que depende de algo no cuenta). */
export const mediaGolpe = (a: AtaqueArma): number =>
  mediaFormula(a.dano) + a.extras.filter((x) => !x.condicion).reduce((s, x) => s + mediaFormula(x.dado), 0);

/** Lo que tira un conjuro o un rasgo, ya con los números de quien lo usa: «ataque +7», «CD 15 DES», «8d6 fuego». */
export function numerosDe(h: HabilidadPj, hj: Hoja, nivelPj: number): string[] {
  const bonos = bonosDeHoja(hj, h);
  const veces = ataquesDe(h.conjuro, nivelDeLanzar(h), nivelPj);
  const r: string[] = [];
  for (const t of tiradasDe(h)) {
    const f = formulaConMod({ ...t, formula: h.conjuro ? formulaLanzada(h, t, nivelDeLanzar(h), nivelPj) : t.formula }, bonos);
    const de = t.etiqueta ? ` ${t.etiqueta.replace(/\{elegido\}/g, 'a elegir')}` : '';
    if (t.tipo === 'ataque') r.push(`${veces > 1 ? `${veces} ataques` : 'ataque'} ${t.bonoConjuros && bonos.ataque != null ? conSigno(bonos.ataque) : f}${de}`);
    else if (t.tipo === 'dano') r.push(`daño ${f}${de}${veces > 1 ? ' cada uno' : ''}`);
    else r.push(`${t.tipo === 'curacion' ? 'cura ' : ''}${f}${de}`);
  }
  if (mecanicaDe(h) === 'salvacion' && h.salvacion) {
    const cd = cdDe(h, bonos);
    r.push(`salvación de ${ABREV_CAR[h.salvacion.car]}${cd != null ? ` CD ${cd}` : ''}${h.salvacion.exito ? ` (si la supera: ${h.salvacion.exito})` : ''}${h.salvacion.alFallar ? ` (si falla: ${h.salvacion.alFallar})` : ''}`);
  }
  if (h.conjuro?.curaFija) r.push(`cura ${h.conjuro.curaFija.base} PV`);
  return r;
}

/** Los conjuros que puede lanzar hoy: trucos, preparados, los que no hace falta preparar y los de sus objetos. */
export function conjurosListos(e: Estado, p: Personaje, hj: Hoja): HabilidadPj[] {
  const prepara = preparadosMax(p, hj.edicion, hj.conjuros ? hj.mod[hj.conjuros.car] : 0) != null;
  return [
    ...(p.habilidades ?? []).filter((h) => esConjuro(h) && (!prepara || h.preparado || h.conjuro?.innato || nivelDeConjuro(h) === 0)),
    ...conjurosDeObjetos(e, p), ...habilidadesDeObjetos(e, p).filter((h) => h.conjuro),
  ];
}

/** ¿Devuelve PV? Por sus tiradas o por lo que hace en la mesa (la reserva de Imposición de manos, una opción de Canalizar divinidad). */
function curaAlgo(e: Estado, p: Personaje, h: HabilidadPj): boolean {
  if (h.conjuro?.curaFija || tiradasDe(h).some((t) => t.tipo === 'curacion')) return true;
  const r = recetaDe(e, p, h);
  // En una receta, los dados son de curación si no dicen otra cosa (RecetaRasgo)
  return !!r && (!!r.reserva && r.id === 'imposicion' || (!!r.dados && (r.tipoDados ?? 'curacion') === 'curacion') || !!r.opciones?.some((o) => !!o.dados && o.tipoDados === 'curacion'));
}

export interface PoderPersonaje {
  p: Personaje;
  h: Hoja;
  nivel: number;
  pv: number;
  pvMax: number;
  temp: number;
  ca: number;
  /** Ataques con cada acción de Atacar. */
  ataques: number;
  /** Su mejor arma equipada (o el golpe desarmado) y lo que hace de media por golpe. */
  arma: { nombre: string; bono: number; media: number };
  /** Media de su acción de Atacar si impactan todos los golpes, sin adicionales, conjuros ni daño condicional. */
  porTurno: number;
  espacios: EspaciosNivel[];
  pacto: EspaciosNivel | null;
  dadosGolpe: { quedan: number; total: number };
  /** Con qué puede curar: conjuros listos, rasgos (aunque hoy ya los haya gastado) y objetos que lleva, con cuántos. */
  cura: string[];
  /** Cuántos objetos que no son comunes lleva haciendo efecto. */
  magicos: number;
}

export function poderDe(e: Estado, p: Personaje): PoderPersonaje {
  const h = hoja(e, p);
  const ataques = ataquesPorAccion(e, p.id);
  const armas = [...h.ataques.filter((a) => a.valido), ...h.naturales, h.desarmado];
  const mejor = armas.reduce((a, b) => (mediaGolpe(b) > mediaGolpe(a) ? b : a));
  const { niveles, pacto } = espaciosDe(p, espaciosDeObjetos(e, p), h.edicion);
  const dados = dadosGolpeDe(p);
  const total = dados.reduce((s, d) => s + d.total, 0);
  const rasgos = [...conjurosListos(e, p, h), ...(p.habilidades ?? []).filter((x) => !esConjuro(x)), ...habilidadesDeObjetos(e, p).filter((x) => !x.conjuro)];
  return {
    p, h, nivel: nivelTotal(p), pv: h.pvActual, pvMax: h.pvMax.total, temp: p.pvTemporales ?? 0, ca: h.ca.total, ataques,
    arma: { nombre: mejor.objeto.nombre, bono: mejor.bono.total, media: mediaGolpe(mejor) }, porTurno: mediaGolpe(mejor) * ataques,
    espacios: niveles, pacto, dadosGolpe: { quedan: total - dados.reduce((s, d) => s + d.usados, 0), total },
    cura: [...new Set([
      ...rasgos.filter((x) => curaAlgo(e, p, x)).map((x) => x.nombre),
      ...objetosDe(e, { tipo: 'personaje', id: p.id }).filter(objetoCura).map((o) => (o.cantidad > 1 ? `${o.cantidad} × ${o.nombre}` : o.nombre)),
    ])],
    magicos: h.activos.filter((o) => o.rareza !== 'común').length,
  };
}

export interface PoderGrupo {
  cada: PoderPersonaje[];
  nivelMedio: number;
  pv: number;
  pvMax: number;
  caMedia: number;
  porTurno: number;
  /** Espacios de conjuro de todos, por nivel (los del pacto, aparte en cada uno). */
  espacios: { nivel: number; quedan: number; max: number }[];
  /** La media del grupo en cada salvación, de la más floja a la más fuerte. */
  salvaciones: { car: Caracteristica; media: number }[];
}

const media = (ns: number[]) => (ns.length ? ns.reduce((s, n) => s + n, 0) / ns.length : 0);

export function poderGrupo(e: Estado, personajes: Personaje[]): PoderGrupo {
  const cada = personajes.map((p) => poderDe(e, p));
  const espacios = Array.from({ length: 9 }, (_, i) => {
    const suyos = cada.flatMap((x) => x.espacios.filter((s) => s.nivel === i + 1));
    const max = suyos.reduce((s, x) => s + x.max, 0);
    return { nivel: i + 1, max, quedan: max - suyos.reduce((s, x) => s + x.usados, 0) };
  }).filter((x) => x.max > 0);
  return {
    cada, nivelMedio: media(cada.map((x) => x.nivel)), pv: cada.reduce((s, x) => s + x.pv, 0), pvMax: cada.reduce((s, x) => s + x.pvMax, 0),
    caMedia: media(cada.map((x) => x.ca)), porTurno: cada.reduce((s, x) => s + x.porTurno, 0), espacios,
    salvaciones: (Object.keys(ABREV_CAR) as Caracteristica[]).map((car) => ({ car, media: media(cada.map((x) => x.h.salvaciones[car].total)) })).sort((a, b) => a.media - b.media),
  };
}
