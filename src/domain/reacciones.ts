// Reacciones como datos (docs/vtt/ANALISIS.md, A2.9): las más comunes, con lo que las desencadena. Cuando pasa (te
// atacan, te dañan), a quien tiene la reacción disponible le sale en el registro para usarla de un clic: gasta su
// reacción (economia.ts), el espacio si es un conjuro, y aplica lo que hace si es un efecto (Escudo: +5 a la CA hasta el
// inicio de su próximo turno). Lo demás (la mitad del daño de Esquiva asombrosa, el fuego de Represión infernal) queda
// dicho en el registro para aplicarlo con lo de siempre (A3.5). Se reconocen por el nombre, en español o en inglés.

import { economiaDe, gastar } from './economia';
import { conTurno } from './turnos';
import { espaciosConExtra, lanzarConjuro, pacto } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { normalizar } from './actor';
import { anotar } from './registro';
import type { EntradaRegistro, Estado, HabilidadPj, Personaje, PlantillaEfecto } from './tipos';
import { aplicarEfecto } from './uso';
import { edicionDe, type Edicion } from './ediciones';

export type Disparo = 'te-atacan' | 'te-danan';

export interface DefReaccion {
  id: string;
  nombre: string;
  nombres: RegExp;
  disparo: Disparo;
  /** Qué hace, para el registro. */
  texto: string;
  /** Lo que se aplica solo a quien la usa. */
  efecto?: PlantillaEfecto;
}

export const REACCIONES: DefReaccion[] = [
  {
    id: 'escudo', nombre: 'Escudo', nombres: /^(escudo|shield)$/, disparo: 'te-atacan',
    texto: '+5 a la CA hasta el inicio de su próximo turno, también contra este ataque.',
    efecto: { nombre: 'Escudo', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [{ objetivo: 'ca', valor: 5 }] },
  },
  { id: 'esquiva', nombre: 'Esquiva asombrosa', nombres: /^(esquiva asombrosa|uncanny dodge)$/, disparo: 'te-atacan', texto: 'Recibe la mitad del daño de este ataque.' },
  { id: 'desviar', nombre: 'Desviar proyectiles', nombres: /^(desviar proyectiles|deflect missiles|deflect attacks|desviar ataques)$/, disparo: 'te-atacan', texto: 'Reduce el daño del ataque (1d10 + DES + nivel de monje).' },
  { id: 'represion', nombre: 'Represión infernal', nombres: /^(represion infernal|hellish rebuke)$/, disparo: 'te-danan', texto: 'Quien le ha dañado hace una salvación de DES o recibe fuego (2d10 a nivel 1).' },
  { id: 'absorber', nombre: 'Absorber elementos', nombres: /^(absorber elementos|absorb elements)$/, disparo: 'te-danan', texto: 'Resistencia a ese tipo de daño (ácido, frío, fuego, relámpago o trueno) hasta el inicio de su próximo turno.' },
];

export interface ReaccionDisponible { def: DefReaccion; habilidad: HabilidadPj }

/** El espacio más bajo con el que puede lanzar un conjuro de ese nivel (o la magia del pacto), o null si no le queda. */
export function espacioPara(p: Personaje, nivel: number, extra: readonly number[] = [], ed?: Edicion): { nivel: number; pacto?: boolean } | null {
  if (nivel <= 0) return { nivel: 0 };
  const max = espaciosConExtra(p, extra, ed);
  for (let n = nivel; n <= max.length; n++) if ((max[n - 1] ?? 0) - (p.espaciosUsados?.[n - 1] ?? 0) > 0) return { nivel: n };
  const pc = pacto(p);
  if (pc && pc.nivel >= nivel && (p.pactoUsados ?? 0) < pc.espacios) return { nivel: pc.nivel, pacto: true };
  return null;
}

/** Las reacciones que ese personaje puede usar ahora ante ese disparo: tiene el rasgo o el conjuro, su reacción y, si hace falta, espacio. */
export function reaccionesDe(e: Estado, personajeId: string, disparo: Disparo): ReaccionDisponible[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || economiaDe(e, personajeId).reaccion || p.pvActual <= 0) return [];
  return (p.habilidades ?? []).flatMap((h) => {
    const def = REACCIONES.find((r) => r.disparo === disparo && r.nombres.test(normalizar(h.nombre)));
    if (!def) return [];
    if (h.conjuro && h.conjuro.nivel > 0 && !h.conjuro.innato && !espacioPara(p, h.conjuro.nivel, espaciosDeObjetos(e, p), edicionDe(e))) return [];
    if (h.conjuro?.innato && h.usosMax != null && (h.usos ?? h.usosMax) <= 0) return [];
    return [{ def, habilidad: h }];
  });
}

/** Usa la reacción: la gasta, gasta el espacio si es un conjuro, aplica su efecto y lo anota en el registro. */
export function usarReaccion(e: Estado, personajeId: string, habilidadId: string, entrada: EntradaRegistro, efectoId: string): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p?.habilidades?.find((x) => x.id === habilidadId);
  const def = h && REACCIONES.find((r) => r.nombres.test(normalizar(h.nombre)));
  if (!p || !h || !def) throw new Error('Esa reacción ya no está en la ficha');
  if (economiaDe(e, personajeId).reaccion) throw new Error(`${p.nombre} ya ha gastado su reacción`);
  let r = e;
  if (h.conjuro) {
    const espacio = espacioPara(p, h.conjuro.nivel, espaciosDeObjetos(e, p), edicionDe(e));
    if (!espacio && !h.conjuro.innato) throw new Error(`${p.nombre} no tiene espacio para ${h.nombre}`);
    r = lanzarConjuro(r, personajeId, habilidadId, espacio ?? { nivel: 0 });
  }
  // La reacción se gasta aunque el rasgo no diga su coste
  r = gastar(r, personajeId, 'reaccion');
  // «Hasta el inicio de su próximo turno» apunta en qué turno se puso (turnos.ts)
  if (def.efecto) r = aplicarEfecto(r, [personajeId], { ...def.efecto, duracion: conTurno(def.efecto.duracion, e), id: efectoId });
  return anotar(r, entrada);
}
