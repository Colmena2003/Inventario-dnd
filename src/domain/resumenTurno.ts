// Lo que le ha pasado a un personaje desde que acabó su turno: los PV que ha perdido o ganado, lo que le han puesto o
// quitado y quién ha caído mientras. Sale junto al letrero de «Tu turno», para no tener que releer el registro. Compara
// dos fotos del estado (la de cuando acabó su turno y la de ahora), así que cuenta todo, venga de donde venga. Puro.

import { actorDe, instancia } from './actor';
import { concentracionDe } from './uso';
import type { Estado } from './tipos';

export interface Foto {
  pv: number;
  concentra?: string;
  condiciones: string[];
  /** En pie entre los que se ven del combate (los caídos se sacan por diferencia). */
  enPie: Record<string, string>;
}

/** Lo que hay que recordar de ese momento. null si el personaje ya no está. */
export function fotoTurno(e: Estado, id: string): Foto | null {
  const a = actorDe(e, id);
  if (!a) return null;
  const enPie: Record<string, string> = {};
  for (const p of e.encuentro?.orden ?? []) {
    const x = actorDe(e, p.id);
    // Las escondidas no cuentan: decir que ha caído una la delataría
    if (x && p.id !== id && x.pvActual > 0 && !instancia(e, p.id)?.oculta) enPie[p.id] = x.nombre;
  }
  const concentra = concentracionDe(e, id);
  return { pv: a.pvActual + (a.pvTemporales ?? 0), ...(concentra ? { concentra } : {}), condiciones: [...a.condiciones], enPie };
}

export interface ParteResumen { texto: string; tono: 'mal' | 'bien' | 'nada' }

/** Las diferencias entre las dos fotos, en frases cortas; vacío si no ha pasado nada. */
export function resumenTurno(antes: Foto, ahora: Foto, e: Estado): ParteResumen[] {
  const r: ParteResumen[] = [];
  const d = ahora.pv - antes.pv;
  if (d) r.push({ texto: `${d > 0 ? '+' : '−'}${Math.abs(d)} PV`, tono: d > 0 ? 'bien' : 'mal' });
  const clave = (c: string) => c.toLocaleLowerCase('es');
  const nuevas = ahora.condiciones.filter((c) => !antes.condiciones.some((x) => clave(x) === clave(c)));
  const idas = antes.condiciones.filter((c) => !ahora.condiciones.some((x) => clave(x) === clave(c)));
  if (nuevas.length) r.push({ texto: nuevas.join(', '), tono: 'mal' });
  if (idas.length) r.push({ texto: `ya no: ${idas.join(', ')}`, tono: 'bien' });
  if (antes.concentra && !ahora.concentra) r.push({ texto: `has perdido ${antes.concentra}`, tono: 'mal' });
  const caidos = Object.keys(antes.enPie).filter((id) => { const a = actorDe(e, id); return !!a && a.pvActual <= 0; });
  const deLaParty = caidos.filter((id) => e.personajes.some((p) => p.id === id)), otros = caidos.filter((id) => !deLaParty.includes(id));
  const cae = (ids: string[], tono: ParteResumen['tono']) => {
    if (ids.length) r.push({ texto: `${ids.length === 1 ? 'ha caído' : 'han caído'} ${ids.map((id) => antes.enPie[id]).join(', ')}`, tono });
  };
  cae(deLaParty, 'mal');
  cae(otros, 'bien');
  return r;
}
