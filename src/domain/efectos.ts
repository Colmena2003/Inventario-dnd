// Qué objetos están haciendo efecto y cómo se acumulan sus modificadores. Lo usan las reglas de carga
// (reglas.ts) y la hoja derivada (hoja.ts).

import { modsCaseros } from './rasgosCaseros';
import type { Caracteristica, Estado, Modificador, Objeto, ObjetivoMod, Personaje } from './tipos';
import type { AjusteDados } from './dados';
import { modsVariables } from './resistenciaVariable';
import { conVisionCorregida, modsElegidosRaza, vaDeOtraVariante } from './elegirRaza';
import { modsDeObjeto } from './pasivasObjeto';
import { modsPasivasRaza } from './pasivasRaza';
import { modsCaDeRaza } from './usosRaza';

/**
 * [5e] Un objeto mágico hace efecto si está sintonizado (cuando lo requiere) y equipado (cuando tiene
 * ranura). Los que no tienen ranura solo funcionan si se marcan «funciona sin equipar» o se sintonizan.
 */
export function objetoActivo(o: Objeto): boolean {
  if (o.propietario.tipo !== 'personaje') return false;
  if (o.requiereSintonizacion && !o.sintonizado) return false;
  if (o.funcionaSinEquipar) return true;
  if (o.ranuraEquipo) return !!o.equipadoEn;
  return !!o.requiereSintonizacion;
}

export const activosDe = (e: Estado, pjId: string) =>
  e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pjId && objetoActivo(o));

/** `nivelClase`: en el de un rasgo de subclase, el nivel de esa clase (los PV «por nivel» cuentan ese, no el total). */
export type ModActivo = Modificador & { origen: string; objetoId: string; nivelClase?: number };

export const modsDe = (activos: Objeto[]): ModActivo[] =>
  activos.flatMap((o) => modsDeObjeto(o).map((m) => ({ ...m, origen: o.nombre, objetoId: o.id })));

/** Modificadores de los efectos temporales; `objetoId` lleva el id del efecto con el prefijo «efecto:». */
export const modsEfectos = (p: Pick<Personaje, 'efectos'>): ModActivo[] =>
  (p.efectos ?? []).flatMap((ef) => ef.modificadores.map((m) => ({ ...m, origen: ef.nombre, objetoId: `efecto:${ef.id}` })));

/** Modificadores permanentes de sus rasgos (dotes, raza…); `objetoId` lleva el id del rasgo con el prefijo «habilidad:». */
export const modsHabilidades = (p: Personaje, demas: ModActivo[] = []): ModActivo[] => {
  const suyos = modsPropios(p);
  // Los de los rasgos caseros van al final: sus fórmulas cuentan las características con todo lo demás
  return [...suyos, ...modsCaseros(p, [...demas, ...suyos])];
};

const modsPropios = (p: Personaje): ModActivo[] =>
  (p.habilidades ?? []).flatMap((h) => {
    const clase = p.clases.find((c) => c.subclaseId && h.compendioId?.startsWith(`${c.subclaseId}:`));
    // La resistencia o el beneficio que se elige y se cambia (Fiendish Resilience, Transmuter's Stone…), si hay uno
    // y la armadura natural de la raza, leída de su texto (usosRaza.ts)
    const mods: Modificador[] = [...(h.modificadores ?? []).filter((m) => !vaDeOtraVariante(h, m)).flatMap((m) => conVisionCorregida(h, m) ?? []), ...modsVariables(h), ...modsElegidosRaza(h), ...modsCaDeRaza(h)];
    return [
      ...mods.map((m) => ({ ...m, origen: h.nombre, objetoId: `habilidad:${h.id}`, ...(clase ? { nivelClase: clase.nivel } : {}) })),
      // Lo que su raza hace siempre y solo dice en su texto (pasivasRaza.ts), con el nombre del rasgo
      ...modsPasivasRaza(p, h).map((m) => ({ ...m, objetoId: `habilidad:${h.id}` })),
    ];
  });

const conPropios = (p: Personaje, otros: ModActivo[]) => [...otros, ...modsHabilidades(p, otros)];

/** Todo lo que cambia la hoja de un personaje: sus objetos activos, sus efectos temporales y sus rasgos. */
export const modsPersonaje = (e: Estado, p: Personaje): ModActivo[] => conPropios(p, [...modsDe(activosDe(e, p.id)), ...modsEfectos(p)]);

export type Fuente = { origen: string; valor: number; fijado?: boolean };

/** Un número de la hoja con su desglose: base, cada aporte, y si va con ventaja o desventaja. */
export interface Valor {
  base: number;
  total: number;
  fuentes: Fuente[];
  vent?: string[];
  desv?: string[];
  /** Bonos con dados que acompañan a la tirada (Bless: +1d4). No cuentan en `total`. */
  dados?: { dado: string; origen: string }[];
  /** Lo que un rasgo hace con su d20 al tirarlo: no bajar de 10 (Talento fiable) o repetir los 1 (Suerte del mediano). */
  ajusteD20?: AjusteDados;
}

/** El Valor con otro ajuste de su d20, junto al que ya tenga (repetir los 1 y no bajar de 10 a la vez). */
export function conAjusteD20(v: Valor, aj: Omit<AjusteDados, 'caras'>): Valor {
  const ya = v.ajusteD20;
  return { ...v, ajusteD20: { ...ya, ...aj, caras: 20, origen: ya ? `${ya.origen}, ${aj.origen}` : aj.origen } };
}

export const valor = (base: number, origen: string): Valor => ({ base, total: base, fuentes: base ? [{ origen, valor: base }] : [] });

export function sumar(v: Valor, origen: string, n: number): Valor {
  if (!n) return v;
  return { ...v, total: v.total + n, fuentes: [...v.fuentes, { origen, valor: n }] };
}

/**
 * Suma los modificadores «+X» de esos objetivos y después aplica el mayor «fija a X». Los que tienen tope
 * (`hasta`) van primero: el tope de 20 de una dote no lo agotan los objetos. Las ventajas y desventajas con
 * `aplicaA` se marcan aquí.
 */
export function aplicar(v: Valor, mods: ModActivo[], objetivos: ObjetivoMod[]): Valor {
  let r = v;
  const de = mods.filter((m) => objetivos.includes(m.objetivo) && typeof m.valor === 'number');
  const sumas = de.filter((x) => !x.fijar).sort((a, b) => Number(b.hasta != null) - Number(a.hasta != null));
  for (const m of sumas) r = sumar(r, m.origen, m.hasta != null && m.valor! > 0 ? Math.min(m.valor!, Math.max(0, m.hasta - r.total)) : m.valor!);
  const fijo = de.filter((x) => x.fijar).sort((a, b) => b.valor! - a.valor!)[0];
  if (fijo && fijo.valor! > r.total) {
    r = { ...r, total: fijo.valor!, fuentes: [...r.fuentes, { origen: fijo.origen, valor: fijo.valor!, fijado: true }] };
  }
  for (const m of mods) {
    if (m.dado && objetivos.includes(m.objetivo)) r = { ...r, dados: [...(r.dados ?? []), { dado: m.dado, origen: m.origen }] };
  }
  // Una ventaja o desventaja que apunta a estas tiradas se marca sola
  for (const m of mods) {
    if ((m.objetivo === 'ventaja' || m.objetivo === 'desventaja') && m.aplicaA?.some((x) => objetivos.includes(x))) {
      r = marcar(r, m.objetivo === 'ventaja' ? 'vent' : 'desv', m.origen);
    }
  }
  return r;
}

export function marcar(v: Valor, tipo: 'vent' | 'desv', motivo: string): Valor {
  return { ...v, [tipo]: [...(v[tipo] ?? []), motivo] };
}

/** [5e] Beacon of Hope, en los dos manuales: «regains the maximum number of hit points possible from any healing». */
export const curaAlMaximo = (q: { efectos?: readonly { nombre: string }[] }) => !!q.efectos?.some((ef) => ef.nombre === 'Beacon of Hope');

/** Con esa ventaja, si la hay. */
export const conVentaja = (v: Valor, motivo: string | undefined): Valor => (motivo ? marcar(v, 'vent', motivo) : v);

/** [5e] Puntuación de característica con objetos, con un tope de 30. */
export function caracteristica(p: Personaje, mods: ModActivo[], k: Caracteristica): Valor {
  const v = aplicar(valor(p[k], 'Base'), mods, [`car:${k}`]);
  return v.total > 30 ? { ...v, total: 30 } : v;
}
