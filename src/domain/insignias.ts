// Lo que afecta a un actor, como lo enseña el HUD de la Mesa (a lo Baldur's Gate 3): una insignia por cosa, con su icono,
// sobre su token en el mapa, en la pestaña Grupo, en la barra de mano y en la iniciativa. Una sola lista para todos los
// sitios, así lo que se ve en uno es lo mismo que en los demás y desaparece de todos a la vez cuando se acaba.
//
// - La concentración es de quien la MANTIENE (el lanzador), no de quien recibe el conjuro: va primero, con su propio
//   icono, y dice qué conjuro mantiene y sobre quién. El conjuro en sí sale aparte, con el icono del conjuro.
// - Cada efecto temporal lleva el icono de lo que lo causa (`iconoUrl`, que pone el lanzamiento); los de antes, el del
//   conjuro de su lanzador con ese nombre. La pantalla resuelve el resto (catálogo de glifos, condición, genérico).
// - Las condiciones y el agotamiento, con su regla.

import type { Actor } from './actor';
import { condicionDe, reglaDe, textoAgotamiento } from './condiciones';
import { describirEfecto } from './describir';
import { economiaDe, escondido, esquiva } from './economia';
import { edicionDeActor } from './ediciones';
import { tonoEfecto, type TonoEfecto } from './hudMesa';
import { primerNombre } from './reglas';
import type { EfectoTemporal, Estado } from './tipos';
import { concentracionDe, textoDuracion } from './uso';

export type TipoInsignia = 'concentracion' | 'efecto' | 'condicion' | 'agotamiento';

export interface Insignia {
  /** Única dentro del actor (para las claves de React y para abrir su detalle). */
  clave: string;
  tipo: TipoInsignia;
  nombre: string;
  tono: TonoEfecto;
  /** El icono de lo que lo causa (el del conjuro), si lo tiene. */
  iconoUrl?: string;
  /** Qué hace: sus modificadores o su regla. */
  lineas: string[];
  /** «1 minuto», «Hasta el final de su próximo turno»… */
  duracion?: string;
  /** Quién lo puso. */
  origen?: string;
  /** El efecto (para quitarlo). */
  efectoId?: string;
  /** Lo mantiene con su concentración: «sí» (él mismo) o el nombre de quien lo lanzó. */
  deConcentracion?: string;
  /** En la de concentración: el conjuro que mantiene y sobre quién. */
  conjuro?: string;
  sobre?: string[];
}

/** El efecto que se pone a quien lanza para que su concentración se vea cuando el conjuro va a otros (lanzamiento.ts). */
const esMarcaConcentracion = (ef: EfectoTemporal) =>
  ef.modificadores.length > 0 && ef.modificadores.every((m) => m.objetivo === 'nota' && /^Concentrad[oa] en /.test(m.texto ?? ''));

/** La marca de un conjuro lanzado contra él (Hold Person, Bane… sin modificadores propios: lanzamiento.ts): perjudica. */
const bajoConjuro = (ef: EfectoTemporal) =>
  ef.modificadores.length > 0 && ef.modificadores.every((m) => m.objetivo === 'nota' && /^Bajo /.test(m.texto ?? ''));

const nombreActor = (e: Estado, id: string) =>
  e.personajes.find((p) => p.id === id)?.nombre ?? (e.instancias ?? []).find((i) => i.id === id)?.nombre ?? undefined;

/**
 * El icono de un efecto: el suyo o, en los de antes, el del conjuro con ese nombre en la ficha de quien lo lanzó (o de
 * quien lo lleva, si se lo lanzó a sí mismo). Undefined si no hay ninguno: la pantalla busca otro.
 */
export function iconoDeEfecto(e: Estado, ef: EfectoTemporal, portadorId?: string): string | undefined {
  if (ef.iconoUrl) return ef.iconoUrl;
  const quien = ef.lanzadorId ?? portadorId;
  const p = quien ? e.personajes.find((x) => x.id === quien) : undefined;
  return p?.habilidades?.find((h) => h.iconoUrl && h.nombre.toLowerCase() === ef.nombre.toLowerCase())?.iconoUrl;
}

/** Sobre quién mantiene su concentración un actor (los nombres de quienes llevan su conjuro, sin él mismo). */
export function objetivosConcentracion(e: Estado, lanzadorId: string): string[] {
  const nombres: string[] = [];
  for (const x of [...e.personajes, ...(e.instancias ?? [])]) {
    if (x.id === lanzadorId) continue;
    if ((x.efectos ?? []).some((ef) => ef.concentracion && ef.lanzadorId === lanzadorId)) nombres.push(primerNombre(x.nombre));
  }
  return nombres;
}

/** El efecto en el que se concentra (el primero que se encuentre). */
function efectoConcentrado(e: Estado, lanzadorId: string): EfectoTemporal | undefined {
  for (const x of [...e.personajes, ...(e.instancias ?? [])]) {
    const ef = (x.efectos ?? []).find((y) => y.concentracion && (y.lanzadorId ?? x.id) === lanzadorId);
    if (ef) return ef;
  }
  return undefined;
}

/** Todo lo que afecta a un actor, en el orden en que se enseña: concentración, efectos, condiciones y agotamiento. */
export function insigniasDe(e: Estado, a: Pick<Actor, 'id' | 'condiciones' | 'agotamiento' | 'efectos'>): Insignia[] {
  const ed = edicionDeActor(e, a.id);
  const nombreDe = (id: string) => nombreActor(e, id);
  const r: Insignia[] = [];

  const conc = concentracionDe(e, a.id);
  const sobre = conc ? objetivosConcentracion(e, a.id) : [];
  if (conc) {
    const ef = efectoConcentrado(e, a.id);
    const icono = ef ? iconoDeEfecto(e, ef, a.id) : undefined;
    r.push({
      clave: 'conc', tipo: 'concentracion', nombre: 'Concentración', tono: 'neutro', conjuro: conc, sobre,
      ...(icono ? { iconoUrl: icono } : {}), ...(ef ? { duracion: textoDuracion(ef.duracion, nombreDe) } : {}),
      lineas: [
        `Mantiene ${conc}${sobre.length ? ` sobre ${sobre.join(', ')}` : ''}.`,
        'Si recibe daño, salvación de Constitución (CD 10 o la mitad del daño, la mayor) para no perderla.',
        'Se pierde al quedar incapacitado, al morir o al lanzar otro conjuro de concentración.',
      ],
    });
  }

  for (const ef of a.efectos) {
    const marca = esMarcaConcentracion(ef);
    const propio = !!ef.concentracion && (ef.lanzadorId ?? a.id) === a.id;
    const lanzador = ef.concentracion && ef.lanzadorId && ef.lanzadorId !== a.id ? nombreDe(ef.lanzadorId) : undefined;
    const lineas = marca
      ? [`Lo mantiene con su concentración${sobre.length ? ` sobre ${sobre.join(', ')}` : ''}.`]
      : describirEfecto(ef);
    if (ef.porTurno) {
      const pt = ef.porTurno;
      lineas.push(`${pt.formula} ${pt.cura ? 'de curación' : pt.tipoDano ? `de ${pt.tipoDano}` : 'de daño'} ${pt.momento === 'fin' ? 'al acabar' : 'al empezar'} su turno`);
    }
    const icono = iconoDeEfecto(e, ef, a.id);
    r.push({
      clave: `e:${ef.id}`, tipo: 'efecto', nombre: ef.nombre, tono: marca ? 'neutro' : bajoConjuro(ef) ? 'malo' : tonoEfecto(ef), lineas, efectoId: ef.id,
      duracion: textoDuracion(ef.duracion, nombreDe), ...(ef.origen ? { origen: ef.origen } : {}), ...(icono ? { iconoUrl: icono } : {}),
      ...(lanzador ? { deConcentracion: primerNombre(lanzador) } : propio ? { deConcentracion: 'sí' } : {}),
    });
  }

  // Lo del turno que cambia los ataques contra él: que se vea en su ficha por qué van con desventaja
  if (escondido(e, a.id)) r.push({ clave: 't:escondido', tipo: 'efecto', nombre: 'Escondido', tono: 'bueno', lineas: ['Ataca con ventaja y le atacan con desventaja.', 'Hasta que ataque, lance un conjuro o le vean.'] });
  if (esquiva(e, a.id)) r.push({ clave: 't:esquiva', tipo: 'efecto', nombre: 'Esquivar', tono: 'bueno', lineas: ['Le atacan con desventaja y tiene ventaja en las salvaciones de Destreza.'], duracion: 'Hasta su próximo turno' });

  if (e.encuentro?.activo && economiaDe(e, a.id).preparada) r.push({ clave: 't:preparada', tipo: 'efecto', nombre: 'Preparar', tono: 'neutro', lineas: ['Tiene una acción preparada: al hacerla gasta su reacción.'], duracion: 'Hasta su próximo turno' });

  for (const c of a.condiciones) {
    const id = condicionDe(c);
    r.push({ clave: `c:${c}`, tipo: 'condicion', nombre: c, /* Lo escrito a mano no se sabe si es bueno o malo */ tono: id ? 'malo' : 'neutro', lineas: id ? reglaDe(id, ed).texto : [] });
  }
  if (a.agotamiento > 0) {
    r.push({ clave: 'agot', tipo: 'agotamiento', nombre: `Agotamiento ${a.agotamiento}`, tono: 'malo', lineas: textoAgotamiento(a.agotamiento, ed) });
  }
  return r;
}

/** Lo mínimo y lo máximo de una fórmula de dados («1d6+3» → 4 y 9; «4d6» → 4 y 24). Null si no se entiende. */
export function rangoFormula(formula: string): { min: number; max: number } | null {
  const limpio = formula.replace(/\s+/g, '').replace(/−/g, '-').toLowerCase();
  if (!limpio || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(limpio)) return null;
  let min = 0;
  let max = 0;
  for (const [, signo, n, caras, fijo] of limpio.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) {
    const s = signo === '-' ? -1 : 1;
    if (fijo !== undefined) { min += s * Number(fijo); max += s * Number(fijo); continue; }
    const k = n ? Number(n) : 1;
    const c = Number(caras);
    if (s > 0) { min += k; max += k * c; } else { min -= k * c; max -= k; }
  }
  return { min: Math.max(0, min), max: Math.max(0, max) };
}
