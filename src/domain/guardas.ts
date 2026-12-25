// Los escudos que se llevan el daño antes que los PV: el Arcane Ward del abjurador y el Bastion of Law del alma de
// mecanismo. Van como un efecto de quien los lleva, con lo que les queda en `guarda`:
//   · Arcane Ward: 2 × nivel de mago + INT. Sale al lanzar una abjuración de nivel 1 o más (2014) o con un espacio (2024) y
//     dura hasta el descanso largo. A 0 sigue ahí, sin parar nada: cada abjuración le devuelve el doble de su nivel. Solo se
//     crea una vez por descanso largo. El daño va primero al escudo y lo que sobra, a los PV temporales y a los PV.
//   · Bastion of Law: tantos d8 como puntos de hechicería. Los gasta quien lo lleva al recibir daño (proteger.ts).

import { clasesDeRegla } from './reglas';
import type { PagoDote } from './pagosDote';
import { conPersonaje } from './conPersonaje';
import { edicionPj } from './ediciones';
import { hoja } from './hoja';
import { norm } from './texto';
import type { EfectoTemporal, Estado, HabilidadPj, Personaje } from './tipos';

export const GUARDA_ARCANA = /^(arcane ward|guarda arcana|proteccion arcana|salvaguarda arcana)$/;

const nivelMago = (p: Personaje) => clasesDeRegla(p).reduce((n, c) => (/^(mago|wizard)$/.test(norm(c.clase)) ? n + c.nivel : n), 0);

/** Los PV máximos de su Arcane Ward (null si no tiene el rasgo). */
export function maxGuarda(e: Estado, p: Personaje): number | null {
  const nivel = nivelMago(p);
  if (!nivel || !p.habilidades?.some((h) => GUARDA_ARCANA.test(norm(h.nombre)))) return null;
  return Math.max(1, nivel * 2 + hoja(e, p).mod.int);
}

type ConPv = EfectoTemporal & { guarda: { pv: number; max: number } };
type ConDados = EfectoTemporal & { guarda: { dados: number; caras: number } };
const esDePv = (ef: EfectoTemporal): ef is ConPv => !!ef.guarda && 'pv' in ef.guarda;
const esDeDados = (ef: EfectoTemporal): ef is ConDados => !!ef.guarda && 'dados' in ef.guarda;

export const guardaDe = (p: { efectos?: readonly EfectoTemporal[] } | undefined): ConPv | undefined => p?.efectos?.find(esDePv);
export const guardaDados = (p: { efectos?: readonly EfectoTemporal[] } | undefined): ConDados | undefined => p?.efectos?.find(esDeDados);

/** Lo que para el escudo antes de tocar los PV (los temporales y los de verdad). */
export const pvGuarda = (p: { efectos?: readonly EfectoTemporal[] } | undefined): number => guardaDe(p)?.guarda.pv ?? 0;

/** Lo que se lleva un golpe antes de llegar a los PV: el escudo y los temporales. */
export const colchon = (p: { efectos?: readonly EfectoTemporal[]; pvTemporales?: number }): number => pvGuarda(p) + (p.pvTemporales ?? 0);

const textoGuarda = (pv: number, max: number) => [{ objetivo: 'nota' as const, texto: `Absorbe el daño antes que sus PV: ${pv} de ${max}` }];

/** Deja su escudo en esos PV (sin pasar del máximo ni bajar de 0). Puro. */
export function fijarGuarda(e: Estado, personajeId: string, pv: number): Estado {
  return conPersonaje(e, personajeId, (p) => {
    const g = guardaDe(p);
    if (!g) return p;
    const queda = Math.min(g.guarda.max, Math.max(0, Math.floor(pv)));
    return { ...p, efectos: p.efectos!.map((x) => (x === g ? { ...g, guarda: { ...g.guarda, pv: queda }, modificadores: textoGuarda(queda, g.guarda.max) } : x)) };
  });
}

/** Le devuelve PV al escudo, o lo crea entero si aún no lo ha hecho desde el último descanso largo. */
export function reponerGuarda(e: Estado, personajeId: string, n: number): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const max = p ? maxGuarda(e, p) : null;
  if (!p || max === null) return e;
  const g = guardaDe(p);
  if (g) return fijarGuarda(e, personajeId, g.guarda.pv + n);
  const nuevo: EfectoTemporal = {
    id: `guarda-${personajeId}`, nombre: 'Arcane Ward', duracion: { tipo: 'descanso', descanso: 'largo' }, modificadores: textoGuarda(max, max), guarda: { pv: max, max },
  };
  return conPersonaje(e, personajeId, (x) => ({ ...x, efectos: [...(x.efectos ?? []), nuevo] }));
}

/**
 * Tras lanzar un conjuro: si es una abjuración de nivel 1 o más, su escudo sale o se repone el doble del nivel. En 2014
 * basta con lanzarla (y cuenta el nivel del conjuro lanzado); en 2024 hace falta gastar un espacio.
 */
export function guardaAlLanzar(e: Estado, personajeId: string, h: HabilidadPj, con: { nivel: number; ritual?: boolean; gratis?: boolean; dote?: PagoDote }): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || !h.conjuro || h.conjuro.nivel < 1 || !/abjura/i.test(h.conjuro.escuela ?? '')) return e;
  const conEspacio = !con.ritual && !con.gratis && con.dote !== 'ritual' && con.dote !== 'psionica' && !h.conjuro.innato;
  if (edicionPj(e, p) === '2024' && !conEspacio) return e;
  return reponerGuarda(e, personajeId, 2 * Math.max(h.conjuro.nivel, conEspacio ? con.nivel : 0));
}

/** Gasta dados del Bastion of Law; sin ninguno, se acaba. */
export function gastarDadosGuarda(e: Estado, personajeId: string, n: number): Estado {
  return conPersonaje(e, personajeId, (p) => {
    const g = guardaDados(p);
    if (!g || n < 1 || g.guarda.dados < n) throw new Error('A ese escudo no le quedan tantos dados');
    const dados = g.guarda.dados - n;
    const resto = p.efectos!.filter((x) => x !== g);
    return { ...p, efectos: dados ? [...resto, { ...g, guarda: { ...g.guarda, dados }, modificadores: notaDados(dados, g.guarda.caras) }] : resto };
  });
}

export const notaDados = (dados: number, caras: number) => [{ objetivo: 'nota' as const, texto: `Al recibir daño puede gastar hasta ${dados}d${caras} y restar lo que salga` }];
