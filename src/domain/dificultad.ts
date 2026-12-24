// Calculadora de encuentro (docs/vtt/ANALISIS.md, A3.8): cómo de difícil es un combate para la party y los PX que da.
//   · 2014 (Guía del DM, cap. 3): se suman los PX de los monstruos y se multiplican según cuántos son (×1 con uno, ×1,5
//     con dos, ×2 de 3 a 6…; un paso más con menos de 3 personajes y uno menos con 6 o más). Se compara con los
//     umbrales de la party (la suma de los de cada personaje por su nivel): fácil, media, difícil o mortal.
//   · 2024 (Guía del DM 2024): presupuesto de PX por personaje según su nivel (baja, moderada, alta); se suman los PX de
//     los monstruos, sin multiplicador.
// Los PX que se reparten al acabar son los de los monstruos, sin multiplicar, a partes iguales.

import { pxPorDesafio } from './bestiario';
import type { Edicion } from './ediciones';
import { plantillaPropia } from './plantilla';
import { nivelTotal } from './reglas';
import type { Estado, Personaje } from './tipos';

/** [5e 2014] Umbrales de PX por personaje: fácil, media, difícil, mortal. */
const UMBRALES_2014: [number, number, number, number][] = [
  [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100],
  [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800],
  [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700],
];

/** [5e 2024] Presupuesto de PX por personaje: baja, moderada, alta. */
const PRESUPUESTO_2024: [number, number, number][] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
];

/** [5e 2014] Multiplicadores por número de monstruos, en orden. */
const PASOS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5];
const pasoPorNumero = (n: number) => (n <= 0 ? 1 : n === 1 ? 1 : n === 2 ? 2 : n <= 6 ? 3 : n <= 10 ? 4 : n <= 14 ? 5 : 6);

/** [5e 2014] El multiplicador de PX por número de monstruos, ajustado por el tamaño de la party. */
export function multiplicador2014(monstruos: number, personajes: number): number {
  let paso = pasoPorNumero(monstruos);
  if (personajes > 0 && personajes < 3) paso++;
  else if (personajes >= 6) paso--;
  return PASOS[Math.max(0, Math.min(PASOS.length - 1, paso))];
}

const nivelEn = (n: number) => Math.max(1, Math.min(20, Math.round(n || 1)));

export type Dificultad2014 = 'trivial' | 'facil' | 'media' | 'dificil' | 'mortal';
export type Dificultad2024 = 'trivial' | 'baja' | 'moderada' | 'alta' | 'por-encima';

export interface ResultadoEncuentro {
  edicion: Edicion;
  /** PX de los monstruos, sin multiplicar (los que se reparten). */
  px: number;
  /** Los que cuentan para la dificultad: en 2014, multiplicados; en 2024, los mismos. */
  pxDificultad: number;
  multiplicador: number;
  /** Los umbrales de la party, de menos a más. */
  umbrales: { id: string; nombre: string; px: number }[];
  dificultad: Dificultad2014 | Dificultad2024;
  nombre: string;
  /** Monstruos sin desafío apuntado (no cuentan). */
  sinDesafio: number;
}

const NOMBRES: Record<string, string> = {
  trivial: 'Trivial', facil: 'Fácil', media: 'Media', dificil: 'Difícil', mortal: 'Mortal',
  baja: 'Baja', moderada: 'Moderada', alta: 'Alta', 'por-encima': 'Por encima de alta',
};

/** La dificultad de un encuentro con esos niveles de personaje y esos desafíos de monstruo (un número son sus PX). */
export function calcularEncuentro(niveles: number[], desafios: (string | number | undefined)[], edicion: Edicion): ResultadoEncuentro {
  const pxs = desafios.map((d) => (typeof d === 'number' ? d : pxPorDesafio(d)));
  const contados = pxs.filter((x): x is number => x !== undefined);
  const px = contados.reduce((s, x) => s + x, 0);
  const sinDesafio = pxs.length - contados.length;
  if (edicion === '2014') {
    const u = niveles.reduce((acc, n) => { const t = UMBRALES_2014[nivelEn(n) - 1]; return acc.map((x, k) => x + t[k]) as typeof acc; }, [0, 0, 0, 0] as [number, number, number, number]);
    const multiplicador = multiplicador2014(contados.length, niveles.length);
    const pxDificultad = Math.round(px * multiplicador);
    const ids: Dificultad2014[] = ['facil', 'media', 'dificil', 'mortal'];
    let dificultad: Dificultad2014 = 'trivial';
    ids.forEach((id, k) => { if (pxDificultad >= u[k]) dificultad = id; });
    return { edicion, px, pxDificultad, multiplicador, umbrales: ids.map((id, k) => ({ id, nombre: NOMBRES[id], px: u[k] })), dificultad, nombre: NOMBRES[dificultad], sinDesafio };
  }
  const u = niveles.reduce((acc, n) => { const t = PRESUPUESTO_2024[nivelEn(n) - 1]; return acc.map((x, k) => x + t[k]) as typeof acc; }, [0, 0, 0] as [number, number, number]);
  const ids: Dificultad2024[] = ['baja', 'moderada', 'alta'];
  // Por debajo del presupuesto bajo es trivial; entre dos, cuenta el siguiente (no llega a moderada: baja)
  let dificultad: Dificultad2024 = px > u[2] ? 'por-encima' : px > u[1] ? 'alta' : px > u[0] ? 'moderada' : px >= u[0] * 0.5 ? 'baja' : 'trivial';
  if (!px) dificultad = 'trivial';
  return { edicion, px, pxDificultad: px, multiplicador: 1, umbrales: ids.map((id, k) => ({ id, nombre: NOMBRES[id], px: u[k] })), dificultad, nombre: NOMBRES[dificultad], sinDesafio };
}

/** El encuentro que hay ahora en el Combate: la party contra las criaturas que siguen en pie (o todas, con `todas`). */
export function encuentroActual(e: Estado, o: { edicion: Edicion; todas?: boolean }): ResultadoEncuentro {
  const criaturas = (e.instancias ?? []).filter((i) => o.todas || i.pvActual > 0);
  return calcularEncuentro(e.personajes.map((p) => nivelTotal(p)), criaturas.map((i) => plantillaPropia(e, i)?.desafio), o.edicion);
}

/** PX a partes iguales (hacia abajo) entre esos personajes. */
export function repartirPx(total: number, ids: string[]): Record<string, number> {
  if (!ids.length || total <= 0) return {};
  const cada = Math.floor(total / ids.length);
  return Object.fromEntries(ids.map((id) => [id, cada]));
}

/** Suma los PX a cada personaje. */
export function sumarPx(e: Estado, porPersonaje: Record<string, number>): Estado {
  return {
    ...e,
    personajes: e.personajes.map((p): Personaje => (porPersonaje[p.id] ? { ...p, px: Math.max(0, (p.px ?? 0) + Math.floor(porPersonaje[p.id])) } : p)),
  };
}
